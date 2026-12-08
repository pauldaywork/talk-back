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

const parse = (line: string): Record<string, unknown> | null => {
  try {
    const value = JSON.parse(line)
    return value && typeof value === 'object' ? value : null
  } catch {
    return null
  }
}

const hasText = (v: Record<string, unknown>) => typeof v.text === 'string'

export function parseHelperLine(line: string): HelperToMod | null {
  const v = parse(line)
  switch (v?.type) {
    case 'ready': case 'speaking': case 'spoke': case 'interrupted': case 'quiet':
      return { type: v.type }
    case 'status': case 'segment':
      return hasText(v) ? { type: v.type, text: v.text as string } : null
    case 'error':
      return typeof v.message === 'string' ? { type: 'error', message: v.message } : null
    default:
      return null
  }
}

export function parseModLine(line: string): ModToHelper | null {
  const v = parse(line)
  switch (v?.type) {
    case 'listen': case 'pause': case 'stop': case 'exit':
      return { type: v.type }
    case 'say': case 'speak':
      return hasText(v) ? { type: v.type, text: v.text as string } : null
    default:
      return null
  }
}
