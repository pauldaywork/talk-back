import type { Config } from './config.ts'
import { finishedSentences, splitSentences, stripMarkdown } from './speechText.ts'

// Qwen3-TTS's 24 kHz PCM for one sentence, streamed as it is made.
export async function synthesize(text: string, config: Config, signal: AbortSignal): Promise<Response> {
  const res = await fetch(`${config.ttsUrl}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model, voice: config.voice, instructions: config.instructions,
      language: 'English', input: text, response_format: 'pcm', stream: true, subtalker_top_k: config.subtalkerTopK,
    }),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`Qwen3-TTS answered ${res.status}`)
  return res
}

type Reply = { signal: AbortSignal; queue: Promise<void>; player?: Bun.Subprocess<'pipe', 'ignore', 'ignore'> }

// Streams the TTS's 24 kHz PCM into one pw-play per reply, a sentence at a
// time, in order, so speech starts once the first sentence is written.
export class Speaker {
  private abort = new AbortController()
  private reply: Reply | undefined // the reply Claude is still writing
  private last: Promise<unknown> = Promise.resolve() // the reply before it, played to its end
  private pending = '' // the sentence Claude is still writing

  constructor(private config: Config, private onAudio = () => {}) {}

  // A piece of the reply as Claude writes it: each finished sentence is queued at once.
  add(text: string, onSentence: (s: string) => void): void {
    const [finished, rest] = finishedSentences(this.pending + text)
    this.pending = rest
    if (finished) this.queue(finished, onSentence)
  }

  // The rest of the reply: resolves once all of it has played, or was stopped.
  end(text: string, onSentence: (s: string) => void): Promise<'done' | 'stopped'> {
    this.queue(this.pending + text, onSentence)
    this.pending = ''
    const ended = this.finish(this.reply!)
    this.reply = undefined
    this.last = ended
    return ended
  }

  // Stops what plays, drops what is queued and what still arrives before end().
  stop(): void {
    this.abort.abort()
    this.abort = new AbortController()
    this.pending = ''
  }

  private queue(text: string, onSentence: (s: string) => void): void {
    const r = (this.reply ??= { signal: this.abort.signal, queue: this.last.then(() => {}, () => {}) })
    r.queue = r.queue.then(async () => {
      for (const sentence of splitSentences(stripMarkdown(text))) {
        if (r.signal.aborted) return
        r.player ??= Bun.spawn(
          ['pw-play', '--raw', '--rate', '24000', '--channels', '1', '--format', 's16', '-'],
          { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore', signal: r.signal },
        )
        onSentence(sentence)
        const res = await synthesize(sentence, this.config, r.signal)
        for await (const chunk of res.body!) { this.onAudio(); await r.player.stdin.write(chunk) }
      }
    })
    r.queue.catch(() => {}) // a failure waits for finish() to report it, not crash the helper
  }

  private async finish(r: Reply): Promise<'done' | 'stopped'> {
    try {
      await r.queue
      if (r.player && !r.signal.aborted) {
        r.player.stdin.end()
        await r.player.exited
      }
      return r.signal.aborted ? 'stopped' : 'done'
    } catch (error) {
      if (r.signal.aborted) return 'stopped'
      r.player?.kill()
      throw error
    }
  }
}
