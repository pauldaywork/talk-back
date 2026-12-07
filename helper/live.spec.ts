import { expect, test } from 'bun:test'
import { loadConfig } from './config.ts'
import { Silero } from './silero.ts'
import { Speaker } from './speaker.ts'
import { transcribe } from './stt.ts'

const live = process.env.TALKBACK_LIVE === '1'

// Kokoro says a sentence; it's resampled to 16 kHz and read back by Parakeet.
test.if(live)('Kokoro speech round-trips through Silero and Parakeet', async () => {
  const config = await loadConfig()
  const r = await fetch(`${config.kokoroUrl}/audio/speech`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.model, voice: config.voice, input: 'What do you think about that?', response_format: 'pcm', stream: false }),
  })
  const pcm24 = new Int16Array(await r.arrayBuffer())
  const pcm16 = new Float32Array(Math.floor(pcm24.length * 2 / 3))
  for (let i = 0; i < pcm16.length; i++) pcm16[i] = pcm24[Math.floor(i * 1.5)] / 32768
  const vad = await Silero.create()
  let peak = 0
  for (let i = 0; i + 512 <= pcm16.length; i += 512) peak = Math.max(peak, await vad.probability(pcm16.subarray(i, i + 512)))
  expect(peak).toBeGreaterThan(0.5)
  expect((await transcribe(pcm16, config)).toLowerCase()).toContain('what do you think')
}, 120_000)

test.if(live)('the speaker plays and can be stopped', async () => {
  const speaker = new Speaker(await loadConfig())
  setTimeout(() => speaker.stop(), 1500)
  expect(await speaker.speak('This is a long sentence that should be cut off before it ends. And another one.', () => {})).toBe('stopped')
}, 30_000)
