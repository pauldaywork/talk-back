import type { JournalStatus } from './status.ts'
import type { HelperToMod, ModToHelper } from './protocol.ts'
import { OPENING_PROMPT } from './prompts.ts'
import { type Header, type Turn, entryFileName, renderEntry } from './transcript.ts'
import { shouldReply } from './turnRule.ts'

export type Effects = {
  send(msg: ModToHelper): void
  submit(text: string): void
  write(path: string, content: string): Promise<void>
  rename(from: string, to: string): Promise<void>
  setStatus(status: JournalStatus): void
  now(): Date
}

export class JournalSession {
  isActive = false
  private startedAt = new Date(0)
  private path = ''
  private header: Header | undefined
  private turns: Turn[] = []
  private heard: string[] = []
  private isEnding = false
  private lastError: string | undefined

  constructor(private fx: Effects, private journalDir: string) {}

  start(): void {
    this.isActive = true
    this.isEnding = false
    this.header = undefined
    this.turns = []
    this.heard = []
    this.lastError = undefined
    this.startedAt = this.fx.now()
    this.path = `${this.journalDir}/${entryFileName(this.startedAt)}`
    this.fx.setStatus({ kind: 'starting' })
  }

  async onHelper(msg: HelperToMod): Promise<void> {
    if (!this.isActive) return
    switch (msg.type) {
      case 'ready':
        this.fx.setStatus({ kind: 'thinking' })
        this.fx.submit(OPENING_PROMPT)
        return
      case 'status':
        return
      case 'segment':
        this.heard.push(msg.text.trim())
        if (shouldReply(this.heard.join(' '))) {
          this.fx.setStatus({ kind: 'thinking' })
          this.fx.submit(this.heard.join(' '))
          this.heard = []
        } else {
          this.fx.send({ type: 'listen' })
        }
        return
      case 'speaking':
        this.fx.setStatus({ kind: 'speaking' })
        return
      case 'spoke':
      case 'interrupted':
        if (this.isEnding) return this.close()
        this.fx.send({ type: 'listen' })
        this.fx.setStatus({ kind: 'listening' })
        return
      case 'error':
        this.lastError = msg.message
        this.fx.setStatus({ kind: 'error', message: msg.message })
        return
    }
  }

  async onHelperExit(): Promise<void> {
    if (!this.isActive) return
    this.isActive = false
    this.fx.setStatus({
      kind: 'error',
      message: `${this.lastError ?? 'The voice helper stopped.'} The entry so far is saved.`,
    })
  }

  async onPrompt(text: string): Promise<void> {
    if (!this.isActive || text === OPENING_PROMPT) return
    this.turns.push({ who: 'you', text })
    await this.save()
  }

  async onAnswer(text: string): Promise<void> {
    if (!this.isActive || !text.trim()) return
    this.turns.push({ who: 'claude', text })
    await this.save()
    this.fx.send({ type: 'speak', text })
  }

  async saveHeader(header: Header): Promise<string> {
    const next = `${this.journalDir}/${entryFileName(this.startedAt, header.title)}`
    this.header = header
    await this.save()
    if (next !== this.path) await this.fx.rename(this.path, next)
    this.path = next
    this.isEnding = true
    return next
  }

  async finish(header: Header): Promise<void> {
    await this.saveHeader(header)
    await this.close()
  }

  transcriptText(): string {
    return renderEntry(this.startedAt, this.turns)
  }

  stop(): void {
    if (this.isActive) this.fx.send({ type: 'stop' })
  }

  private async close(): Promise<void> {
    this.fx.send({ type: 'exit' })
    this.isActive = false
    this.fx.setStatus({ kind: 'idle' })
  }

  private save(): Promise<void> {
    return this.fx.write(this.path, renderEntry(this.startedAt, this.turns, this.header))
  }
}
