import { expect, test } from 'bun:test'
import * as ort from 'onnxruntime-node'

test('the Silero model loads with the expected tensors', async () => {
  const session = await ort.InferenceSession.create(
    new URL('../models/silero_vad.onnx', import.meta.url).pathname)
  expect(session.inputNames).toEqual(['input', 'state', 'sr'])
  expect(session.outputNames).toEqual(['output', 'stateN'])
})
