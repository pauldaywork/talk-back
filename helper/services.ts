import { homedir } from 'node:os'
import type { Config } from './config.ts'
import { synthesize } from './speaker.ts'
import { transcribe } from './stt.ts'

export type Service = {
  name: string; healthUrl: string; isHealthy(body: unknown): boolean; runArgs: string[]
  files?: { path: string; url: string }[] // downloaded before the container starts
}
export type Deps = {
  fetch: typeof fetch
  exec(argv: string[]): Promise<{ code: number; stderr: string }>
  sleep(ms: number): Promise<void>
  status(text: string): void
}

const origin = (url: string) => new URL(url).origin

const QWEN_DIR = `${homedir()}/models/qwen3-tts`
const QWEN_HF = 'https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/resolve/main'
const QWEN_MODEL = 'qwen-talker-1.7b-customvoice-Q8_0.gguf'
const QWEN_CODEC = 'qwen-tokenizer-12hz-Q8_0.gguf'

// The cuda13 image needs NVIDIA driver 600 or later (CUDA 13.3); older drivers want the cuda12 tag.
export const qwenService = (c: Config): Service => ({
  name: 'qwen3-tts',
  healthUrl: `${origin(c.ttsUrl)}/health`,
  isHealthy: b => (b as { status?: string })?.status === 'ok',
  files: [QWEN_MODEL, QWEN_CODEC].map(f => ({ path: `${QWEN_DIR}/${f}`, url: `${QWEN_HF}/${f}` })),
  runArgs: [
    '--gpus', 'all', '-p', '127.0.0.1:8881:8080', '-v', `${QWEN_DIR}:/models:ro`,
    '-e', `MODEL_PATH=/models/${QWEN_MODEL}`, '-e', `CODEC_PATH=/models/${QWEN_CODEC}`,
    '-e', 'TTS_LANG=English', '-e', 'MODEL_ALIAS=qwen3-tts',
    'ghcr.io/serveurpersocom/qwentts.cpp:cuda13-2edb35f87b709a070b2d5379f77e5c52a1daa585',
  ],
})

export const parakeetService = (c: Config): Service => ({
  name: 'parakeet',
  healthUrl: `${origin(c.parakeetUrl)}/health`,
  isHealthy: b => (b as { status?: string })?.status === 'ok',
  // 30 s windows cap ONNX Runtime's arena near 3.7 GB; whole long segments grew it past 6 GB.
  runArgs: [
    '--gpus', 'all', '-p', '127.0.0.1:5092:5092', '-e', 'PARAKEET_WORKERS=1',
    '-e', 'PARAKEET_LONG_AUDIO=true', '-e', 'PARAKEET_CHUNK_SECONDS=30', '-e', 'PARAKEET_CHUNK_OVERLAP_SECONDS=5',
    'ghcr.io/achetronic/parakeet:0.12.0-cuda',
  ],
})

async function healthy(s: Service, d: Deps): Promise<boolean> {
  try {
    const r = await d.fetch(s.healthUrl, { signal: AbortSignal.timeout(3000) })
    return r.ok && s.isHealthy(await r.json())
  } catch {
    return false
  }
}

// The 300 s default covers the first `docker run`, which downloads the image.
export async function ensureService(s: Service, d: Deps, timeoutMs = 300_000): Promise<void> {
  if (await healthy(s, d)) return
  for (const f of s.files ?? []) {
    if ((await d.exec(['test', '-s', f.path])).code === 0) continue
    d.status(`Downloading ${f.path.split('/').pop()}…`)
    // To a .part first, so a cut-off download is never taken for the model.
    const got = await d.exec(['curl', '-fsSL', '--create-dirs', '-o', `${f.path}.part`, f.url])
    if (got.code !== 0 || (await d.exec(['mv', `${f.path}.part`, f.path])).code !== 0) {
      throw new Error(`Downloading ${f.url} failed: ${got.stderr.slice(-300)}`)
    }
  }
  d.status(`Starting ${s.name}…`)
  const exists = (await d.exec(['docker', 'container', 'inspect', s.name])).code === 0
  const argv = exists
    ? ['docker', 'start', s.name]
    : ['docker', 'run', '-d', '--name', s.name, '--restart', 'unless-stopped', ...s.runArgs]
  const ran = await d.exec(argv)
  if (ran.code !== 0) throw new Error(`${argv.slice(0, 2).join(' ')} ${s.name} failed: ${ran.stderr.slice(-300)}`)
  for (let waited = 0; waited < timeoutMs; waited += 1000) {
    if (await healthy(s, d)) return
    await d.sleep(1000)
  }
  throw new Error(`${s.name} didn't become healthy within ${timeoutMs / 1000} s`)
}

// The first request to each model is slow: pay it at start-up, not on the
// first turn. Half a second of silence, and a word never played.
export async function warmUp(c: Config): Promise<void> {
  await Promise.allSettled([
    transcribe(new Float32Array(8000), c),
    synthesize('Hi.', c, AbortSignal.timeout(30_000)).then(r => r.arrayBuffer()),
  ])
}
