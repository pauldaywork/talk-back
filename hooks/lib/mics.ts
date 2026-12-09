export type Mic = { name: string; label: string }

type PwObject = {
  type?: string
  info?: { props?: Record<string, unknown> }
  props?: Record<string, unknown>
  metadata?: { key?: string; value?: { name?: string } }[]
}

// The microphones in `pw-dump`'s JSON, and the system default's node name.
export function parseMics(pwDump: string): { mics: Mic[]; systemDefault?: string } {
  const objects = JSON.parse(pwDump) as PwObject[]
  const mics = objects.flatMap(o => {
    const p = o.info?.props ?? {}
    const name = p['node.name']
    if (p['media.class'] !== 'Audio/Source' || typeof name !== 'string' || name === 'dummy_source') return []
    const label = [p['node.nick'], p['node.description'], name].find(v => typeof v === 'string') as string
    return [{ name, label }]
  })
  const systemDefault = objects
    .filter(o => o.props?.['metadata.name'] === 'default')
    .flatMap(o => o.metadata ?? [])
    .find(m => m.key === 'default.audio.source')?.value?.name
  return { mics, systemDefault }
}

// What `/talk-back mic` shows: each mic numbered, ✓ on the one talk-back uses.
export function micList(mics: Mic[], chosen: string | undefined, systemDefault: string | undefined): string {
  const inUse = chosen && mics.some(m => m.name === chosen) ? chosen : undefined
  const lines = mics.map((m, i) =>
    `${i + 1}. ${m.label}${m.name === systemDefault ? ' (system default)' : ''}${m.name === inUse ? ' ✓' : ''}`)
  lines.push(`0. Follow the system default${inUse ? '' : ' ✓'}`)
  if (chosen && !inUse) lines.push('The mic you chose is not plugged in, so the system default is used.')
  return [...lines, 'Pick one with /talk-back mic <number>.'].join('\n')
}
