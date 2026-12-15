import { appendFileSync, mkdirSync } from 'node:fs'
import { CACHE_DIR } from './latency.ts'

export const RECORDINGS = `${CACHE_DIR}/recordings`

// A session's mic as raw 16 kHz mono s16le, and every message between mod and
// helper tagged with the frame it came at, so turns can be replayed offline.
// Private journal audio: the files are the user's alone (0600 in a 0700 folder).
export class Recorder {
  private frames = 0
  private pcm: string
  private events: string

  constructor(dir = RECORDINGS, now = new Date()) {
    const stem = `${dir}/${now.toISOString().replace(/[:.]/g, '-')}`
    this.pcm = `${stem}.pcm`
    this.events = `${stem}.events.jsonl`
    try { mkdirSync(dir, { recursive: true, mode: 0o700 }) } catch {}
  }

  frame(f: Float32Array): void {
    const s16 = Int16Array.from(f, x => Math.max(-32768, Math.min(32767, Math.round(x * 32768))))
    this.append(this.pcm, new Uint8Array(s16.buffer))
    this.frames++
  }

  event(e: object): void {
    this.append(this.events, `${JSON.stringify({ frame: this.frames, ...e })}\n`)
  }

  // Recording never breaks a session: a failed write is dropped.
  private append(path: string, data: string | Uint8Array): void {
    try { appendFileSync(path, data, { mode: 0o600 }) } catch {}
  }
}
