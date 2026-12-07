import { expect, test } from 'bun:test'
import { loadConfig } from './config.ts'

test('defaults when ~/.pi/speak.json is missing', async () => {
  expect(await loadConfig('/nonexistent/speak.json')).toEqual({
    kokoroUrl: 'http://127.0.0.1:8880/v1', model: 'kokoro', voice: 'af_bella',
    speed: 1, parakeetUrl: 'http://127.0.0.1:5092',
  })
})

test('voice settings come from speak.json', async () => {
  const path = `${import.meta.dir}/.tmp-speak.json`
  await Bun.write(path, JSON.stringify({
    providers: { 'openai-compatible': { voice: 'af_heart', rate: 1.2, baseUrl: 'http://x/v1' } },
  }))
  try {
    const c = await loadConfig(path)
    expect([c.voice, c.speed, c.kokoroUrl]).toEqual(['af_heart', 1.2, 'http://x/v1'])
  } finally {
    await Bun.file(path).delete()
  }
})
