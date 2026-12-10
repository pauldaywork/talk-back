import { beforeEach, expect, test } from 'bun:test'
import type { ModToHelper } from '../../shared/protocol.ts'
import { OPENING_PROMPT, parseHeader } from './prompts.ts'
import { ConversationSession, type Effects } from './session.ts'
import type { ConversationStatus } from './status.ts'

let sent: ModToHelper[]
let submitted: string[]
let files: Map<string, string>
let statuses: string[]
let lastStatus: ConversationStatus
let messages: string[]
let notices: string[]
let failWrites: boolean
let failRemoves: boolean
let clock: Date
let s: ConversationSession

beforeEach(() => {
  sent = []; submitted = []; files = new Map(); statuses = []; messages = []; notices = []
  failWrites = false; failRemoves = false
  clock =new Date(2026, 11, 7, 21, 30)
  const fx: Effects = {
    send: m => { sent.push(m) },
    submit: t => { submitted.push(t) },
    write: async (p, c) => { if (failWrites) throw new Error('disk full'); files.set(p, c) },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a) },
    remove: async p => { if (failRemoves) throw new Error('gone'); files.delete(p) },
    exists: async p => files.has(p),
    notice: t => { notices.push(t) },
    setStatus: st => { lastStatus = st; statuses.push(st.kind); if (st.kind === 'error') messages.push(st.message) },
    now: () => clock,
  }
  s = new ConversationSession(fx, '/j')
  s.start()
})

const OPEN = '/j/2026-12-07 2130.md'

test('starting waits for the helper, then asks Claude to greet', async () => {
  expect(statuses).toEqual(['starting'])
  await s.onHelper({ type: 'ready' })
  expect(submitted).toEqual([OPENING_PROMPT])
  await s.onPrompt(OPENING_PROMPT) // the engine echoes it back
  expect(files.get(OPEN)).toBeUndefined() // the opening prompt isn't conversation text
})

test("Claude's greeting is spoken, not saved, and a short answer to it is sent", async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hello. What is on your mind?')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Hello. What is on your mind?' })
  expect(files.size).toBe(0) // the entry starts when the user speaks
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
  await s.onHelper({ type: 'segment', text: 'Work, mostly.' }) // short: answers the greeting's question
  expect(submitted.at(-1)).toBe('Work, mostly.')
  const entry = files.get(OPEN)!
  expect(entry).toContain('**You:** Work, mostly.')
  expect(entry).not.toContain('Hello.')
  await s.onAnswer('Tell me about work.') // later answers are saved as before
  expect(files.get(OPEN)).toContain('**Claude:** Tell me about work.')
})

test('an aborted greeting still clears the mark, so the next answer is saved', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hel', true)
  await s.onPrompt('Typed words.')
  await s.onAnswer('Go on.')
  expect(files.get(OPEN)).toContain('**Claude:** Go on.')
})

test('the reply is said as Claude writes it, and the end speaks nothing twice', async () => {
  await s.onHelper({ type: 'ready' })
  s.onText('Hello. ')
  s.onText('What is on your mind?')
  expect(sent).toEqual([{ type: 'say', text: 'Hello. ' }, { type: 'say', text: 'What is on your mind?' }])
  await s.onAnswer('Hello. What is on your mind?')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: '' }) // ends the reply: spoke follows
  expect(files.size).toBe(0) // the greeting is spoken, not saved
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  await s.onAnswer('Typed reply.') // nothing streamed this turn: spoken whole
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Typed reply.' })
})

test('a streamed turn that ends empty or aborted still ends the reply in the helper', async () => {
  await s.onHelper({ type: 'ready' })
  s.onText('Let me look.', true)
  s.onText('Found it.', true) // the next block, after a tool call
  expect(sent.slice(-2)).toEqual([{ type: 'say', text: 'Let me look.' }, { type: 'say', text: '\n\nFound it.' }])
  await s.onAnswer('', true)
  expect(sent.at(-1)).toEqual({ type: 'speak', text: '' })
  expect(statuses.at(-1)).not.toBe('listening') // listens once the helper says spoke
  await s.onHelper({ type: 'interrupted' })
  expect(statuses.at(-1)).toBe('listening')
})

