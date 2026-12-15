// Silences sighs in Qwen3-TTS's 24 kHz 16-bit PCM: the model sometimes breathes
// out loudly, up to −31 dB, in place of a word. A sigh is noise-like for
// SIGH_FRAMES or more; the longest "s" or "sh" in a word measured 280 ms. Up to
// GAP_FRAMES of other sound may break the noise. Ordinary breaths are kept.
const FRAME = 960 // 20 ms
const SILENT_DB = -70
const NOISY_CROSSINGS = 150
const SIGH_FRAMES = 18 // 360 ms
const GAP_FRAMES = 2

function level(frame: Uint8Array): number {
  const s = new Int16Array(frame.buffer, frame.byteOffset, frame.length / 2)
  let e = 0
  for (const x of s) e += x * x
  return 10 * Math.log10(e / s.length / 32768 ** 2 + 1e-12)
}

// How often the wave crosses zero in a frame: breath and hiss cross far more than a voice.
function crossings(frame: Uint8Array): number {
  const s = new Int16Array(frame.buffer, frame.byteOffset, frame.length / 2)
  let n = 0
  for (let i = 1; i < s.length; i++) if ((s[i]! >= 0) !== (s[i - 1]! >= 0)) n++
  return n
}

export class SighGate {
  private rest = new Uint8Array(0) // less than a frame
  private held: Uint8Array[] = [] // a noisy run, held until it is known to be a sigh or not
  private gap = 0
  private inSigh = false

  // Audio safe to play now: a noisy run waits up to SIGH_FRAMES.
  push(chunk: Uint8Array): Uint8Array[] {
    const all = new Uint8Array(this.rest.length + chunk.length)
    all.set(this.rest)
    all.set(chunk, this.rest.length)
    const out: Uint8Array[] = []
    let at = 0
    for (; at + FRAME <= all.length; at += FRAME) {
      const frame = all.slice(at, at + FRAME)
      const noisy = level(frame) > SILENT_DB && crossings(frame) > NOISY_CROSSINGS
      if (this.inSigh) {
        if (noisy) out.push(new Uint8Array(FRAME))
        else { this.inSigh = false; out.push(frame) }
      } else if (noisy) {
        this.held.push(frame)
        this.gap = 0
        if (this.held.length >= SIGH_FRAMES) {
          out.push(...this.held.map(() => new Uint8Array(FRAME)))
          this.held = []
          this.inSigh = true
        }
      } else if (this.held.length && ++this.gap <= GAP_FRAMES) {
        this.held.push(frame)
      } else {
        out.push(...this.held, frame)
        this.held = []
        this.gap = 0
      }
    }
    this.rest = all.slice(at)
    return out
  }

  // The rest, once the clip has ended.
  end(): Uint8Array[] {
    const out = [...this.held, this.rest]
    this.held = []
    this.rest = new Uint8Array(0)
    this.gap = 0
    this.inSigh = false
    return out
  }
}
