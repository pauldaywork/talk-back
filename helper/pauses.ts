import { FRAME_MS } from './frames.ts'
import { CACHE_DIR } from './latency.ts'

// A silence inside the user's turn: when it started (ms since listen), how long, how it ended.
export type Pause = { startMs: number; ms: number; end: 'resumed' | 'sent' }

// Shorter silences are breaths between words, not pauses.
export const MIN_PAUSE_MS = 300

export const PAUSE_LOG = `${CACHE_DIR}/pauses.log`

// The silences in one listening turn, from each frame's VAD verdict.
export class Pauses {
  private frames = 0 // since listen
  private silent = 0 // frames in the current silence
  private hasSpoken = false

  listen(): void { this.frames = 0; this.silent = 0; this.hasSpoken = false }

  // The pause this frame's speech ended, if long enough.
  frame(isSpeech: boolean): Pause | null {
    let done: Pause | null = null
    if (isSpeech) {
      if (this.hasSpoken) done = this.pause('resumed')
      this.hasSpoken = true
      this.silent = 0
    } else if (this.hasSpoken) this.silent++
    this.frames++
    return done
  }

  // The turn was sent: the pause it was sent in, if any. The next turn starts empty.
  sent(): Pause | null {
    const done = this.hasSpoken ? this.pause('sent') : null
    this.listen()
    return done
  }

  private pause(end: Pause['end']): Pause | null {
    const ms = this.silent * FRAME_MS
    return ms < MIN_PAUSE_MS ? null : { startMs: (this.frames - this.silent) * FRAME_MS, ms, end }
  }
}
