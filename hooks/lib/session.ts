import type { ConversationStatus } from './status.ts'
import type { HelperToMod, ModToHelper } from '../../shared/protocol.ts'
import { OPENING_PROMPT } from './prompts.ts'
import { type Header, type Turn, entryFileName, renderEntry } from './transcript.ts'
import { asksQuestion, endsRamble, shouldReply, startsRamble } from './turnRule.ts'

export type Effects = {
  send(msg: ModToHelper): void
  submit(text: string): void
  write(path: string, content: string): Promise<void>
  rename(from: string, to: string): Promise<void>
  remove(path: string): Promise<void>
  exists(path: string): Promise<boolean>
  notice(text: string): void
  setStatus(status: ConversationStatus): void
  now(): Date
}

export class ConversationSession {
  isActive = false
  private startedAt = new Date(0)
  private path = '' // chosen at the first save, clear of other entries
  private header: Header | undefined
  private turns: Turn[] = []
  private heard: string[] = [] // spoken, not yet sent to Claude
  private live: Turn | undefined // the `you` turn the next segment extends
  private submitted: string | undefined // sent by voice, already in the entry
  private isReady = false
  private isReplying = false // Claude thinks or speaks: segments are only recorded
  private isEnding = false
  private isHandingOver = false // a new entry began: Claude's next reply invites the topic, in neither entry
  private lastError: string | undefined // the helper's last word, if an error
  private isAnsweringClaude = false // Claude's last reply ended with a question
  private hasSaid = false // this turn's text went to the helper as Claude wrote it
  private isGreeting = false // the next answer replies to OPENING_PROMPT: spoken, not saved
  private isRambling = false // the user said they'll ramble: no reply until they say they're done

  constructor(private fx: Effects, private conversationDir: string, private canRamble = true) {}

  // A session is used once: register builds a new one for each /talk-back.
  start(): void {
    this.isActive = true
    this.startedAt = this.fx.now()
    this.fx.setStatus({ kind: 'starting' })
  }

  async onHelper(msg: HelperToMod): Promise<void> {
    if (!this.isActive) return
    // An error the helper's exit follows explains it; any later message clears it.
    this.lastError = msg.type === 'error' ? msg.message : undefined
    switch (msg.type) {
      case 'ready':
        this.isReady = true
        this.isReplying = true
        this.isGreeting = true
        this.fx.setStatus({ kind: 'thinking' })
        this.fx.submit(OPENING_PROMPT)
        return
      case 'status': // set-up progress: downloads, containers starting
        if (!this.isReady) this.fx.setStatus({ kind: 'starting', text: msg.text })
        return
      case 'segment': {
        const text = msg.text.trim()
        this.heard.push(text)
        if (this.live) this.live.text += ` ${text}`
        else this.turns.push(this.live = { who: 'you', text })
        if (this.canRamble && !this.isRambling && startsRamble(text)) this.setRambling(!endsRamble(text))
        else if (this.isRambling) this.setRambling(!endsRamble(text)) // done: the next quiet sends it
        else if (!this.isReplying && shouldReply(this.heard.join(' '), this.isAnsweringClaude)) this.sendHeard()
        return this.record()
      }
      case 'quiet':
        // A long silence: whatever was said and is still waiting gets its reply.
        if (!this.isReplying && !this.isRambling && this.heard.length > 0) this.sendHeard()
        return
      case 'speaking':
        this.fx.setStatus({ kind: 'speaking' })
        return
      case 'spoke':
      case 'interrupted':
        return this.replyDone()
      case 'error':
        // Before ready it is why the helper could not start; after, one miss.
        if (this.isReady) this.fx.notice(msg.message)
        else this.fx.setStatus({ kind: 'error', message: msg.message })
        return
    }
  }

  async onHelperExit(): Promise<void> {
    if (!this.isActive) return
    this.isActive = false
    const why = this.lastError ?? 'The voice helper stopped.'
    this.fx.setStatus({ kind: 'error', message: this.path ? `${why} The entry so far is saved.` : why })
  }

  async onPrompt(text: string): Promise<void> {
    if (!this.isActive || text === OPENING_PROMPT) return
    if (text === this.submitted) { this.submitted = undefined; return } // recorded as heard
    this.setRambling(false) // a typed message gets its reply: the ramble is over
    this.turns.push({ who: 'you', text })
    this.live = undefined
    await this.save()
  }

  // A piece of the main loop's text as Claude writes it; a new block starts a new paragraph.
  onText(text: string, isNewBlock = false): void {
    if (!this.isActive) return
    this.fx.send({ type: 'say', text: isNewBlock && this.hasSaid ? `\n\n${text}` : text })
    this.hasSaid = true
  }

