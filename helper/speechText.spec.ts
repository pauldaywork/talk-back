import { expect, test } from 'bun:test'
import { isStopCommand, splitSentences, stripMarkdown } from './speechText.ts'

test('markdown is removed and code skipped', () => {
  expect(stripMarkdown('## Hi\n- **one** [two](http://x)\n```js\nx()\n```\nDone.'))
    .toBe('Hi\none two\nDone.')
})

test('sentences split on end punctuation', () => {
  expect(splitSentences('Hi there. How are you? Good!  ')).toEqual(['Hi there.', 'How are you?', 'Good!'])
  expect(splitSentences('No end')).toEqual(['No end'])
})

test('"stop" counts only when Claude is not saying it', () => {
  expect(isStopCommand('Stop.', 'I think you should rest.')).toBe(true)
  expect(isStopCommand('okay stop please', 'Rest well.')).toBe(true)
  expect(isStopCommand('stop', "Don't stop now.")).toBe(false)
  expect(isStopCommand('unstoppable', 'Hi.')).toBe(false)
})
