import { expect, test } from 'bun:test'
import { Pauses } from './pauses.ts'

// s: a speech frame, .: a silent one; a frame is 32 ms, so a 300 ms pause needs 10 frames.
const run = (p: Pauses, frames: string) => [...frames].map(c => p.frame(c === 's')).filter(Boolean)

test('a silence after speech is a pause once speech resumes; breaths and leading silence are not', () => {
  const p = new Pauses()
  // frames 0–2 silent (before speech), 3–4 speech, 5–9 a breath, 10 speech, 11–20 a pause, 21 speech
  expect(run(p, '...ss.....s..........s')).toEqual([{ startMs: 11 * 32, ms: 320, end: 'resumed' }])
})

test('the silence a turn is sent in ends as sent, and the next turn starts afresh', () => {
  const p = new Pauses()
  run(p, 'ss' + '.'.repeat(20))
  expect(p.sent()).toEqual({ startMs: 64, ms: 640, end: 'sent' })
  expect(p.sent()).toBeNull() // nothing said since
  p.listen()
  expect(run(p, 's' + '.'.repeat(12) + 's')).toEqual([{ startMs: 32, ms: 384, end: 'resumed' }])
})