test('nothing is said while no session runs', () => {
  s = new ConversationSession({ send: m => { sent.push(m) } } as Effects, '/j')
  s.onText('Hi. ')
  expect(sent).toEqual([])
})

// Ready, greeted, and listening.
async function listening() {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hi.')
  await s.onHelper({ type: 'spoke' })
  sent = []
}

test('statements keep listening; a question sends everything heard, once', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'I had a rough day.' })
  expect(submitted).toEqual([OPENING_PROMPT])
  expect(sent).toEqual([]) // the helper never stopped listening
  expect(files.get(OPEN)).toContain('**You:** I had a rough day.') // written as it is said
  await s.onHelper({ type: 'segment', text: 'What do you think?' })
  expect(submitted.at(-1)).toBe('I had a rough day. What do you think?')
  expect(sent).toEqual([{ type: 'pause' }])
  expect(statuses.at(-1)).toBe('thinking')
  await s.onPrompt('I had a rough day. What do you think?') // the engine echoes it
  expect(files.get(OPEN)!.split('I had a rough day. What do you think?').length).toBe(2)
})

test("a short answer to Claude's question is sent after the pause", async () => {
  await listening()
  await s.onAnswer('Shall I save this?')
  await s.onHelper({ type: 'spoke' })
  await s.onHelper({ type: 'segment', text: 'Yes.' })
  expect(submitted.at(-1)).toBe('Yes.')
})

test("a longer answer to Claude's question still waits for the user's question", async () => {
  await listening()
  await s.onAnswer('What is on your mind tonight?')
  await s.onHelper({ type: 'spoke' })
  await s.onHelper({ type: 'segment', text: 'Today was a long day.' })
  expect(submitted).toEqual([OPENING_PROMPT])
})

test("a short reply counts only straight after Claude's question", async () => {
  await listening() // Claude said "Hi.", no question
  await s.onHelper({ type: 'segment', text: 'Yes.' })
  expect(submitted).toEqual([OPENING_PROMPT])
})

test('a long silence sends what was said, even without a question', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'I am not sure how to make sense of this.' })
  expect(submitted).toEqual([OPENING_PROMPT])
  await s.onHelper({ type: 'quiet' })
  expect(submitted.at(-1)).toBe('I am not sure how to make sense of this.')
  expect(sent).toEqual([{ type: 'pause' }])
})

test('a ramble gets no reply until "I\'m done" and the next long silence', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: "I'm going to ramble for a bit." })
  await s.onHelper({ type: 'quiet' })
  await s.onHelper({ type: 'segment', text: 'What do you think?' })
  await s.onHelper({ type: 'quiet' })
  await s.onHelper({ type: 'segment', text: "I'm done with that job anyway." }) // "done" mid-sentence: still rambling
  await s.onHelper({ type: 'quiet' })
  await s.onHelper({ type: 'segment', text: "Okay, I'm done." })
  expect(submitted).toEqual([OPENING_PROMPT])
  await s.onHelper({ type: 'quiet' })
  expect(submitted.at(-1)).toBe("I'm going to ramble for a bit. What do you think? I'm done with that job anyway. Okay, I'm done.")
})

test('ramble mode lasts one turn: the next turn replies as usual', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: "I'm going to ramble. I'm done." }) // both in one breath
  await s.onHelper({ type: 'quiet' })
  expect(submitted.at(-1)).toBe("I'm going to ramble. I'm done.")
  await s.onAnswer('Thanks for sharing.')
  await s.onHelper({ type: 'spoke' })
  await s.onHelper({ type: 'segment', text: 'What do you think?' })
  expect(submitted.at(-1)).toBe('What do you think?')
})

