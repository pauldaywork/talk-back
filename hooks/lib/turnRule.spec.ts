import { expect, test } from 'bun:test'
import { shouldReply } from './turnRule.ts'

test.each([
  ['What do you think?', true],
  ['I had a long day. Do you reckon I overreacted?', true],
  ['Tell me what you think.', true],
  ['Any thoughts on that', true],
  ['Help me figure out what to do next.', true],
  ['Can you give me some advice', true],
  ['I had a rough day.', false],
  ['And I thought, why do I even bother? Anyway, I went home.', false],
  ['', false],
  ['   ', false],
])('%p → %p', (heard, expected) => {
  expect(shouldReply(heard)).toBe(expected)
})
