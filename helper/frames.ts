export const FRAME = 512 // samples per frame: Silero's chunk at 16 kHz
export const FRAME_MS = 32

// Turns s16le PCM bytes, arriving in any chunk size, into float frames.
export class FrameSplitter {
  private pending = new Uint8Array(0)
  constructor(private frameSize = FRAME) {}

  push(bytes: Uint8Array): Float32Array[] {
    const all = new Uint8Array(this.pending.length + bytes.length)
    all.set(this.pending)
    all.set(bytes, this.pending.length)
    const frameBytes = this.frameSize * 2
    const whole = Math.floor(all.length / frameBytes)
    const view = new DataView(all.buffer)
    const frames: Float32Array[] = []
    for (let f = 0; f < whole; f++) {
      const frame = new Float32Array(this.frameSize)
      for (let i = 0; i < this.frameSize; i++) frame[i] = view.getInt16(f * frameBytes + i * 2, true) / 32768
      frames.push(frame)
    }
    this.pending = all.slice(whole * frameBytes)
    return frames
  }
}
