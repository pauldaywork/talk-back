import { FrameSplitter } from './frames.ts'

// 16 kHz mono 16-bit from PipeWire's default source, as 512-sample frames.
export async function* micFrames(signal: AbortSignal): AsyncGenerator<Float32Array> {
  const rec = Bun.spawn(
    ['pw-record', '--raw', '--rate', '16000', '--channels', '1', '--format', 's16', '-'],
    { stdout: 'pipe', stderr: 'ignore' },
  )
  signal.addEventListener('abort', () => rec.kill(), { once: true })
  const splitter = new FrameSplitter(512)
  for await (const chunk of rec.stdout) yield* splitter.push(chunk)
}
