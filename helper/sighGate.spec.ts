import { expect, test } from 'bun:test'
import { SighGate } from './sighGate.ts'

const frame = (sample: number) => new Uint8Array(new Int16Array(480).fill(sample).buffer)
const LOUD = frame(3000) // about −21 dB
const SOFT = frame(100) // about −50 dB: a quiet breath
// A noise-like frame at about −30 dB: a sample that flips sign every step.
const HISS = new Uint8Array(Int16Array.from({ length: 480 }, (_, i) => (i % 2 ? 1000 : -1000)).buffer)

function run(frames: Uint8Array[]): string {
  const g = new SighGate()
  const pcm = new Uint8Array(frames.length * 960)
  frames.forEach((f, i) => pcm.set(f, i * 960))
  const out: Uint8Array[] = []
  for (let i = 0; i < pcm.length; i += 777) out.push(...g.push(pcm.slice(i, i + 777))) // chunks that split frames
  out.push(...g.end())
  const all = Buffer.concat(out)
  expect(all.length).toBe(pcm.length)
  return Array.from({ length: frames.length }, (_, i) => {
    const v = new Int16Array(all.buffer, all.byteOffset + i * 960, 480)[0]
    return v === 3000 ? 'L' : v === 100 ? 's' : v === -1000 ? 'h' : '.'
  }).join('')
}

test('a sigh, 360 ms or more of breathy noise, is silenced', () => {
  expect(run([LOUD, ...Array(10).fill(HISS), LOUD, ...Array(10).fill(HISS), LOUD]))
    .toBe('L' + '.'.repeat(21) + 'L') // one frame of voice doesn't break a sigh
})

test('an "s" in a word and a quiet breath are kept', () => {
  expect(run([LOUD, ...Array(14).fill(HISS), LOUD])).toBe('L' + 'h'.repeat(14) + 'L')
  expect(run([LOUD, frame(0), ...Array(20).fill(SOFT), LOUD])).toBe('L.' + 's'.repeat(20) + 'L')
})
