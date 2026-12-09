import { atom, read, update } from 'claude-code'
import type { Child, EngineInterface, Register } from 'claude-code'

import type { JournalStatus } from '../types'
import { END_TOOL, isAllowedTool } from './lib/journalGuard.ts'
import { HEADER_SYSTEM_PROMPT, JOURNAL_SYSTEM_PROMPT, parseHeader } from './lib/prompts.ts'
import { encodeLine, parseHelperLine } from './lib/protocol.ts'
import { JournalSession } from './lib/session.ts'
import { micList, parseMics } from './lib/mics.ts'

const status = atom({ plugin: 'talk-back', key: 'status' } as const, { kind: 'idle' } as JournalStatus)

const LABEL: Record<JournalStatus['kind'], string> = {
  idle: '', starting: 'Starting voice services…', listening: '🎙 Listening',
  thinking: 'Thinking…', speaking: '🔊 Speaking', error: '⚠',
}

let session: JournalSession | undefined
let token: Child | undefined // the helper, held open on both pipes
let journalDir = ''
let cwd = ''
let endTool = '' // the end tool's name as the engine listed it

// The controller writes the entry on most calls: run them one at a time, in
// order, so a late write can't recreate a file saveHeader just renamed.
let queue: Promise<unknown> = Promise.resolve()
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const done = queue.then(work)
  queue = done.catch(() => undefined)
  return done
}

// A /talk-back pick, kept across sessions; unset when none was made.
const stored = async ($: EngineInterface, key: string) => (await $.store.get(key)) as string | undefined

const MIC_KEY = 'mic' // the chosen mic's PipeWire node name; unset follows the system default

const listMics = async ($: EngineInterface) => parseMics((await $.process.run(['pw-dump'])).stdout)

// `/talk-back mic` lists the mics; `/talk-back mic <n>` picks one, 0 the system default.
async function chooseMic($: EngineInterface, pick: string): Promise<string> {
  const { mics, systemDefault } = await listMics($)
  const chosen = await stored($, MIC_KEY)
  if (!pick) return micList(mics, chosen, systemDefault)
  const n = Number(pick)
  if (n === 0) { await $.store.delete(MIC_KEY); return 'talk-back will follow the system default mic.' }
  const mic = Number.isInteger(n) ? mics[n - 1] : undefined
  if (!mic) return `There is no mic ${pick}.\n${micList(mics, chosen, systemDefault)}`
  await $.store.set(MIC_KEY, mic.name)
  return `talk-back will use ${mic.label}. It takes effect at the next /talk-back.`
}

// The chosen mic for the helper, unless it is unplugged: then the system default.
// Never throws: a mic problem never blocks the session.
async function micEnv($: EngineInterface): Promise<Record<string, string>> {
  const chosen = await stored($, MIC_KEY).catch(() => undefined)
  if (!chosen) return {}
  const mics = await listMics($).then(r => r.mics, () => undefined)
  if (!mics || mics.some(m => m.name === chosen)) return { TALKBACK_MIC_TARGET: chosen } // !mics: can't tell, try it
  $.ui.toast("The mic you chose isn't plugged in, so the system default is used.")
  return {}
}

// A list of names, ✓ on the chosen one.
const ticked = (names: string[], chosen: string) => names.map(n => (n === chosen ? `${n} ✓` : n)).join(', ')

const VOICE_KEY = 'voice'
const VOICES = ['ryan', 'sohee'] // Qwen3-TTS speakers; the helper uses ryan when none is chosen

// `/talk-back voice` shows the voices; `/talk-back voice <name>` picks one.
async function chooseVoice($: EngineInterface, pick: string): Promise<string> {
  const chosen = (await stored($, VOICE_KEY)) ?? VOICES[0]
  const name = pick.toLowerCase()
  if (VOICES.includes(name)) {
    await $.store.set(VOICE_KEY, name)
    return `talk-back will speak as ${name}. It takes effect at the next /talk-back.`
  }
  return `${pick ? `There is no voice ${pick}. ` : ''}Voices: ${ticked(VOICES, chosen)}. Pick one with /talk-back voice <name>.`
}

