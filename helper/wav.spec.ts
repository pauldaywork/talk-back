import { expect, test } from 'bun:test'
import { encodeWav } from './wav.ts'

test('a WAV header for 16 kHz mono 16-bit', () => {
  const wav = encodeWav(new Float32Array([0, 1, -1]), 16000)
  const v = new DataView(wav.buffer)
  expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe('RIFF')
  expect(v.getUint32(4, true)).toBe(36 + 6)
  expect(v.getUint16(22, true)).toBe(1)        // channels
  expect(v.getUint32(24, true)).toBe(16000)    // sample rate
  expect(v.getUint16(34, true)).toBe(16)       // bits
  expect(v.getUint32(40, true)).toBe(6)        // data bytes
  expect([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)]).toEqual([0, 32767, -32768])
})
