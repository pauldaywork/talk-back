import { expect, test } from 'bun:test'
import { Segmenter } from './segmenter.ts'

const opts = { threshold: 0.5, silenceMs: 96, minSpeechMs: 64, preRollMs: 32, maxMs: 10_000 }
const frame = (v: number) => new Float32Array(4).fill(v)

function run(s: Segmenter, probs: number[]) {
  return probs.map((p, i) => s.push(frame(i), p))
}

test('a segment closes after the silence, with one pre-roll frame', () => {
  const out = run(new Segmenter(opts), [0, 0, 0.9, 0.9, 0.9, 0, 0, 0])
  const done = out.filter(Boolean)
  expect(done.length).toBe(1)
  expect(out.findIndex(Boolean)).toBe(7) // the third silent frame closes it
  // pre-roll frame 1, speech 2–4, silence 5–7
  expect(Array.from(done[0]!).filter((_, i) => i % 4 === 0)).toEqual([1, 2, 3, 4, 5, 6, 7])
})

test('a click shorter than minSpeech is dropped', () => {
  expect(run(new Segmenter(opts), [0, 0.9, 0, 0, 0, 0]).every(x => x === null)).toBe(true)
})

test('a short pause inside speech keeps one segment', () => {
  const out = run(new Segmenter(opts), [0.9, 0.9, 0, 0.9, 0.9, 0, 0, 0])
  expect(out.filter(Boolean).length).toBe(1)
})

test('a long monologue is cut at maxMs', () => {
  const s = new Segmenter({ ...opts, maxMs: 160 })
  expect(run(s, [0.9, 0.9, 0.9, 0.9, 0.9]).filter(Boolean).length).toBe(1)
})
