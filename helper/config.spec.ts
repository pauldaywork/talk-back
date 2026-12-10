import { expect, test } from 'bun:test'
import { loadConfig } from './config.ts'

test('Qwen3-TTS as dylan by default', () => {
  expect(loadConfig({})).toEqual({
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: 'dylan',
    instructions: 'Speak in a warm, kind, and friendly tone with very calm energy, using minimal pitch variation and a flat, even delivery.', parakeetUrl: 'http://127.0.0.1:5092',
  })
})

test('the voice comes from TALKBACK_VOICE', () => {
  expect(loadConfig({ TALKBACK_VOICE: 'sohee' }).voice).toBe('sohee')
})

test('the tone instruction comes from TALKBACK_INSTRUCTIONS', () => {
  const instructions = 'Speak softly and slowly, in a hushed, soothing tone.'
  expect(loadConfig({ TALKBACK_INSTRUCTIONS: instructions }).instructions).toBe(instructions)
})
