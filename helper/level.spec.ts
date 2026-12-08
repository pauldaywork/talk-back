import { expect, test } from 'bun:test'
import { levels, verdict } from './level.ts'

const pcm = (...v: number[]) => new Uint8Array(new Int16Array(v).buffer)

test('levels of silence, half scale and full scale', () => {
  expect(levels(pcm(0, 0))).toEqual({ peakDb: -99, rmsDb: -99 })
  expect(levels(pcm(16384, -16384))).toEqual({ peakDb: -6, rmsDb: -6 })
  expect(levels(pcm(-32768, 0)).peakDb).toBe(0)
})

test('verdicts at the thresholds', () => {
  expect(verdict(-99)).toBe('silent')
  expect(verdict(-35)).toBe('quiet')
  expect(verdict(-8)).toBe('fine')
})
