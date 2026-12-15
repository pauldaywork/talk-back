// Captures the long /talk-back test sample per setting and seed, a file per TTS request.
// Run from a scratch directory: bun "<this folder>/capture.ts". Needs Qwen3-TTS on :8881.
import { mkdirSync } from 'node:fs'
import { SAMPLES } from '../../../../helper/voiceTest.ts'
import { Speaker } from '../../../../helper/speaker.ts'
import { loadConfig } from '../../../../helper/config.ts'
const SETTINGS: Record<string, { voice: string; extra?: Record<string, number> }> = {
  'dylan': { voice: 'dylan' },
  'sohee': { voice: 'sohee' },
  'serena': { voice: 'serena' },
  'dylan-temp0.7': { voice: 'dylan', extra: { temperature: 0.7 } },
  'dylan-subtemp0.7': { voice: 'dylan', extra: { subtalker_temperature: 0.7 } },
}
const SEEDS = [101, 202, 303]
const realFetch = globalThis.fetch
;(Bun as any).spawn = () => ({ stdin: { write: async () => {}, end() {} }, exited: Promise.resolve(0) })
for (const [name, s] of Object.entries(SETTINGS)) for (const seed of SEEDS) {
  const dir = `${name}/${seed}`; mkdirSync(dir, { recursive: true })
  let n = 0; const seen: number[] = []
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const body = { ...JSON.parse(String(init.body)), ...s.extra }; seen.push(body.seed)
    const res = await realFetch(url, { ...init, body: JSON.stringify(body) })
    const pcm = new Uint8Array(await res.arrayBuffer()); const i = n++
    await Bun.write(`${dir}/block-${i}.raw`, pcm); await Bun.write(`${dir}/block-${i}.json`, JSON.stringify({ text: body.input, seed: body.seed, voice: body.voice, extra: s.extra ?? {} }))
    return new Response(pcm)
  }) as never
  Math.random = () => seed / 2 ** 31 // the speaker's per-reply seed becomes exactly this
  const speaker = new Speaker({ ...loadConfig({ TALKBACK_VOICE: s.voice }) })
  speaker.add(SAMPLES.long!, () => {}) // whole text at once: the same blocks every run
  await speaker.end('', () => {})
  console.log(`${name} seed ${seed}: ${n} blocks, seeds sent ${[...new Set(seen)].join(',')}`)
}