  // Every main-loop turn ends here, spoken or not, so the session never strands.
  async onAnswer(text: string, isAborted = false): Promise<void> {
    if (!this.isActive) return
    const hasSaid = this.hasSaid
    this.hasSaid = false
    const isGreeting = this.isGreeting
    this.isGreeting = false // only the first answer, even an aborted one
    const isHandover = this.isHandingOver
    this.isHandingOver = false
    if (isAborted || !text.trim()) {
      if (hasSaid) return this.fx.send({ type: 'speak', text: '' }) // the helper ends the reply: spoke follows
      return this.replyDone()
    }
    this.fx.send({ type: 'speak', text: hasSaid ? '' : text }) // all of it was said as it streamed
    if (this.isEnding || isHandover) return // the goodbye or handover is spoken, not conversation text
    this.isAnsweringClaude = asksQuestion(text)
    if (isGreeting) return // the greeting is spoken, not conversation text
    this.turns.push({ who: 'claude', text })
    this.live = undefined
    await this.record()
  }

  // isEndRequest: the user's last turn only asks to end or save, as Claude judged it.
  // isNewTopic: the voice goes on and the next words start a new entry.
  async saveHeader(header: Header, isEndRequest = false, isNewTopic = false): Promise<string> {
    // The save question and its answer, or a bare request to end, are not conversation text.
    const last = this.turns.findLastIndex(t => t.who === 'claude')
    if (last >= 0 && /shall i save this\?/i.test(this.turns[last].text)) this.turns.length = last
    else if (isEndRequest && this.turns.at(-1)?.who === 'you') this.turns.pop()
    this.live = undefined
    if (isNewTopic && !this.turns.some(t => t.who === 'you')) {
      if (this.path) await this.fx.remove(this.path).catch(err => this.fx.notice(`Couldn't remove the empty entry: ${String(err)}`)) // nothing said: no entry
      this.newEntry()
      return ''
    }
    this.header = header
    await this.save()
    const name = entryFileName(this.startedAt, header.title)
    const titled = `${this.conversationDir}/${name}`
    if (name !== entryFileName(this.startedAt) && titled !== this.path) {
      const next = await this.freePath(titled)
      await this.fx.rename(this.path, next)
      this.path = next
    }
    const path = this.path
    if (isNewTopic) this.newEntry()
    else this.isEnding = true
    return path
  }

  async finish(header: Header): Promise<void> {
    if (this.turns.length > 0) await this.saveHeader(header) // nothing said: no entry
    this.close()
  }

  transcriptText(): string {
    return renderEntry(this.startedAt, this.turns)
  }

  stop(): void {
    if (this.isActive) this.fx.send({ type: 'stop' })
  }

  private close(): void {
    this.fx.send({ type: 'exit' })
    this.isActive = false
    this.fx.setStatus({ kind: 'idle' })
  }

  // The helper keeps running; only the entry starts over.
  private newEntry(): void {
    this.startedAt = this.fx.now()
    this.path = ''
    this.header = undefined
    this.turns = []
    this.live = undefined
    this.isHandingOver = true
  }

  // Claude's reply is over: after the goodbye the session ends, otherwise the user's turn.
  private replyDone(): void {
    this.isEnding ? this.close() : this.listen()
  }

  private sendHeard(): void {
    this.submitted = this.heard.join(' ')
    this.heard = []
    this.live = undefined
    this.isReplying = true
    this.isAnsweringClaude = false
    this.fx.send({ type: 'pause' })
    this.fx.setStatus({ kind: 'thinking' })
    this.fx.submit(this.submitted)
  }

  private listen(): void {
    this.isReplying = false
    this.fx.send({ type: 'listen' })
    this.fx.setStatus(this.isRambling ? { kind: 'listening', isRambling: true } : { kind: 'listening' })
  }

  // The band shows a ramble while the user has the turn; Thinking and Speaking stay as they are.
  private setRambling(isRambling: boolean): void {
    if (isRambling === this.isRambling) return
    this.isRambling = isRambling
    if (!this.isReplying) this.fx.setStatus(isRambling ? { kind: 'listening', isRambling } : { kind: 'listening' })
  }

  // Entries are named to the minute: never write over another one.
  private async freePath(path: string): Promise<string> {
    const stem = path.slice(0, -'.md'.length)
    let free = path
    for (let n = 2; await this.fx.exists(free); n++) free = `${stem} (${n}).md`
    return free
  }

  private async save(): Promise<void> {
    this.path ||= await this.freePath(`${this.conversationDir}/${entryFileName(this.startedAt)}`)
    await this.fx.write(this.path, renderEntry(this.startedAt, this.turns, this.header))
  }

  // A failed write is shown, and the conversation goes on.
  private record(): Promise<void> {
    return this.save().catch(err => this.fx.notice(`Couldn't save the entry: ${String(err)}`))
  }
}
