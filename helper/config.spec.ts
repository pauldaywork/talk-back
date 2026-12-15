import { expect, test } from 'bun:test'
import { loadConfig } from './config.ts'

test('Qwen3-TTS as dylan by default', () => {
  expect(loadConfig({})).toEqual({
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: 'dylan',
    instructions: "Very calm, soft and low-pitched but don't speak slowly. Keep the pitch level throughout, and do not rise at the end of questions.",
    subtalkerTopK: 20, parakeetUrl: 'http://127.0.0.1:5092', beeps: false, record: false,
  })
})

test('the paragraph pause comes from TALKBACK_PAUSE_S, in seconds', () => {
  expect(loadConfig({ TALKBACK_PAUSE_S: '0.75' }).paragraphPauseMs).toBe(750)
})

test('debug beeps come from TALKBACK_DEBUG', () => {
  expect(loadConfig({ TALKBACK_DEBUG: 'true' }).beeps).toBe(true)
})

test('the voice comes from TALKBACK_VOICE', () => {
  expect(loadConfig({ TALKBACK_VOICE: 'sohee' }).voice).toBe('sohee')
})

test('the tone instruction comes from TALKBACK_INSTRUCTIONS', () => {
  const instructions = 'Speak softly and slowly, in a hushed, soothing tone.'
  expect(loadConfig({ TALKBACK_INSTRUCTIONS: instructions }).instructions).toBe(instructions)
})

test('recording comes from TALKBACK_RECORD', () => {
  expect(loadConfig({ TALKBACK_RECORD: 'true' }).record).toBe(true)
})