test('the band shows a ramble while the user has the turn', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: "I'm going to ramble." })
  expect(lastStatus).toEqual({ kind: 'listening', isRambling: true })
  await s.onHelper({ type: 'segment', text: "I'm done." })
  expect(lastStatus).toEqual({ kind: 'listening' })
})

test('a ramble begun while Claude thinks shows once the turn comes back', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'What now?' })
  await s.onHelper({ type: 'segment', text: "I'm going to ramble." })
  expect(lastStatus).toEqual({ kind: 'thinking' })
  await s.onAnswer('Go on.')
  await s.onHelper({ type: 'spoke' })
  expect(lastStatus).toEqual({ kind: 'listening', isRambling: true })
})

test('a typed message ends a ramble', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: "I'm going to ramble." })
  await s.onPrompt('Typed instead.')
  await s.onAnswer('Okay.')
  await s.onHelper({ type: 'spoke' })
  await s.onHelper({ type: 'segment', text: 'What do you think?' })
  expect(submitted.at(-1)).toEndWith('What do you think?') // spoken words still waiting go with it, as before
})

test('with ramble mode off, saying it changes nothing', async () => {
  s = new ConversationSession(s['fx'], '/j', false)
  s.start()
  await listening()
  await s.onHelper({ type: 'segment', text: "I'm going to ramble. What do you think?" })
  expect(submitted.at(-1)).toBe("I'm going to ramble. What do you think?")
})

test('a long silence with nothing said, or while Claude replies, sends nothing', async () => {
  await listening()
  await s.onHelper({ type: 'quiet' })
  expect(submitted).toEqual([OPENING_PROMPT])
  await s.onHelper({ type: 'segment', text: 'What now?' })
  await s.onHelper({ type: 'segment', text: 'And then.' }) // heard while Claude thinks
  await s.onHelper({ type: 'quiet' })
  expect(submitted).toEqual([OPENING_PROMPT, 'What now?'])
})

test('words heard while Claude thinks are recorded, not sent', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'Any thoughts?' })
  await s.onHelper({ type: 'segment', text: 'Oh, and what else?' }) // before pause landed
  expect(submitted.at(-1)).toBe('Any thoughts?')
  expect(submitted.length).toBe(2)
  expect(files.get(OPEN)).toContain('**You:** Oh, and what else?')
})

test('a typed prompt is recorded as before', async () => {
  await listening()
  await s.onPrompt('Typed words.')
  expect(files.get(OPEN)).toContain('**You:** Typed words.')
})

test('an empty or aborted answer goes back to listening', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'What now?' })
  await s.onAnswer('')
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
  await s.onHelper({ type: 'segment', text: 'What now?' })
  await s.onAnswer('Half an ans', true)
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(files.get(OPEN)).not.toContain('Half an ans')
})

test('an empty answer after the end tool ends the session', async () => {
  await listening()
  await s.saveHeader({ title: 'Done', summary: '', tags: [] })
  await s.onAnswer('')
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
})

test('a failed write still speaks the answer', async () => {
  await listening()
  failWrites = true
  await s.onAnswer('Hello.')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Hello.' })
  expect(notices[0]).toContain('disk full')
})

test('a failed removal of an empty entry is shown, and the new topic still starts', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'Can we change topic?' })
  failRemoves = true
  expect(await s.saveHeader({ title: 'Empty', summary: '', tags: [] }, true, true)).toBe('')
  expect(notices.at(-1)).toContain('gone')
  await s.onAnswer("What's next?")
  await s.onHelper({ type: 'spoke' })
  expect(statuses.at(-1)).toBe('listening')
})

test('words not yet sent are in the entry when End & save runs', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'I felt calm today.' })
  await s.finish({ title: 'Calm', summary: '', tags: [] })
  expect(files.get('/j/2026-12-07 2130 Calm.md')).toContain('**You:** I felt calm today.')
})

