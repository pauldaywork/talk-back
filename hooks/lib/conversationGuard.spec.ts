import { expect, test } from 'bun:test'
import { isAllowedTool } from './conversationGuard.ts'

const J = '/p/.conversations'
const C = '/p'

test.each([
  ['Read', { file_path: '/p/.conversations/2026-12-01 0900.md' }, true],
  ['Read', { file_path: '.conversations/a.md' }, true],
  ['Read', { file_path: 'src/x.ts' }, false],
  ['Read', { file_path: '/home/paul/.ssh/id_ed25519' }, false],
  ['Read', { file_path: '/p/.conversations/../.bashrc' }, false],
  ['Read', { file_path: '/p/.conversationsX/a.md' }, false],
  ['Grep', { pattern: 'move' }, false],
  ['Grep', { pattern: 'x', path: '.conversations' }, true],
  ['Glob', { pattern: '.conversations/*.md' }, false],
  ['Glob', { pattern: '*.md', path: '/p/.conversations' }, true],
  ['Glob', { pattern: '*.md', path: '/etc' }, false],
  ['Bash', { command: 'ls' }, false],
  ['Write', { file_path: '/p/.conversations/x.md' }, false],
  ['mcp__talk-back__end_conversation_session', {}, true],
  ['end_conversation_session', {}, true],
])('%s %o → %p', (tool, input, expected) => {
  expect(isAllowedTool(tool, input, J, C)).toBe(expected)
})

test.each([
  ['Glob', { pattern: '../.ssh/*', path: '/p/.conversations' }, false],
  ['Glob', { pattern: '/etc/*', path: '/p/.conversations' }, false],
  ['Glob', { pattern: '~/x', path: '/p/.conversations' }, false],
  ['Glob', { pattern: '**/*.md', path: '/p/.conversations' }, true],
  ['Grep', { pattern: 'move', path: '.conversations', glob: '../*' }, false],
  ['Grep', { pattern: 'move', path: '.conversations', glob: '*.md' }, true],
  ['mcp__other__end_conversation_session', {}, false],
])('guards patterns and tool names: %s %o → %p', (tool, input, expected) => {
  expect(isAllowedTool(tool, input, J, C)).toBe(expected)
})
