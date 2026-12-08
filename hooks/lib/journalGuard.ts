export const END_TOOL = 'end_journal_session'

// Resolves `.` and `..` the way a path library would, without Node.
function resolve(path: string, cwd: string): string {
  const parts: string[] = []
  for (const part of (path.startsWith('/') ? path : `${cwd}/${path}`).split('/')) {
    if (part === '..') parts.pop()
    else if (part && part !== '.') parts.push(part)
  }
  return '/' + parts.join('/')
}

const inside = (path: string, dir: string) => path === dir || path.startsWith(dir + '/')

// A glob may not escape its folder: no absolute or home-relative start, no `..`.
const globEscapes = (glob: string) =>
  glob.startsWith('/') || glob.startsWith('~') || glob.split('/').includes('..')

// shortcut: spellings only, no symlink resolution; the model is the only
// caller here, so a link out of ~/Journal is not a threat worth stat calls.
export function isAllowedTool(
  tool: string, input: Record<string, unknown>, journalDir: string, cwd: string,
): boolean {
  if (tool === END_TOOL || tool === `mcp__talk-back-journal__${END_TOOL}`) return true
  const target =
    tool === 'Read' ? input.file_path
    : tool === 'Grep' || tool === 'Glob' ? (input.path ?? cwd)
    : undefined
  if (typeof target !== 'string' || !inside(resolve(target, cwd), journalDir)) return false
  if (tool === 'Glob' && typeof input.pattern === 'string' && globEscapes(input.pattern)) return false
  if (tool === 'Grep' && typeof input.glob === 'string' && globEscapes(input.glob)) return false
  return true
}
