import { expect, test } from 'bun:test'
import { entryFileName, renderEntry } from './transcript.ts'

const at = new Date(2026, 11, 7, 21, 30) // local time, 7 Dec 2026 21:30

test('file names carry the local date and time, then the title', () => {
  expect(entryFileName(at)).toBe('2026-12-07 2130.md')
  expect(entryFileName(at, 'Feeling stuck: the move?')).toBe(
    '2026-12-07 2130 Feeling stuck the move.md')
})

test('an open entry is the transcript under its date', () => {
  const md = renderEntry(at, [
    { who: 'you', text: 'Hi.' },
    { who: 'claude', text: 'Hello. How was today?' },
  ])
  expect(md).toBe(
    '---\ndate: 2026-12-07T21:30\n---\n\n' +
    '**You:** Hi.\n\n**Claude:** Hello. How was today?\n')
})

test('an ended entry has tags, title and summary above the transcript', () => {
  const md = renderEntry(at, [{ who: 'you', text: 'Hi.' }], {
    title: 'A quiet evening',
    summary: 'Short check-in.',
    tags: ['mood/calm', 'home'],
  })
  expect(md).toBe(
    '---\ndate: 2026-12-07T21:30\ntags: [mood/calm, home]\n---\n' +
    '# A quiet evening\n\nShort check-in.\n\n---\n\n**You:** Hi.\n')
})
