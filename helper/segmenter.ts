import { FRAME_MS } from './frames.ts'

export type SegmenterOptions = {
  threshold: number; silenceMs: number; minSpeechMs: number; preRollMs: number; maxMs: number
}

// The user's turn: a 2 s pause ends a stretch of speech.
export const LISTEN: SegmenterOptions = {
  threshold: 0.5, silenceMs: 2000, minSpeechMs: 250, preRollMs: 300, maxMs: 600_000,
}
// However a thought ends, this much silence after it means the user is done and
// wants a reply; shorter pauses wait for a question.
export const REPLY_AFTER_SILENCE_MS = 6000

// While Claude speaks: short bursts, to catch "stop" quickly.
export const STOP_WATCH: SegmenterOptions = {
  threshold: 0.5, silenceMs: 400, minSpeechMs: 150, preRollMs: 100, maxMs: 3000,
}

export class Segmenter {
  private pre: Float32Array[] = []
  private seg: Float32Array[] = []
  private speechFrames = 0
  private silentFrames = 0

  constructor(private o: SegmenterOptions) {}

  reset(): void {
    this.pre = []; this.seg = []; this.speechFrames = 0; this.silentFrames = 0
  }

  // Returns a finished segment's audio, or null while none has finished.
  push(frame: Float32Array, prob: number): Float32Array | null {
    const isSpeech = prob >= this.o.threshold
    if (this.seg.length === 0) {
      if (!isSpeech) {
        this.pre.push(frame)
        if (this.pre.length > this.o.preRollMs / FRAME_MS) this.pre.shift()
        return null
      }
      this.seg = [...this.pre, frame]
      this.pre = []
      this.speechFrames = 1
      this.silentFrames = 0
      return null
    }
    this.seg.push(frame)
    if (isSpeech) { this.speechFrames++; this.silentFrames = 0 } else this.silentFrames++
    const isTooLong = this.seg.length * FRAME_MS >= this.o.maxMs
    if (this.silentFrames * FRAME_MS < this.o.silenceMs && !isTooLong) return null
    const isLongEnough = this.speechFrames * FRAME_MS >= this.o.minSpeechMs
    const out = this.seg
    this.reset()
    return isLongEnough ? concat(out) : null
  }
}

function concat(frames: Float32Array[]): Float32Array {
  const out = new Float32Array(frames.reduce((n, f) => n + f.length, 0))
  let at = 0
  for (const f of frames) { out.set(f, at); at += f.length }
  return out
}
