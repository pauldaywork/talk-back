// Messages between the mod and the helper, one JSON object per line.
export type HelperToMod =
  | { type: 'ready' }
  | { type: 'status'; text: string }
  | { type: 'segment'; text: string }
  | { type: 'speaking' }
  | { type: 'spoke' }
  | { type: 'interrupted' }
  | { type: 'quiet' } // a long silence after speech: reply to what was said
  | { type: 'error'; message: string }

export type ModToHelper =
  | { type: 'listen' }
  | { type: 'pause' }
  | { type: 'say'; text: string } // a piece of the reply as Claude writes it
  | { type: 'speak'; text: string } // the rest of the reply: spoke or interrupted follows
  | { type: 'stop' }
  | { type: 'exit' }

export const encodeLine = (msg: HelperToMod | ModToHelper): string =>
  JSON.stringify(msg) + '\n'

// Each message type, and the string fields it must carry.
const HELPER_FIELDS: Record<HelperToMod['type'], string[]> = {
  ready: [], status: ['text'], segment: ['text'], speaking: [], spoke: [], interrupted: [], quiet: [],
  error: ['message'],
}
const MOD_FIELDS: Record<ModToHelper['type'], string[]> = {
  listen: [], pause: [], say: ['text'], speak: ['text'], stop: [], exit: [],
}

// A known type with its fields, and nothing else; null for anything else.
function parseWith(fields: Record<string, string[]>, line: string): Record<string, string> | null {
  let v
  try { v = JSON.parse(line) } catch { return null }
  const want = typeof v?.type === 'string' && Object.hasOwn(fields, v.type) ? fields[v.type] : undefined
  if (!want?.every(f => typeof v[f] === 'string')) return null
  return Object.fromEntries(['type', ...want].map(f => [f, v[f]]))
}

export const parseHelperLine = (line: string) => parseWith(HELPER_FIELDS, line) as HelperToMod | null
export const parseModLine = (line: string) => parseWith(MOD_FIELDS, line) as ModToHelper | null
