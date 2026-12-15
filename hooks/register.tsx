import { atom, read, update } from 'claude-code'
import type { Child, EngineInterface, Register } from 'claude-code'

import type { ConversationStatus } from '../types'
import { END_TOOL, isAllowedTool } from './lib/conversationGuard.ts'
import { CONVERSATION_PROMPTS, HEADER_SYSTEM_PROMPT, parseHeader } from './lib/prompts.ts'
import { encodeLine, parseHelperLine } from '../shared/protocol.ts'
import { ConversationSession } from './lib/session.ts'
import type { Header } from './lib/transcript.ts'
import { canRamble, chooseDebug, chooseMic, choosePause, choosePrompt, chooseRamble, chooseRecord, chooseTone, chooseVoice, conversationPrompt, helperEnv, micTest, TEST_SIZES, voiceTest } from './settings.ts'

const status = atom({ plugin: 'talk-back', key: 'status' } as const, { kind: 'idle' } as ConversationStatus)

const LABEL: Record<ConversationStatus['kind'], string> = {
  idle: '', starting: 'Starting voice services…', listening: '🎙 Listening',
  thinking: 'Thinking…', speaking: '🔊 Speaking', error: '⚠',
}

const RAMBLING = "🎙 Rambling: say \"I'm done\" for a reply"

let session: ConversationSession | undefined
let token: Child | undefined // the helper, held open on both pipes
let conversationDir = ''
let cwd = ''
let promptName = '' // the conversation prompt's name, fixed when the session starts
let endTool = '' // the end tool's name as the engine listed it

// The controller writes the entry on most calls: run them one at a time, in
// order, so a late write can't recreate a file saveHeader just renamed.
let queue: Promise<unknown> = Promise.resolve()
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const done = queue.then(work)
  queue = done.catch(() => undefined)
  return done
}

// A marketplace install is only the repository: the helper's packages come later.
const isInstalled = ($: EngineInterface) => $.fs.exists(`${$.plugin.root}/node_modules/onnxruntime-node`)

// Makes ./.conversations and installs the helper's packages, once, on the first /talk-back.
async function prepare($: EngineInterface): Promise<void> {
  // A cloned repo could ship .conversations as a link to somewhere private.
  if ((await $.process.run(['test', '!', '-L', conversationDir])).exitCode !== 0) {
    throw new Error(`${conversationDir} is a symlink; talk-back only writes to a real folder.`)
  }
  await $.process.run(['mkdir', '-p', conversationDir])
  if (await isInstalled($)) return
  const ran = await $.process
    .run(['bun', 'install', '--frozen-lockfile'], { cwd: $.plugin.root, timeoutMs: 300_000 })
    .catch(() => { throw new Error('talk-back needs Bun on your PATH: https://bun.sh') })
  if (ran.exitCode !== 0) throw new Error(`bun install failed: ${ran.stderr.trim().slice(-300)}`)
}

// Tags a saved entry with the system prompt it ran under, to compare prompts later.
const withPromptTag = (h: Header): Header => ({ ...h, tags: [...h.tags, `prompt/${promptName}`] })

// Answers why the helper did not start, or nothing once it runs.
async function startSession($: EngineInterface): Promise<string | undefined> {
  const rambles = await canRamble($)
  promptName = await conversationPrompt($)
  const s = new ConversationSession({
    send: msg => { if (token) void $.process.send({ token, text: encodeLine(msg) }) },
    // asUser: the words are the user's, not a message framed as the plugin's.
    submit: text => { void $.prompt.submit({ text, asUser: true }) },
    write: (path, content) => $.fs.write(path, content),
    rename: (from, to) => $.fs.rename(from, to),
    remove: path => $.fs.remove(path),
    exists: path => $.fs.stat(path).then(
      () => true,
      err => { if (/ENOENT$/.test(String(err))) return false; throw err },
    ),
    notice: text => $.ui.toast(text),
    setStatus: st => { void update($, status, () => st) },
    now: () => new Date(),
  }, conversationDir, rambles)
  session = s
  s.start()
  let opened: { token: Child }
  try {
    await prepare($)
    const env = await helperEnv($)
    opened = await $.process.open({ argv: ['bun', `${$.plugin.root}/helper/main.ts`], cwd: $.plugin.root, env })
  } catch (err) {
    const message = `The voice helper did not start: ${String(err)}.`
    await inOrder(async () => {
      await s.onHelper({ type: 'error', message })
      await s.onHelperExit()
    })
    return message
  }
  token = opened.token
  void readHelper($, s, opened.token)
}

