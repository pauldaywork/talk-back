import { expect, test } from 'bun:test'
import { isAllowedTool } from './journalGuard.ts'

const J = '/home/paul/Journal'

test.each([
  ['Read', { file_path: '/home/paul/Journal/2026-12-01 0900.md' }, J, true],
  ['Read', { file_path: '2026-12-01 0900.md' }, J, true],
  ['Read', { file_path: '/home/paul/.ssh/id_ed25519' }, J, false],
  ['Read', { file_path: '/home/paul/Journal/../.bashrc' }, J, false],
  ['Read', { file_path: '/home/paul/JournalX/a.md' }, J, false],
  ['Grep', { pattern: 'move' }, J, true],
  ['Grep', { pattern: 'move' }, '/home/paul', false],
  ['Glob', { pattern: '*.md', path: '/home/paul/Journal' }, J, true],
  ['Glob', { pattern: '*.md', path: '/etc' }, J, false],
  ['Bash', { command: 'ls' }, J, false],
  ['Write', { file_path: '/home/paul/Journal/x.md' }, J, false],
  ['mcp__talk-back-journal__end_journal_session', {}, J, true],
  ['end_journal_session', {}, J, true],
])('%s %o in %s → %p', (tool, input, cwd, expected) => {
  expect(isAllowedTool(tool, input, J, cwd)).toBe(expected)
})

test.each([
  ['Glob', { pattern: '../.ssh/*', path: '/home/paul/Journal' }, J, false],
  ['Glob', { pattern: '/etc/*', path: '/home/paul/Journal' }, J, false],
  ['Glob', { pattern: '~/x', path: '/home/paul/Journal' }, J, false],
  ['Glob', { pattern: '**/*.md', path: '/home/paul/Journal' }, J, true],
  ['Grep', { pattern: 'move', glob: '../*' }, J, false],
  ['Grep', { pattern: 'move', glob: '*.md' }, J, true],
  ['mcp__other__end_journal_session', {}, J, false],
])('guards patterns and tool names: %s %o → %p', (tool, input, cwd, expected) => {
  expect(isAllowedTool(tool, input, J, cwd)).toBe(expected)
})
