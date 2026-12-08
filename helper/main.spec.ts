import { expect, test } from 'bun:test'
import { parseHelperLine } from '../hooks/lib/protocol.ts'

// Starts the real helper: needs both servers, the mic and speakers.
test.if(process.env.TALKBACK_LIVE === '1')('ready, say, speak, spoke, exit', async () => {
  const p = Bun.spawn(['bun', `${import.meta.dir}/main.ts`], { stdin: 'pipe', stdout: 'pipe' })
  const seen: string[] = []
  const reader = (async () => {
    let rest = ''
    for await (const chunk of p.stdout) {
      rest += new TextDecoder().decode(chunk)
      const lines = rest.split('\n'); rest = lines.pop()!
      for (const l of lines) {
        const m = parseHelperLine(l)
        if (!m) continue
        seen.push(m.type)
        if (m.type === 'ready') p.stdin.write('{"type":"say","text":"Testing. One"}\n{"type":"speak","text":", two."}\n')
        if (m.type === 'spoke') p.stdin.write('{"type":"exit"}\n')
      }
    }
  })()
  expect(await p.exited).toBe(0)
  await reader
  expect(seen.filter(t => t !== 'status')).toEqual(['ready', 'speaking', 'spoke'])
}, 120_000)