test('words not yet sent are in the entry when the helper dies', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'I felt calm today.' })
  await s.onHelperExit()
  expect(files.get(OPEN)).toContain('**You:** I felt calm today.')
})

test('an entry never overwrites another of the same minute', async () => {
  files.set(OPEN, 'older')
  files.set('/j/2026-12-07 2130 Calm.md', 'older too')
  await listening()
  await s.onPrompt('I felt calm today.')
  expect(files.get(OPEN)).toBe('older')
  expect(files.get('/j/2026-12-07 2130 (2).md')).toContain('I felt calm today.')
  await s.saveHeader({ title: 'Calm', summary: '', tags: [] })
  expect(files.get('/j/2026-12-07 2130 Calm.md')).toBe('older too')
  expect(files.get('/j/2026-12-07 2130 Calm (2).md')).toContain('# Calm')
  expect(files.has('/j/2026-12-07 2130 (2).md')).toBe(false)
})

test('End & save before anything was said writes nothing', async () => {
  await s.finish({ title: 'Empty', summary: '', tags: [] })
  expect(files.size).toBe(0)
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
})

test('an interruption goes straight back to listening', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onHelper({ type: 'interrupted' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
})

test('ending through the tool saves the header, speaks goodbye, then exits', async () => {
  await listening()
  await s.onPrompt('I had a rough day.')
  await s.onAnswer('Shall I save this?')
  const path = await s.saveHeader({ title: 'Rough day', summary: 'You talked.', tags: ['mood/tired'] })
  expect(path).toBe('/j/2026-12-07 2130 Rough day.md')
  expect(files.has(OPEN)).toBe(false)
  expect(files.get(path)).toContain('# Rough day')
  await s.onAnswer('Goodnight.')
  expect(files.get(path)).not.toContain('Goodnight.') // spoken, not saved
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Goodnight.' })
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
  expect(statuses.at(-1)).toBe('idle')
})

test('the save question and its answer are left out of the entry', async () => {
  await listening()
  await s.onPrompt('I might come back to this.')
  await s.onAnswer('Sounds good. Shall I save this?')
  await s.onPrompt('yes')
  const path = await s.saveHeader({ title: 'Later', summary: '', tags: [] })
  const entry = files.get(path)!
  expect(entry).toContain('**You:** I might come back to this.')
  expect(entry).not.toContain('Shall I save')
  expect(entry).not.toContain('yes')
})

test('without the save question nothing is cut', async () => {
  await listening()
  await s.onPrompt('Save this, please.')
  const path = await s.saveHeader({ title: 'Kept', summary: '', tags: [] })
  expect(files.get(path)).toContain('**You:** Save this, please.')
})

test("a turn that only asks to end is cut when Claude says so", async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onAnswer('That sounds good.')
  await s.onPrompt("I'm done, save this.")
  const path = await s.saveHeader({ title: 'Calm', summary: '', tags: [] }, true)
  const entry = files.get(path)!
  expect(entry).toContain('**You:** I felt calm today.')
  expect(entry).toContain('**Claude:** That sounds good.')
  expect(entry).not.toContain('save this')
})

test('after the save question, the turn before it is never cut', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onAnswer('Shall I save this?')
  await s.onPrompt('yes')
  const path = await s.saveHeader({ title: 'Calm', summary: '', tags: [] }, true)
  expect(files.get(path)).toContain('**You:** I felt calm today.')
})

test('End & save writes the header and exits at once', async () => {
  await listening()
  await s.onPrompt('Just a quick one.')
  await s.finish(parseHeader('{"title":"Quick one","summary":"","tags":[]}'))
  const entry = files.get('/j/2026-12-07 2130 Quick one.md')!
  expect(entry).toContain('**You:** Just a quick one.')
  expect(entry).not.toContain('Hi.')
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
})

test('End & save after only the greeting writes nothing', async () => {
  await listening()
  await s.finish({ title: 'Empty', summary: '', tags: [] })
  expect(files.size).toBe(0)
  expect(sent.at(-1)).toEqual({ type: 'exit' })
})