const TONE_KEY = 'tone'
// TTS instructions only; Claude's words and prompts don't change. warm is the helper's default.
const JOURNAL_TONES: Record<string, string> = {
  warm: 'Speak in a warm, gentle, unhurried tone.',
  calm: 'Speak in a calm, relaxed, peaceful tone, slowly and evenly.',
  gentle: 'Speak gently and kindly, with tender, patient care.',
  quiet: 'Speak softly and slowly, in a hushed, soothing tone.',
  bright: 'Speak in a light, cheerful, friendly tone.',
  steady: 'Speak in a grounded, steady, reassuring tone.',
}
const WORK_TONES: Record<string, string> = {
  brisk: 'Speak clearly and efficiently, at a brisk, confident pace.',
  focused: 'Speak in a calm, neutral, measured tone, with even pacing.',
  coach: 'Speak in an upbeat, encouraging, energetic tone.',
}
const TONES = { ...JOURNAL_TONES, ...WORK_TONES }

// `/talk-back tone` shows the tones; `/talk-back tone <name>` picks one.
async function chooseTone($: EngineInterface, pick: string): Promise<string> {
  const chosen = (await stored($, TONE_KEY)) ?? 'warm'
  const name = pick.toLowerCase()
  if (Object.hasOwn(TONES, name)) {
    await $.store.set(TONE_KEY, name)
    return `talk-back will speak in the ${name} tone. It takes effect at the next /talk-back.`
  }
  const list = (tones: Record<string, string>) => ticked(Object.keys(tones), chosen)
  return `${pick ? `There is no tone ${pick}. ` : ''}Journal: ${list(JOURNAL_TONES)}. Work: ${list(WORK_TONES)}. Pick one with /talk-back tone <name>.`
}

// Records, plays back and reports levels from the mic a session would use.
async function micTest($: EngineInterface) {
  const env = await micEnv($)
  const r = await $.process.run(['bun', `${$.plugin.root}/helper/micTest.ts`], { env, timeoutMs: 15000 })
  if (r.exitCode !== 0) throw new Error(r.stderr.trim() || `exit ${r.exitCode}`)
  const { peakDb, rmsDb, verdict } = JSON.parse(r.stdout.trim().split('\n').pop()!)
  const advice = {
    silent: 'Heard nothing: check the mic is unmuted, or pick another with /talk-back mic.',
    quiet: 'Quiet: raise its input volume in your sound settings (for the default mic: wpctl set-volume @DEFAULT_AUDIO_SOURCE@ 0.8).',
    fine: 'Level is fine.',
  }[verdict as 'silent' | 'quiet' | 'fine']
  $.ui.toast(`Mic test: peak ${peakDb} dBFS, RMS ${rmsDb} dBFS. ${advice}`)
}

// A marketplace install is only the repository: the helper's packages come later.
const isInstalled = ($: EngineInterface) => $.fs.exists(`${$.plugin.root}/node_modules/onnxruntime-node`)

// Makes ./.conversations and installs the helper's packages, once, on the first /talk-back.
async function prepare($: EngineInterface): Promise<void> {
  // A cloned repo could ship .conversations as a link to somewhere private.
  if ((await $.process.run(['test', '!', '-L', journalDir])).exitCode !== 0) {
    throw new Error(`${journalDir} is a symlink; talk-back only writes to a real folder.`)
  }
  await $.process.run(['mkdir', '-p', journalDir])
  if (await isInstalled($)) return
  const ran = await $.process
    .run(['bun', 'install', '--frozen-lockfile'], { cwd: $.plugin.root, timeoutMs: 300_000 })
    .catch(() => { throw new Error('talk-back needs Bun on your PATH: https://bun.sh') })
  if (ran.exitCode !== 0) throw new Error(`bun install failed: ${ran.stderr.trim().slice(-300)}`)
}

