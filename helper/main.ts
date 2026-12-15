import { encodeLine, type HelperToMod, parseModLine } from '../shared/protocol.ts'
import { loadConfig } from './config.ts'
import { FRAME_MS } from './frames.ts'
import { Latency, logLatency } from './latency.ts'
import { micFrames } from './mic.ts'
import { PAUSE_LOG, type Pause, Pauses } from './pauses.ts'
import { Recorder } from './recorder.ts'
import { LISTEN, REPLY_AFTER_SILENCE_MS, Segmenter, STOP_WATCH } from './segmenter.ts'
import { ensureService, parakeetService, qwenService, warmUp } from './services.ts'
import { Silero } from './silero.ts'
import { Speaker } from './speaker.ts'
import { isStopCommand } from './speechText.ts'
import { transcribe } from './stt.ts'

type Mode = 'paused' | 'listening' | 'speaking'
let mode: Mode = 'paused'
let speaking = '' // the sentence on the speakers now, to ignore its own "stop"

const config = loadConfig()
// /talk-back record on: the whole session's mic and messages, for replaying offline.
const recorder = config.record ? new Recorder() : undefined
const emit = (msg: HelperToMod) => {
  recorder?.event({ from: 'helper', ...msg })
  process.stdout.write(encodeLine(msg))
}
const deps = {
  fetch,
  exec: async (argv: string[]) => {
    const p = Bun.spawn(argv, { stdout: 'ignore', stderr: 'pipe' })
    return { code: await p.exited, stderr: await new Response(p.stderr).text() }
  },
  sleep: (ms: number) => Bun.sleep(ms),
  status: (text: string) => emit({ type: 'status', text }),
}
try {
  await Promise.all([ensureService(qwenService(config), deps), ensureService(parakeetService(config), deps)])
} catch (error) {
  emit({ type: 'error', message: String((error as Error).message) })
  process.exit(1)
}

void warmUp(config) // in the background: ready never waits for it
const vad = await Silero.create()
const latency = new Latency()
const speaker = new Speaker(config, () => latency.mark('audio'))
const listen = new Segmenter(LISTEN)
const watch = new Segmenter(STOP_WATCH)
const mic = new AbortController()

// Transcriptions in the order they were said, so a later `quiet` follows them.
let transcribing = Promise.resolve()
let silentMs = 0
let hasSpoken = false // since the last listen or quiet
const pauses = new Pauses()
let heardText: string[] = [] // this turn's segments, for the pause log

// One JSON line per pause in the user's turn: tuning data for ending turns on real speech.
function logPause(p: Pause | null) {
  if (p) logLatency(`${JSON.stringify({ at: new Date().toISOString(), ...p, text: heardText.join(' ') })}\n`, PAUSE_LOG, 0o600) // journal text: private
}

async function heardSegment(audio: Float32Array) {
  try {
    const text = await transcribe(audio, config)
    latency.mark('text')
    if (text) { heardText.push(text); emit({ type: 'segment', text }) }
  } catch (error) {
    emit({ type: 'error', message: `Didn't catch that: ${(error as Error).message}` })
  }
}

async function heardWhileSpeaking(audio: Float32Array) {
  try {
    if (isStopCommand(await transcribe(audio, config), speaking)) speaker.stop()
  } catch {} // a missed "stop" is no reason to break the answer
}

async function runMic() {
  for await (const frame of micFrames(mic.signal)) {
    recorder?.frame(frame)
    const p = await vad.probability(frame)
    if (mode === 'listening') {
      logPause(pauses.frame(p >= LISTEN.threshold))
      const audio = listen.push(frame, p)
      if (audio) {
        latency.mark('closed', audio.length / 16000)
        transcribing = transcribing.then(() => heardSegment(audio)) // keeps listening: the mod pauses on submit
      }
      if (p >= LISTEN.threshold) { silentMs = 0; hasSpoken = true; latency.mark('speech') }
      else if (hasSpoken && (silentMs += FRAME_MS) >= REPLY_AFTER_SILENCE_MS) {
        hasSpoken = false
        void transcribing.then(() => emit({ type: 'quiet' }))
      }
    } else if (mode === 'speaking') {
      const audio = watch.push(frame, p)
      if (audio) void heardWhileSpeaking(audio)
    }
  }
}

// A reply starts with its first piece; the band shows Speaking until it has all played.
function startReply() {
  if (mode === 'speaking') return
  mode = 'speaking'
  watch.reset()
  emit({ type: 'speaking' })
}

const onSentence = (s: string) => { speaking = s; latency.mark('tts') }

async function endReply(text: string) {
  startReply()
  let how: 'spoke' | 'interrupted' = 'spoke'
  try {
    if (await speaker.end(text, onSentence) === 'stopped') how = 'interrupted'
    emit({ type: how })
  } catch (error) {
    emit({ type: 'error', message: `Couldn't speak: ${(error as Error).message}` })
    emit({ type: 'spoke' })
  } finally {
    mode = 'paused'
    speaking = ''
    logLatency(latency.done(how))
  }
}

function quit(): never {
  speaker.stop()
  mic.abort()
  process.exit(0)
}

// Without a mic the session can't go on: say so and end.
runMic().then(
  () => { throw new Error('the recorder exited') },
).catch(error => {
  if (mic.signal.aborted) return // quit() stopped it
  emit({ type: 'error', message: `The microphone stopped: ${(error as Error).message}` })
  speaker.stop()
  process.exit(1)
})
emit({ type: 'ready' })

for await (const line of console) {
  const cmd = parseModLine(line)
  if (cmd) recorder?.event({ from: 'mod', ...cmd })
  if (cmd?.type === 'listen') { latency.reset(); listen.reset(); vad.reset(); silentMs = 0; hasSpoken = false; pauses.listen(); heardText = []; mode = 'listening' }
  else if (cmd?.type === 'pause') { latency.mark('asked'); if (mode === 'listening') { logPause(pauses.sent()); mode = 'paused' } } // never cut the stop check
  else if (cmd?.type === 'say') { latency.mark('first', cmd.text.length); startReply(); speaker.add(cmd.text, onSentence) }
  else if (cmd?.type === 'speak') { latency.mark('first', cmd.text.length); void endReply(cmd.text) }
  else if (cmd?.type === 'stop') speaker.stop()
  else if (cmd?.type === 'exit') quit()
}
quit()
