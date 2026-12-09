export type Config = {
  ttsUrl: string; model: string; voice: string; instructions: string; parakeetUrl: string
}

// The voice is /talk-back voice's pick, passed in TALKBACK_VOICE; ryan otherwise.
// The instruction is /talk-back tone's pick, passed in TALKBACK_INSTRUCTIONS; warm otherwise.
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  return {
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: env.TALKBACK_VOICE || 'ryan',
    instructions: env.TALKBACK_INSTRUCTIONS || 'Speak in a warm, gentle, unhurried tone.',
    parakeetUrl: 'http://127.0.0.1:5092',
  }
}