// Feeds the helper's stdout lines to the session until the helper exits.
async function readHelper($: EngineInterface, s: ConversationSession, helper: Child): Promise<void> {
  let rest = ''
  try {
    for (;;) {
      const piece = await $.process.read({ token: helper })
      if ('exit' in piece) return
      if (!('text' in piece)) continue
      if (piece.stream !== 'stdout') { $.ui.log(piece.text, { to: 'debug' }); continue }
      rest += piece.text
      const lines = rest.split('\n')
      rest = lines.pop()!
      for (const line of lines) {
        const msg = parseHelperLine(line)
        // One failed write is logged; the conversation goes on.
        if (msg) await inOrder(() => s.onHelper(msg)).catch(err => $.ui.log(`talk-back: ${String(err)}`, { to: 'debug' }))
      }
    }
  } catch (err) {
    $.ui.log(`talk-back: the helper stream failed: ${String(err)}`, { to: 'debug' })
  } finally {
    // However the stream ends, the session ends with it, so the guard lifts.
    token = undefined
    await inOrder(() => s.onHelperExit()).catch(() => undefined)
  }
}

async function endNow($: EngineInterface) {
  const s = session
  if (!s?.isActive) return
  const reply = await $.model
    .complete({ model: 'haiku', system: HEADER_SYSTEM_PROMPT, prompt: s.transcriptText() })
    .catch(() => undefined)
  await inOrder(() => s.finish(withPromptTag(parseHeader(reply?.isAnswered ? reply.text : ''))))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    cwd = e.cwd
    conversationDir = `${e.cwd}/.conversations`
    await $.command.register({
      name: 'talk-back', description: 'Start a spoken conversation (/talk-back end saves and stops; /talk-back mic picks the mic; /talk-back mic test records and plays back; /talk-back test short|medium|long speaks a sample reply; /talk-back voice picks the voice; /talk-back tone picks the speaking tone; /talk-back prompt picks the system prompt; /talk-back pause sets the seconds after a paragraph; /talk-back debug true|false beeps around each block; /talk-back record on|off saves session audio to replay; /talk-back ramble on|off)',
      argumentHint: '[end | test [short | medium | long] | mic [number | test] | voice [dylan | ryan | sohee | eric] | tone [name] | prompt [name] | pause [seconds] | debug [true | false] | record [on | off] | ramble [on | off]]',
    })
    endTool = (await $.tool.register({
      name: END_TOOL,
      description: 'Save the voice conversation and end it, or with start_new, save it and start a new one. Call only after the user agrees to save, or asks for a new chat or topic.',
      isDeferred: false,
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Under eight words.' },
          summary: { type: 'string', description: 'Two or three sentences, second person.' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Three to six; one mood/<word>.' },
          last_message_only_ends: { type: 'boolean', description: "True if the user's last message only asks to end or save the session, with nothing else in it." },
          start_new: { type: 'boolean', description: 'True if the user asked to start a new chat or change topic: the voice keeps going and a new entry begins.' },
        },
        required: ['title', 'summary', 'tags'],
      },
    })).tool
    return started
  })

  on('command.run', { command: 'talk-back' }, async ($, e) => {
    const [verb = '', pick = ''] = e.args.trim().split(/\s+/)
    if (verb === 'mic' && pick === 'test') {
      if (session?.isActive) return { text: 'A conversation is holding the mic. Run /talk-back end first.' }
      // In the background: recording and playback outlast the hook's budget.
      void micTest($).catch(err => $.ui.toast(`Mic test failed: ${String(err)}`))
      return { text: 'Recording for 4 seconds — speak now…' }
    }
    if (verb === 'test') {
      const size = pick.toLowerCase() || 'short'
      if (!TEST_SIZES.includes(size)) return { text: `There is no ${pick} test. Pick /talk-back test short, medium or long.` }
      if (session?.isActive) return { text: 'A conversation is running. Run /talk-back end first.' }
      // In the background: the sample plays for longer than the hook's budget.
      void voiceTest($, size).catch(err => $.ui.toast(`Voice test failed: ${String(err)}`))
      return { text: `Speaking the ${size} sample reply with the current voice and tone…` }
    }
    if (verb === 'voice') return { text: await chooseVoice($, pick) }
    if (verb === 'tone') return { text: await chooseTone($, pick) }
    if (verb === 'prompt') return { text: await choosePrompt($, pick) }
    if (verb === 'debug') return { text: await chooseDebug($, pick) }
    if (verb === 'record') return { text: await chooseRecord($, pick) }
    if (verb === 'pause') return { text: await choosePause($, pick) }
    if (verb === 'ramble') return { text: await chooseRamble($, pick) }
    if (verb === 'mic') {
      return { text: await chooseMic($, pick).catch(err => `Couldn't list the mics: ${String(err)}`) }
    }
    if (e.args.trim() === 'end') {
      if (!session?.isActive) return { text: 'No conversation is running.' }
      // In the background: a Haiku call and the queue can outlast the hook's budget.
      void endNow($).catch(err => $.ui.log(`talk-back: saving failed: ${String(err)}`, { to: 'debug' }))
      return { text: 'Saving your conversation…' }
    }
    if (session?.isActive) return { text: 'A conversation is already running.' }
    if (!(await isInstalled($))) {
      // In the background: a first bun install can outlast the hook's budget. The band shows how it goes.
      void startSession($)
      return { text: `Setting up talk-back for its first run… Entries go to ${conversationDir}.` }
    }
    const failed = await startSession($)
    if (failed) return { text: failed }
    return { text: `Conversation started. Entries go to ${conversationDir}.` }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!session?.isActive) return composed
    return {
      sections: [...composed.sections, { id: 'talk-back:conversation', text: CONVERSATION_PROMPTS[promptName], scope: 'session' }],
    }
  })

  on('prompt.submit', async ($, e, next) => {
    const s = session
    if (s && !e.command) await inOrder(() => s.onPrompt(e.text)) // a slash command isn't conversation text
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    // The end tool is served here, ahead of the permission check: no prompt mid-session.
    if (e.tool === endTool) {
      const s = session
      if (!s?.isActive) return { deny: 'No conversation is running.' }
      const isNewTopic = e.start_new === true
      const path = await inOrder(() => s.saveHeader(withPromptTag(parseHeader(JSON.stringify(e))), e.last_message_only_ends === true, isNewTopic))
      if (!isNewTopic) return { result: `Saved to ${path}. Now say a one-sentence goodbye.` }
      const saved = path ? `Saved to ${path}.` : 'Nothing to save yet.'
      return { result: `${saved} Now say one short line inviting the new topic, such as "Saved. What's next?"` }
    }
    if (!session?.isActive || isAllowedTool(e.tool, e, conversationDir, cwd)) return next(e)
    return { deny: `During a conversation Claude can only read ${conversationDir}.` }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'talk-back: its guard failed.' }))

  // Claude's reply is said sentence by sentence as it is written, not after the turn.
  on('turn.step', async function* ($, e, next) {
    const beneath = next(e)
    let block = -1
    for await (const c of beneath) {
      const s = session
      if (s?.isActive && !e.agentId && c.kind === 'text') {
        try { s.onText(c.text, c.index !== block) } catch {} // never break the stream
        block = c.index
      }
      yield c
    }
    return beneath.result
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    const s = session
    // Every main-loop turn, answered or not, so the session never sticks at Thinking.
    if (s?.isActive && !e.agentId) await inOrder(() => s.onAnswer(e.answer, e.isAborted))
    return done
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const st = await read($, status)
    if (st.kind === 'idle') return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box>
        <Text>{st.kind === 'error' ? `⚠ ${st.message}` : st.kind === 'starting' && st.text ? st.text : st.kind === 'listening' && st.isRambling ? RAMBLING : LABEL[st.kind]} </Text>
        {st.kind === 'speaking' && (
          <Button key="stop" label="Stop" onPress={() => session?.stop()} />
        )}
        {session?.isActive && (
          <Button key="end" label="End & save" onPress={() => endNow($)} />
        )}
      </Box>
    )
  })
}
