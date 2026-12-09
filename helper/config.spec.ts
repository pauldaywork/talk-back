import { expect, test } from 'bun:test'
import { loadConfig } from './config.ts'

test('Qwen3-TTS as ryan by default', () => {
  expect(loadConfig({})).toEqual({
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: 'ryan',
    instructions: 'Speak in a warm, gentle, unhurried tone.', parakeetUrl: 'http://127.0.0.1:5092',
  })
})

test('the voice comes from TALKBACK_VOICE', () => {
  expect(loadConfig({ TALKBACK_VOICE: 'sohee' }).voice).toBe('sohee')
})
