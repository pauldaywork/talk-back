import { expect, test } from 'bun:test'
import { asksQuestion, endsRamble, shouldReply, startsRamble } from './turnRule.ts'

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

test.each([
  ['Yes.', true],
  ['No thanks.', true],
  ['Yes, go ahead.', true],
  ['Today was a long day.', false], // a longer answer still waits for the user's question
  ['Well, I suppose so, yes.', false],
  ['Today was long. What do you think?', true], // the usual rule still applies
])('answering Claude: %p → %p', (heard, expected) => {
  expect(shouldReply(heard, true)).toBe(expected)
})

test.each([
  ['Shall I save this?', true],
  ['That sounds hard. How did it feel?', true],
  ['Ask yourself "why?"', true],
  ['Hello. What is on your mind?  ', true],
  ['That makes sense.', false],
  ['Is it? I think so.', false],
])('asksQuestion(%p) → %p', (text, expected) => {
  expect(asksQuestion(text)).toBe(expected)
})

test.each([
  ["I'm going to ramble for a bit.", true],
  ['Im gonna ramble.', true],
  ['So I am about to ramble here', true],
  ['I’m going to ramble.', true],
  ['He rambles a lot.', false],
])('startsRamble(%p) → %p', (text, expected) => {
  expect(startsRamble(text)).toBe(expected)
})

test.each([
  ["I'm done.", true],
  ['Okay, I am finished rambling!', true],
  ["Im done ", true],
  ['I’m done.', true],
  ["I'm done with work.", false],
])('endsRamble(%p) → %p', (text, expected) => {
  expect(endsRamble(text)).toBe(expected)
})
