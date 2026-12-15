import { SighGate } from './sighGate.ts'
import type { Config } from './config.ts'
import { finishedSentences, splitSentences, toSentences, type Sentence } from './speechText.ts'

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
  signal: AbortSignal; queue: Promise<void>; sentences: Sentence[]; pauseMs: number; seed: number
  player?: Bun.Subprocess<'pipe', 'ignore', 'ignore'>
}

// Sentences in the first block, which waits for them unless the reply ends
// sooner: a short first block starts speech quickly, and one sentence alone
// comes out livelier than the rest.
export const FIRST_BLOCK_SENTENCES = 2
// A later block takes whole paragraphs until it has at least this many
// sentences (most past replies' paragraphs have one to three), up to MAX_BLOCK_CHARS.
export const BLOCK_SENTENCES = 4
export const MAX_BLOCK_CHARS = 1000
// Silence written between blocks. Qwen3-TTS adds about 0.2 s of its own at a
// clip's edges, so these make about 1.2 s after a paragraph, 0.5 s mid-paragraph.
export const PARAGRAPH_PAUSE_MS = 1000
export const SENTENCE_PAUSE_MS = 300

// 80 ms of a quiet sine as 24 kHz s16 PCM: marks where a TTS block starts and ends.
function beep(hz: number): Uint8Array {
  const pcm = new Int16Array(24000 * 0.08)
  for (let i = 0; i < pcm.length; i++) pcm[i] = Math.round(6000 * Math.sin(2 * Math.PI * hz * i / 24000))
  return new Uint8Array(pcm.buffer)
}
const START_BEEP = beep(880)
const END_BEEP = beep(440)

// The sentences at the front that make the next block.
export function takeBlock(sentences: Sentence[], isFirst: boolean): Sentence[] {
  if (isFirst) return sentences.splice(0, FIRST_BLOCK_SENTENCES)
  let n = 0
  let chars = 0
  while (n < sentences.length) {
    chars += sentences[n]!.text.length + 1
    if (n > 0 && chars > MAX_BLOCK_CHARS) break
    if (sentences[n++]!.endsParagraph && n >= BLOCK_SENTENCES) break
  }
  return sentences.splice(0, n)
}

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
    this.queue(this.pending + text, onSentence, true)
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

  private queue(text: string, onSentence: (s: string) => void, endsReply = false): void {
    const r = (this.reply ??= { signal: this.abort.signal, queue: this.last.then(() => {}, () => {}), sentences: [], pauseMs: 0, seed: Math.floor(Math.random() * 2 ** 31) })
    r.sentences.push(...toSentences(text, endsReply))
    r.queue = r.queue.then(async () => {
      while (r.sentences.length) {
        if (r.signal.aborted) return
        const sentences = takeBlock(r.sentences, !r.player)
        r.player ??= Bun.spawn(
          ['pw-play', '--raw', '--rate', '24000', '--channels', '1', '--format', 's16', '-'],
          { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore', signal: r.signal },
        )
        if (r.pauseMs) await r.player.stdin.write(new Uint8Array(r.pauseMs * 48)) // 24 kHz, 2 bytes a sample
        r.pauseMs = sentences.at(-1)!.endsParagraph ? this.config.paragraphPauseMs ?? PARAGRAPH_PAUSE_MS : SENTENCE_PAUSE_MS
        const block = sentences.map(s => s.text).join(' ')
        onSentence(block)
        const res = await synthesize(block, this.config, r.signal, r.seed)
        const sighs = new SighGate()
        if (this.config.beeps) await r.player.stdin.write(START_BEEP)
        for await (const chunk of res.body!) {
          this.onAudio()
          for (const audio of sighs.push(chunk)) await r.player.stdin.write(audio)
        }
        for (const audio of sighs.end()) if (audio.length) await r.player.stdin.write(audio)
        if (this.config.beeps) await r.player.stdin.write(END_BEEP)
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
