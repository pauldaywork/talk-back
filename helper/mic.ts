import { FRAME, FRAME_MS, FrameSplitter } from './frames.ts'

export const PCM_16K = ['--raw', '--rate', '16000', '--channels', '1', '--format', 's16']

// The mic /talk-back mic chose; pw-record falls back to the default if it's gone.
export const recordArgv = () => {
  const target = process.env.TALKBACK_MIC_TARGET
  return ['pw-record', ...PCM_16K, ...(target ? ['--target', target] : []), '-']
}

// 16 kHz mono 16-bit from the mic recordArgv picks, as FRAME-sample frames.
// TALKBACK_MIC_PCM names a raw s16le 16 kHz mono file to play instead, for tests.
export async function* micFrames(signal: AbortSignal): AsyncGenerator<Float32Array> {
  const file = process.env.TALKBACK_MIC_PCM
  if (file) return yield* fileFrames(file, signal)
  const rec = Bun.spawn(recordArgv(), { stdout: 'pipe', stderr: 'ignore' })
  signal.addEventListener('abort', () => rec.kill(), { once: true })
  const splitter = new FrameSplitter()
  for await (const chunk of rec.stdout) yield* splitter.push(chunk)
}

// Plays the file at real time like a mic, then silence until aborted.
async function* fileFrames(path: string, signal: AbortSignal): AsyncGenerator<Float32Array> {
  const frames = new FrameSplitter().push(new Uint8Array(await Bun.file(path).arrayBuffer()))
  for (let i = 0; !signal.aborted; i++) {
    yield frames[i] ?? new Float32Array(FRAME)
    await Bun.sleep(FRAME_MS)
  }
}
