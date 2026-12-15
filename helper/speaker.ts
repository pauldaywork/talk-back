import type { Config } from './config.ts'
import { finishedSentences, splitSentences, stripMarkdown } from './speechText.ts'

// Qwen3-TTS's 24 kHz PCM for one sentence, streamed as it is made.
// A seed makes its sampling repeatable: blocks of one reply share one, so they sound alike.
export async function synthesize(text: string, config: Config, signal: AbortSignal, seed?: number): Promise<Response> {
  const res = await fetch(`${config.ttsUrl}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model, voice: config.voice, instructions: config.instructions,
      language: 'English', input: text, response_format: 'pcm', stream: true, subtalker_top_k: config.subtalkerTopK, seed,
    }),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`Qwen3-TTS answered ${res.status}`)
  return res
}

type Reply = {
  signal: AbortSignal; queue: Promise<void>; sentences: string[]; seed: number; player?: Bun.Subprocess<'pipe', 'ignore', 'ignore'>
}

// Sentences in the first block, which waits for them unless the reply ends
// sooner, and the most in each block after it. One sentence alone comes out
// livelier than the rest; a short first block starts speech quickly.
export const FIRST_BLOCK_SENTENCES = 2
export const BLOCK_SENTENCES = 4

// Streams the TTS's 24 kHz PCM into one pw-play per reply, in order, a block
// of sentences per request, so the voice drifts less than it does between
// sentences sent one by one. A later block doesn't wait to fill: it takes what
// Claude has written, so speech never pauses for text.
export class Speaker {
  private abort = new AbortController()
  private reply: Reply | undefined // the reply Claude is still writing
  private last: Promise<unknown> = Promise.resolve() // the reply before it, played to its end
  private pending = '' // the sentence Claude is still writing

  constructor(private config: Config, private onAudio = () => {}) {}

  // A piece of the reply as Claude writes it: finished sentences are queued at once,
  // except at the start of a reply, until there are enough for the first block.
  add(text: string, onSentence: (s: string) => void): void {
    const [finished, rest] = finishedSentences(this.pending + text)
    if (!this.reply && splitSentences(finished).length < FIRST_BLOCK_SENTENCES) {
      this.pending += text
      return
    }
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
    const r = (this.reply ??= { signal: this.abort.signal, queue: this.last.then(() => {}, () => {}), sentences: [], seed: Math.floor(Math.random() * 2 ** 31) })
    r.sentences.push(...splitSentences(stripMarkdown(text)))
    r.queue = r.queue.then(async () => {
      while (r.sentences.length) {
        if (r.signal.aborted) return
        const block = r.sentences.splice(0, r.player ? BLOCK_SENTENCES : FIRST_BLOCK_SENTENCES).join(' ')
        r.player ??= Bun.spawn(
          ['pw-play', '--raw', '--rate', '24000', '--channels', '1', '--format', 's16', '-'],
          { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore', signal: r.signal },
        )
        onSentence(block)
        const res = await synthesize(block, this.config, r.signal, r.seed)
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
