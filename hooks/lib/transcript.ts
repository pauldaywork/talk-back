export type Turn = { who: 'you' | 'claude'; text: string }
export type Header = { title: string; summary: string; tags: string[] }

const pad = (n: number) => String(n).padStart(2, '0')
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function entryFileName(startedAt: Date, title?: string): string {
  const stamp = `${day(startedAt)} ${pad(startedAt.getHours())}${pad(startedAt.getMinutes())}`
  const clean = title?.replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim()
  return clean ? `${stamp} ${clean}.md` : `${stamp}.md`
}

export function renderEntry(startedAt: Date, turns: readonly Turn[], header?: Header): string {
  const date = `${day(startedAt)}T${pad(startedAt.getHours())}:${pad(startedAt.getMinutes())}`
  const front = header
    ? `---\ndate: ${date}\ntags: [${header.tags.join(', ')}]\n---\n# ${header.title}\n\n${header.summary}\n\n---\n\n`
    : `---\ndate: ${date}\n---\n\n`
  const body = turns
    .map(t => `**${t.who === 'you' ? 'You' : 'Claude'}:** ${t.text.trim()}`)
    .join('\n\n')
  return front + body + '\n'
}
