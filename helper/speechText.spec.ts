import { expect, test } from 'bun:test'
import { finishedSentences, isStopCommand, splitSentences, stripMarkdown } from './speechText.ts'

test('markdown is removed and code skipped', () => {
  expect(stripMarkdown('## Hi\n- **one** [two](http://x)\n```js\nx()\n```\nDone.'))
    .toBe('Hi\none two\nDone.')
})

test('sentences split on end punctuation', () => {
  expect(splitSentences('Hi there. How are you? Good!  ')).toEqual(['Hi there.', 'How are you?', 'Good!'])
  expect(splitSentences('No end')).toEqual(['No end'])
})

test('finished sentences split off from the one still being written', () => {
  expect(finishedSentences('Hi there. How are')).toEqual(['Hi there.', ' How are'])
  expect(finishedSentences('Hi there.')).toEqual(['', 'Hi there.']) // the next piece may be "5"
  expect(finishedSentences('No end')).toEqual(['', 'No end'])
  expect(finishedSentences('See:\n```\nx. y\n')).toEqual(['', 'See:\n```\nx. y\n']) // not inside code
  expect(finishedSentences('```\nx. y\n``` Done. Next')).toEqual(['```\nx. y\n``` Done.', ' Next'])
})

test('"stop" counts only when Claude is not saying it', () => {
  expect(isStopCommand('Stop.', 'I think you should rest.')).toBe(true)
  expect(isStopCommand('okay stop please', 'Rest well.')).toBe(true)
  expect(isStopCommand('stop', "Don't stop now.")).toBe(false)
  expect(isStopCommand('unstoppable', 'Hi.')).toBe(false)
})
