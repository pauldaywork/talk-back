import { expect, test } from 'bun:test'
import * as ort from 'onnxruntime-node'

test('the Silero model loads with the expected tensors', async () => {
  const session = await ort.InferenceSession.create(
    new URL('../models/silero_vad.onnx', import.meta.url).pathname)
  expect(session.inputNames).toEqual(['input', 'state', 'sr'])
  expect(session.outputNames).toEqual(['output', 'stateN'])
})
import { Silero } from './silero.ts'

test('silence scores low', async () => {
  const vad = await Silero.create()
  let p = 0
  for (let i = 0; i < 10; i++) p = await vad.probability(new Float32Array(512))
  expect(p).toBeLessThan(0.1)
})

test('a frame of the wrong size is refused', async () => {
  const vad = await Silero.create()
  await expect(vad.probability(new Float32Array(100))).rejects.toThrow(/512/)
})