// Answers why the helper did not start, or nothing once it runs.
async function startSession($: EngineInterface): Promise<string | undefined> {
  const s = new JournalSession({
    send: msg => { if (token) void $.process.send({ token, text: encodeLine(msg) }) },
    // asUser: the words are the user's, not a message framed as the plugin's.
    submit: text => { void $.prompt.submit({ text, asUser: true }) },
    write: (path, content) => $.fs.write(path, content),
    rename: (from, to) => $.fs.rename(from, to),
    exists: path => $.fs.stat(path).then(
      () => true,
      err => { if (/ENOENT$/.test(String(err))) return false; throw err },
    ),
    notice: text => $.ui.toast(text),
    setStatus: st => { void update($, status, () => st) },
    now: () => new Date(),
  }, journalDir)
  session = s
  s.start()
  let opened: { token: Child }
  try {
    await prepare($)
    const env = await micEnv($)
    const voice = await stored($, VOICE_KEY).catch(() => undefined)
    if (voice) env.TALKBACK_VOICE = voice
    const tone = await stored($, TONE_KEY).catch(() => undefined)
    if (tone && Object.hasOwn(TONES, tone)) env.TALKBACK_INSTRUCTIONS = TONES[tone]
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
async function readHelper($: EngineInterface, s: JournalSession, helper: Child): Promise<void> {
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
  await inOrder(() => s.finish(parseHeader(reply?.isAnswered ? reply.text : '')))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    cwd = e.cwd
    journalDir = `${e.cwd}/.conversations`
    await $.command.register({
      name: 'talk-back', description: 'Start a spoken journal session (/talk-back end saves and stops; /talk-back mic picks the mic; /talk-back mic test records and plays back; /talk-back voice picks the voice; /talk-back tone picks the speaking tone)',
      argumentHint: '[end | mic [number | test] | voice [ryan | sohee] | tone [name]]',
    })
    endTool = (await $.tool.register({
      name: END_TOOL,
      description: 'Save and end the voice journal session. Call only after the user agrees to save.',
      isDeferred: false,
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Under eight words.' },
          summary: { type: 'string', description: 'Two or three sentences, second person.' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Three to six; one mood/<word>.' },
          last_message_only_ends: { type: 'boolean', description: "True if the user's last message only asks to end or save the session, with nothing else in it." },
        },
        required: ['title', 'summary', 'tags'],
      },
    })).tool
    return started
  })

  on('command.run', { command: 'talk-back' }, async ($, e) => {
    const [verb = '', pick = ''] = e.args.trim().split(/\s+/)
    if (verb === 'mic' && pick === 'test') {
      if (session?.isActive) return { text: 'A journal session is holding the mic. Run /talk-back end first.' }
      // In the background: recording and playback outlast the hook's budget.
      void micTest($).catch(err => $.ui.toast(`Mic test failed: ${String(err)}`))
      return { text: 'Recording for 4 seconds — speak now…' }
    }
    if (verb === 'voice') return { text: await chooseVoice($, pick) }
    if (verb === 'tone') return { text: await chooseTone($, pick) }
    if (verb === 'mic') {
      return { text: await chooseMic($, pick).catch(err => `Couldn't list the mics: ${String(err)}`) }
    }
    if (e.args.trim() === 'end') {
      if (!session?.isActive) return { text: 'No journal session is running.' }
      // In the background: a Haiku call and the queue can outlast the hook's budget.
      void endNow($).catch(err => $.ui.log(`talk-back: saving failed: ${String(err)}`, { to: 'debug' }))
      return { text: 'Saving your journal…' }
    }
    if (session?.isActive) return { text: 'A journal session is already running.' }
    if (!(await isInstalled($))) {
      // In the background: a first bun install can outlast the hook's budget. The band shows how it goes.
      void startSession($)
      return { text: `Setting up talk-back for its first run… Entries go to ${journalDir}.` }
    }
    const failed = await startSession($)
    if (failed) return { text: failed }
    return { text: `Journal session started. Entries go to ${journalDir}.` }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!session?.isActive) return composed
    return {
      sections: [...composed.sections, { id: 'talk-back:journal', text: JOURNAL_SYSTEM_PROMPT, scope: 'session' }],
    }
  })

  on('prompt.submit', async ($, e, next) => {
    const s = session
    if (s && !e.command) await inOrder(() => s.onPrompt(e.text)) // a slash command isn't journal text
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    // The end tool is served here, ahead of the permission check: no prompt mid-session.
    if (e.tool === endTool) {
      const s = session
      if (!s?.isActive) return { deny: 'No journal session is running.' }
      const path = await inOrder(() => s.saveHeader(parseHeader(JSON.stringify(e)), e.last_message_only_ends === true))
      return { result: `Saved to ${path}. Now say a one-sentence goodbye.` }
    }
    if (!session?.isActive || isAllowedTool(e.tool, e, journalDir, cwd)) return next(e)
    return { deny: `During a journal session Claude can only read ${journalDir}.` }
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
        <Text>{st.kind === 'error' ? `⚠ ${st.message}` : st.kind === 'starting' && st.text ? st.text : LABEL[st.kind]} </Text>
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
