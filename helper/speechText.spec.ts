import { expect, test } from 'bun:test'
import { finishedSentences, isStopCommand, splitSentences, stripMarkdown, toSentences } from './speechText.ts'

test('markdown is removed and code skipped', () => {
  expect(stripMarkdown('Hi\n**one** [two](http://x)\n```js\nx()\n```\nDone.'))
    .toBe('Hi\none two\n\nDone.') // the skipped code leaves a paragraph break
  expect(stripMarkdown('One.\n\n- two')).toBe('One.\n\n- two') // lists are the prompt's job: the break stays
  expect(stripMarkdown('One.\n\n\n\nTwo.\n\n')).toBe('One.\n\nTwo.\n\n')
})

test('sentences split on end punctuation', () => {
  expect(splitSentences('Hi there. How are you? Good!  ')).toEqual(['Hi there.', 'How are you?', 'Good!'])
  expect(splitSentences('No end')).toEqual(['No end'])
  expect(splitSentences('Say "it\'s fine." Then wait (a bit.) Ok.')).toEqual(['Say "it\'s fine."', 'Then wait (a bit.)', 'Ok.'])
})

test('finished sentences split off from the one still being written', () => {
  expect(finishedSentences('Hi there. How are')).toEqual(['Hi there. ', 'How are'])
  expect(finishedSentences('Hi there.')).toEqual(['', 'Hi there.']) // the next piece may be "5"
  expect(finishedSentences('Hi there.\n\n')).toEqual(['', 'Hi there.\n\n']) // a paragraph, or a list?
  expect(finishedSentences('He said "go." Then')).toEqual(['He said "go." ', 'Then'])
  expect(finishedSentences('No end')).toEqual(['', 'No end'])
  expect(finishedSentences('See:\n```\nx. y\n')).toEqual(['', 'See:\n```\nx. y\n']) // not inside code
  expect(finishedSentences('```\nx. y\n``` Done. Next')).toEqual(['```\nx. y\n``` Done. ', 'Next'])
})

test('sentences are marked where a paragraph or the reply ends', () => {
  expect(toSentences('One. Two.\n\nThree. ', false)).toEqual([
    { text: 'One.', endsParagraph: false }, { text: 'Two.', endsParagraph: true }, { text: 'Three.', endsParagraph: false },
  ])
  expect(toSentences('Four.', true)).toEqual([{ text: 'Four.', endsParagraph: true }])
})

test('"stop" counts only when Claude is not saying it', () => {
  expect(isStopCommand('Stop.', 'I think you should rest.')).toBe(true)
  expect(isStopCommand('okay stop please', 'Rest well.')).toBe(true)
  expect(isStopCommand('stop', "Don't stop now.")).toBe(false)
  expect(isStopCommand('unstoppable', 'Hi.')).toBe(false)
})
