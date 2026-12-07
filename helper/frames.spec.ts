import { expect, test } from 'bun:test'
import { FrameSplitter } from './frames.ts'

test('bytes split across chunks become whole frames', () => {
  const f = new FrameSplitter(2)
  const pcm = new Int16Array([16384, -16384, 0, 32767])
  const bytes = new Uint8Array(pcm.buffer)
  expect(f.push(bytes.subarray(0, 3))).toEqual([])
  const frames = f.push(bytes.subarray(3))
  expect(frames.map(fr => Array.from(fr))).toEqual([[0.5, -0.5], [0, 32767 / 32768]])
})
