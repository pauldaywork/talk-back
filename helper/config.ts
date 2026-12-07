import { homedir } from 'node:os'

export type Config = {
  kokoroUrl: string; model: string; voice: string; speed: number; parakeetUrl: string
}

const DEFAULTS: Config = {
  kokoroUrl: 'http://127.0.0.1:8880/v1', model: 'kokoro', voice: 'af_bella',
  speed: 1, parakeetUrl: 'http://127.0.0.1:5092',
}

// The same voice settings herdr-speak and privateer-speak read.
export async function loadConfig(speakJsonPath = `${homedir()}/.pi/speak.json`): Promise<Config> {
  try {
    const p = (await Bun.file(speakJsonPath).json())?.providers?.['openai-compatible'] ?? {}
    return {
      ...DEFAULTS,
      ...(typeof p.baseUrl === 'string' && { kokoroUrl: p.baseUrl }),
      ...(typeof p.model === 'string' && { model: p.model }),
      ...(typeof p.voice === 'string' && { voice: p.voice }),
      ...(typeof p.rate === 'number' && { speed: p.rate }),
    }
  } catch {
    return DEFAULTS
  }
}
