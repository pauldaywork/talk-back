import { TONES, VOICES } from '../shared/voices.ts'

export type Config = {
  ttsUrl: string; model: string; voice: string; instructions: string; subtalkerTopK: number; parakeetUrl: string
  paragraphPauseMs?: number // /talk-back pause's pick; unset uses PARAGRAPH_PAUSE_MS
  beeps?: boolean // debug: a high beep before each TTS block, a low one after
  record?: boolean // /talk-back record on: save the session's mic and messages
}

// The voice is /talk-back voice's pick, passed in TALKBACK_VOICE; the first voice otherwise.
// The instruction is /talk-back tone's pick, passed in TALKBACK_INSTRUCTIONS; warm otherwise.
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  return {
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: env.TALKBACK_VOICE || VOICES[0],
    instructions: env.TALKBACK_INSTRUCTIONS || TONES.warm,
    subtalkerTopK: 20, // the voice-tester's starred pick: steadier delivery than the server default
    parakeetUrl: 'http://127.0.0.1:5092',
    paragraphPauseMs: env.TALKBACK_PAUSE_S ? Math.round(Number(env.TALKBACK_PAUSE_S) * 1000) : undefined,
    beeps: env.TALKBACK_DEBUG === 'true', // /talk-back debug true
    record: env.TALKBACK_RECORD === 'true',
  }
}
