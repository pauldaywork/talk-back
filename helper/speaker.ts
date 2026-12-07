import type { Config } from './config.ts'
import { splitSentences, stripMarkdown } from './speechText.ts'

// Streams Kokoro's 24 kHz PCM into one pw-play, a sentence at a time, so
// speech starts once the first sentence is ready.
export class Speaker {
  private abort: AbortController | undefined
  private player: ReturnType<typeof Bun.spawn> | undefined

  constructor(private config: Config) {}

  async speak(text: string, onSentence: (s: string) => void): Promise<'done' | 'stopped'> {
    const abort = (this.abort = new AbortController())
    const player = (this.player = Bun.spawn(
      ['pw-play', '--raw', '--rate', '24000', '--channels', '1', '--format', 's16', '-'],
      { stdin: 'pipe', stdout: 'ignore', stderr: 'ignore' },
    ))
    try {
      for (const sentence of splitSentences(stripMarkdown(text))) {
        onSentence(sentence)
        const r = await fetch(`${this.config.kokoroUrl}/audio/speech`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: this.config.model, voice: this.config.voice, speed: this.config.speed,
            input: sentence, response_format: 'pcm', stream: true,
          }),
          signal: abort.signal,
        })
        if (!r.ok || !r.body) throw new Error(`Kokoro answered ${r.status}`)
        for await (const chunk of r.body) await player.stdin!.write(chunk)
      }
      player.stdin!.end()
      await player.exited
      return abort.signal.aborted ? 'stopped' : 'done'
    } catch (error) {
      if (abort.signal.aborted) return 'stopped'
      player.kill()
      throw error
    }
  }

  stop(): void {
    this.abort?.abort()
    this.player?.kill()
  }
}