test('a helper that dies leaves the transcript and shows the error', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onHelperExit()
  expect(files.get(OPEN)).toContain('I felt calm today.')
  expect(statuses.at(-1)).toBe('error')
  expect(s.isActive).toBe(false)
})

test('a helper error is shown without ending the session', async () => {
  await listening()
  await s.onHelper({ type: 'error', message: "Didn't catch that" })
  expect(notices).toEqual(["Didn't catch that"])
  expect(statuses.at(-1)).toBe('listening')
  expect(s.isActive).toBe(true)
  await s.onHelper({ type: 'segment', text: 'Hello.' })
  await s.onHelperExit()
  expect(messages.at(-1)).toBe('The voice helper stopped. The entry so far is saved.')
})

test('a start-up error shows in the status and names the exit, with no entry', async () => {
  await s.onHelper({ type: 'error', message: 'Parakeet did not start.' })
  expect(statuses.at(-1)).toBe('error')
  await s.onHelperExit()
  expect(messages.at(-1)).toBe('Parakeet did not start.')
  expect(files.size).toBe(0)
})

test("the helper's set-up progress shows while starting, and not once ready", async () => {
  await s.onHelper({ type: 'status', text: 'Downloading model.gguf…' })
  expect(lastStatus).toEqual({ kind: 'starting', text: 'Downloading model.gguf…' })
  await s.onHelper({ type: 'ready' })
  await s.onHelper({ type: 'status', text: 'late' })
  expect(lastStatus).toEqual({ kind: 'thinking' })
})

test('a new topic saves this entry and the next words go to a new one, with the helper running', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onAnswer('That sounds good.')
  await s.onPrompt('Can we change topic?')
  clock = new Date(2026, 11, 7, 21, 45)
  const path = await s.saveHeader({ title: 'Calm', summary: 'You talked.', tags: ['mood/calm'] }, true, true)
  expect(path).toBe('/j/2026-12-07 2130 Calm.md')
  expect(files.get(path)).toContain('# Calm')
  expect(files.get(path)).toContain('**You:** I felt calm today.')
  expect(files.get(path)).not.toContain('change topic')
  await s.onAnswer("Saved. What's next?")
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
  expect(sent).not.toContainEqual({ type: 'exit' })
  expect(s.isActive).toBe(true)
  await s.onHelper({ type: 'segment', text: 'Work has been busy.' })
  const next = '/j/2026-12-07 2145.md' // its own start time
  expect(files.get(next)).toContain('**You:** Work has been busy.')
  expect(files.get(next)).not.toContain("What's next") // the handover is in neither entry
  expect(files.get(next)).not.toContain('# Calm')
  expect(files.get(path)).not.toContain('Work has been busy')
  expect(files.get(path)).not.toContain("What's next")
})

test('a new topic with nothing said leaves no entry', async () => {
  await listening() // the greeting is written
  await s.onHelper({ type: 'segment', text: 'Can we change topic?' }) // written as it is said
  expect(files.size).toBe(1)
  expect(await s.saveHeader({ title: 'Empty', summary: '', tags: [] }, true, true)).toBe('')
  expect(files.size).toBe(0)
  await s.onAnswer("What's next?")
  await s.onHelper({ type: 'spoke' })
  expect(statuses.at(-1)).toBe('listening')
  expect(await s.saveHeader({ title: 'Empty', summary: '', tags: [] }, true, true)).toBe('') // twice in a row
  expect(files.size).toBe(0)
})

test('an aborted handover does not swallow the next reply', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.saveHeader({ title: 'Calm', summary: '', tags: [] }, false, true)
  await s.onAnswer('', true)
  await s.onPrompt('Tell me about work.')
  await s.onAnswer('Work sounds busy.')
  expect(files.get('/j/2026-12-07 2130.md')).toContain('**Claude:** Work sounds busy.')
})
