import type { Config } from './config.ts'
import { encodeWav } from './wav.ts'

export async function transcribe(samples: Float32Array, config: Config): Promise<string> {
  const form = new FormData()
  form.append('file', new Blob([encodeWav(samples, 16000) as BlobPart], { type: 'audio/wav' }), 'speech.wav')
  form.append('response_format', 'json')
  const r = await fetch(`${config.parakeetUrl}/v1/audio/transcriptions`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(60_000),
  })
  if (!r.ok) throw new Error(`Parakeet answered ${r.status}: ${(await r.text()).slice(0, 200)}`)
  return String((await r.json()).text ?? '').trim()
}
