import { beforeEach, expect, test } from 'bun:test'
import type { ModToHelper } from './protocol.ts'
import { OPENING_PROMPT, parseHeader } from './prompts.ts'
import { type Effects, JournalSession } from './session.ts'

let sent: ModToHelper[]
let submitted: string[]
let files: Map<string, string>
let statuses: string[]
let s: JournalSession

beforeEach(() => {
  sent = []; submitted = []; files = new Map(); statuses = []
  const fx: Effects = {
    send: m => { sent.push(m) },
    submit: t => { submitted.push(t) },
    write: async (p, c) => { files.set(p, c) },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a) },
    setStatus: st => { statuses.push(st.kind) },
    now: () => new Date(2026, 11, 7, 21, 30),
  }
  s = new JournalSession(fx, '/j')
  s.start()
})

const OPEN = '/j/2026-12-07 2130.md'

test('starting waits for the helper, then asks Claude to greet', async () => {
  expect(statuses).toEqual(['starting'])
  await s.onHelper({ type: 'ready' })
  expect(submitted).toEqual([OPENING_PROMPT])
  await s.onPrompt(OPENING_PROMPT) // the engine echoes it back
  expect(files.get(OPEN)).toBeUndefined() // the opening prompt isn't journal text
})

test("Claude's answer is saved and spoken, then it listens", async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hello. What is on your mind?')
  expect(files.get(OPEN)).toContain('**Claude:** Hello. What is on your mind?')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Hello. What is on your mind?' })
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
})

test('statements keep listening; a question sends everything heard', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onHelper({ type: 'segment', text: 'I had a rough day.' })
  expect(submitted).toEqual([OPENING_PROMPT])
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  await s.onHelper({ type: 'segment', text: 'What do you think?' })
  expect(submitted.at(-1)).toBe('I had a rough day. What do you think?')
  expect(statuses.at(-1)).toBe('thinking')
  await s.onPrompt('I had a rough day. What do you think?')
  expect(files.get(OPEN)).toContain('**You:** I had a rough day. What do you think?')
})

test('an interruption goes straight back to listening', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onHelper({ type: 'interrupted' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
})

test('ending through the tool saves the header, speaks goodbye, then exits', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Shall I save this?')
  const path = await s.saveHeader({ title: 'Rough day', summary: 'You talked.', tags: ['mood/tired'] })
  expect(path).toBe('/j/2026-12-07 2130 Rough day.md')
  expect(files.has(OPEN)).toBe(false)
  expect(files.get(path)).toContain('# Rough day')
  await s.onAnswer('Goodnight.')
  expect(files.get(path)).toContain('**Claude:** Goodnight.')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Goodnight.' })
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
  expect(statuses.at(-1)).toBe('idle')
})

test('End & save writes the header and exits at once', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hi.')
  await s.finish(parseHeader('{"title":"Quick one","summary":"","tags":[]}'))
  expect(files.has('/j/2026-12-07 2130 Quick one.md')).toBe(true)
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
})

test('a helper that dies leaves the transcript and shows the error', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hi.')
  await s.onHelperExit()
  expect(files.get(OPEN)).toContain('Hi.')
  expect(statuses.at(-1)).toBe('error')
  expect(s.isActive).toBe(false)
})

test('a helper error is shown without ending the session', async () => {
  await s.onHelper({ type: 'error', message: 'Kokoro failed' })
  expect(statuses.at(-1)).toBe('error')
  expect(s.isActive).toBe(true)
})
