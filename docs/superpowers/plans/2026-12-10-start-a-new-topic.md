# Start a new conversation on a topic change Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mid-conversation, "can we change topic?" or "I want to start a new chat" saves the current conversation as its own entry and starts a fresh one, with the voice helper still running.

**Architecture:** The end tool (`end_conversation_session`) gets an optional `start_new` boolean. `ConversationSession.saveHeader` takes a matching `isNewTopic` flag: it saves and titles the entry as today, then resets only the entry state (new `startedAt`, empty `path`, `header` and `turns`) instead of setting `isEnding`. Claude's one-line handover is skipped like the goodbye, and when it has been spoken the session listens instead of sending `exit`. A switch with nothing said by the user removes the entry it had started and writes none.

**Tech Stack:** TypeScript Claude Code mod (`hooks/`), Bun tests (`bun test`), `claude plugin test .` for the mod's integration tests (`hooks/register.test.tsx`).

**Spec:** Taskwarrior task `5d82b63d-3d65-435e-b26d-fffe5202ee19` (its description and notes). Read it with `task rc.json.array=on 5d82b63d-3d65-435e-b26d-fffe5202ee19 export`.

## Global Constraints

- Add an optional `start_new` boolean to the existing end tool rather than a new tool; `conversationGuard.ts` and the `tool.call` handler already let it through.
- An explicit new-chat/change-topic request is consent: Claude saves at once without asking "Shall I save this?", and the request is dropped from the old entry via `last_message_only_ends`.
- The helper and mic keep running; only the entry state resets (new `startedAt`, empty `path`, `header` and `turns`), so the next entry gets its own timestamped file.
- Claude's one-line handover ("Saved. What's next?") goes in neither entry, the same way the goodbye is skipped today.
- Done when: saying "can we change topic?" mid-conversation writes the first entry with its title, the status returns to Listening, the next things said land in a second, separate file, the helper was never restarted, a switch with nothing said writes no empty entry, and `bun run test` passes.
- Out of scope: clearing Claude's chat context between topics; a button or `/talk-back` subcommand for a new topic.
- "Nothing said" means no `You` turn is left after the request is cut. A greeting-only entry counts as nothing said and is removed.
- Commits: Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: The session starts a new entry on a topic change

**Files:**
- Modify: `hooks/lib/session.ts` (`Effects`, fields, `onAnswer` at :106-120, `saveHeader` at :122-140, new private `newEntry`)
- Test: `hooks/lib/session.spec.ts`

**Interfaces:**
- Produces: `Effects.remove(path: string): Promise<void>` (new effect, Task 2 wires it to `$.fs.remove`).
- Produces: `saveHeader(header: Header, isEndRequest = false, isNewTopic = false): Promise<string>`. With `isNewTopic` it returns the saved entry's path, or `''` when nothing was said and no entry was written.

- [ ] **Step 1: Make the test clock settable and give the fixture `remove`**

In `hooks/lib/session.spec.ts`, add a `clock` variable next to the others, reset it in `beforeEach`, and add `remove` to the effects:

```ts
let failWrites: boolean
let clock: Date
let s: ConversationSession

beforeEach(() => {
  sent = []; submitted = []; files = new Map(); statuses = []; messages = []; notices = []
  failWrites = false
  clock = new Date(2026, 11, 7, 21, 30)
  const fx: Effects = {
    send: m => { sent.push(m) },
    submit: t => { submitted.push(t) },
    write: async (p, c) => { if (failWrites) throw new Error('disk full'); files.set(p, c) },
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a) },
    remove: async p => { files.delete(p) },
    exists: async p => files.has(p),
    notice: t => { notices.push(t) },
    setStatus: st => { lastStatus = st; statuses.push(st.kind); if (st.kind === 'error') messages.push(st.message) },
    now: () => clock,
  }
  s = new ConversationSession(fx, '/j')
  s.start()
})
```

- [ ] **Step 2: Write the failing tests**

Append to `hooks/lib/session.spec.ts`:

```ts
test('a new topic saves this entry and the next words go to a new one, with the helper running', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onAnswer('That sounds good.')
  await s.onPrompt('Can we change topic?')
  clock = new Date(2026, 11, 7, 21, 45)
  const path = await s.saveHeader({ title: 'Calm', summary: 'You talked.', tags: ['mood/calm'] }, true, true)
  expect(path).toBe('/j/2026-12-07 2130 Calm.md')
  expect(files.get(path)).toContain('# Calm')
  expect(files.get(path)).toContain('**You:** I felt calm today.')
  expect(files.get(path)).not.toContain('change topic')
  await s.onAnswer("Saved. What's next?")
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
  expect(sent).not.toContainEqual({ type: 'exit' })
  expect(s.isActive).toBe(true)
  await s.onHelper({ type: 'segment', text: 'Work has been busy.' })
  const next = '/j/2026-12-07 2145.md' // its own start time
  expect(files.get(next)).toContain('**You:** Work has been busy.')
  expect(files.get(next)).not.toContain("What's next") // the handover is in neither entry
  expect(files.get(next)).not.toContain('# Calm')
  expect(files.get(path)).not.toContain('Work has been busy')
  expect(files.get(path)).not.toContain("What's next")
})

test('a new topic with nothing said leaves no entry', async () => {
  await listening() // the greeting is written
  await s.onHelper({ type: 'segment', text: 'Can we change topic?' }) // written as it is said
  expect(files.size).toBe(1)
  expect(await s.saveHeader({ title: 'Empty', summary: '', tags: [] }, true, true)).toBe('')
  expect(files.size).toBe(0)
  await s.onAnswer("What's next?")
  await s.onHelper({ type: 'spoke' })
  expect(statuses.at(-1)).toBe('listening')
  expect(await s.saveHeader({ title: 'Empty', summary: '', tags: [] }, true, true)).toBe('') // twice in a row
  expect(files.size).toBe(0)
})

test('an aborted handover does not swallow the next reply', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.saveHeader({ title: 'Calm', summary: '', tags: [] }, false, true)
  await s.onAnswer('', true)
  await s.onPrompt('Tell me about work.')
  await s.onAnswer('Work sounds busy.')
  expect(files.get('/j/2026-12-07 2130.md')).toContain('**Claude:** Work sounds busy.')
})
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `bun test hooks/lib/session.spec.ts`
Expected: the three new tests FAIL (the new topic still ends the session; nothing is removed). All older tests PASS (Bun doesn't type-check, so the extra `remove` in the fixture is harmless until Step 4 adds it to `Effects`).

- [ ] **Step 4: Implement**

In `hooks/lib/session.ts`, add `remove` to `Effects` after `rename`:

```ts
  rename(from: string, to: string): Promise<void>
  remove(path: string): Promise<void>
```

Add a field after `isEnding`:

```ts
  private isEnding = false
  private isHandingOver = false // a new entry began: Claude's next reply invites the topic, in neither entry
```

Replace `onAnswer` with (the handover flag is cleared first, so an aborted handover can't swallow a later reply):

```ts
  async onAnswer(text: string, isAborted = false): Promise<void> {
    if (!this.isActive) return
    const hasSaid = this.hasSaid
    this.hasSaid = false
    const isHandover = this.isHandingOver
    this.isHandingOver = false
    if (isAborted || !text.trim()) {
      if (hasSaid) return this.fx.send({ type: 'speak', text: '' }) // the helper ends the reply: spoke follows
      return this.replyDone()
    }
    this.fx.send({ type: 'speak', text: hasSaid ? '' : text }) // all of it was said as it streamed
    if (this.isEnding || isHandover) return // the goodbye or handover is spoken, not conversation text
    this.turns.push({ who: 'claude', text })
    this.live = undefined
    this.isAnsweringClaude = asksQuestion(text)
    await this.record()
  }
```

Replace `saveHeader` with:

```ts
  // isEndRequest: the user's last turn only asks to end or save, as Claude judged it.
  // isNewTopic: the voice goes on and the next words start a new entry.
  async saveHeader(header: Header, isEndRequest = false, isNewTopic = false): Promise<string> {
    // The save question and its answer, or a bare request to end, are not conversation text.
    const last = this.turns.findLastIndex(t => t.who === 'claude')
    if (last >= 0 && /shall i save this\?/i.test(this.turns[last].text)) this.turns.length = last
    else if (isEndRequest && this.turns.at(-1)?.who === 'you') this.turns.pop()
    this.live = undefined
    if (isNewTopic && !this.turns.some(t => t.who === 'you')) {
      if (this.path) await this.fx.remove(this.path) // nothing said: no entry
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
```

Add after `close()`:

```ts
  // The helper keeps running; only the entry starts over.
  private newEntry(): void {
    this.startedAt = this.fx.now()
    this.path = ''
    this.header = undefined
    this.turns = []
    this.live = undefined
    this.isHandingOver = true
  }
```

`replyDone` needs no change: `isEnding` stays false on a new topic, so it listens.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `bun test hooks/lib/session.spec.ts`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add hooks/lib/session.ts hooks/lib/session.spec.ts
git commit -m "feat(session): start a new entry on a topic change

saveHeader takes an isNewTopic flag: the entry is saved and titled,
then only the entry state resets, so the helper keeps running and the
next words land in their own file. Claude's handover line goes in
neither entry, and a switch with nothing said leaves no entry.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Claude can call the end tool with `start_new`

**Files:**
- Modify: `hooks/register.tsx:52-65` (`remove` effect), `:130-144` (tool schema), `:192-199` (tool.call)
- Modify: `hooks/lib/prompts.ts:24-27` (`CONVERSATION_SYSTEM_PROMPT`)
- Modify: `README.md:114` (usage table)
- Test: `hooks/register.test.tsx`

**Interfaces:**
- Consumes: `Effects.remove(path)` and `saveHeader(header, isEndRequest, isNewTopic)` from Task 1; `saveHeader` returns `''` when nothing was saved.

- [ ] **Step 1: Write the failing test**

In `hooks/register.test.tsx`, after the `for (const listed of …)` end-tool tests, add:

```ts
test('start_new saves this entry and the next words go to their own file', async ($, on) => {
  const files = new Map<string, string>()
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {}))
  on('fs.stat', (_, e) => files.has(e.path)
    ? { value: { kind: 'file', size: 0, mtimeMs: 0, isLink: false } }
    : { deny: `fs.stat failed: ENOENT` })
  on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
  on('fs.rename', (_, e) => { files.set(e.to, files.get(e.from)!); files.delete(e.from); return { value: undefined } })
  on('prompt.submit', () => ({ text: '' }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  const typed = { wait: false, origin: { kind: 'composer' } } as const
  await $.prompt.submit({ ...typed, text: 'I felt calm today.' })
  const ran = await $.tool.call({
    tool: 'mcp__talk-back__end_conversation_session',
    title: 'Calm', summary: 'You talked.', tags: ['mood/calm'], start_new: true,
  })
  const first = [...files.keys()].find(p => p.endsWith(' Calm.md'))!
  expect(ran.result).toBe(`Saved to ${first}. Now say one short line inviting the new topic, such as "Saved. What's next?"`)
  await $.prompt.submit({ ...typed, text: 'About work now.' })
  const second = [...files.keys()].find(p => p !== first)!
  expect(files.get(second)).toContain('About work now.')
  expect(files.get(first)).not.toContain('About work now.')
})

test('start_new with nothing said saves nothing and says so', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {}))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  const ran = await $.tool.call({
    tool: 'mcp__talk-back__end_conversation_session',
    title: 'Empty', summary: '', tags: [], start_new: true,
  })
  expect(ran.result).toBe(`Nothing to save yet. Now say one short line inviting the new topic, such as "Saved. What's next?"`)
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `claude plugin test .`
Expected: the two new tests FAIL (the result still says "Now say a one-sentence goodbye."); older tests PASS.

- [ ] **Step 3: Implement in `hooks/register.tsx`**

Add the `remove` effect after `rename` in `startSession`:

```ts
    rename: (from, to) => $.fs.rename(from, to),
    remove: path => $.fs.remove(path),
```

Change the tool description and add `start_new` to its properties:

```ts
      description: 'Save the voice conversation and end it, or with start_new, save it and start a new one. Call only after the user agrees to save, or asks for a new chat or topic.',
```

```ts
          last_message_only_ends: { type: 'boolean', description: "True if the user's last message only asks to end or save the session, with nothing else in it." },
          start_new: { type: 'boolean', description: 'True if the user asked to start a new chat or change topic: the voice keeps going and a new entry begins.' },
```

Replace the end-tool branch of the `tool.call` handler:

```ts
    if (e.tool === endTool) {
      const s = session
      if (!s?.isActive) return { deny: 'No conversation is running.' }
      const isNewTopic = e.start_new === true
      const path = await inOrder(() => s.saveHeader(parseHeader(JSON.stringify(e)), e.last_message_only_ends === true, isNewTopic))
      if (!isNewTopic) return { result: `Saved to ${path}. Now say a one-sentence goodbye.` }
      const saved = path ? `Saved to ${path}.` : 'Nothing to save yet.'
      return { result: `${saved} Now say one short line inviting the new topic, such as "Saved. What's next?"` }
    }
```

- [ ] **Step 4: Teach Claude when to use it, in `hooks/lib/prompts.ts`**

Replace the last bullet of `CONVERSATION_SYSTEM_PROMPT` with:

```ts
- When the user seems to be wrapping up, ask "Shall I save this?" Only after
  they agree, call end_conversation_session with a short title, a two or three
  sentence summary in the second person, and three to six lowercase tags
  (one of them mood/<word>). Then say a one-sentence goodbye.
- When the user asks to start a new chat or change topic, that is their
  consent: don't ask to save. Call end_conversation_session at once with
  start_new true and the same title, summary and tags for the conversation so
  far, with last_message_only_ends true if their message only asks for the
  change. Then say one short line inviting the new topic.`
```

- [ ] **Step 5: Add the README usage row**

In `README.md`, after the `| Finish | … |` row (line 114), add:

```markdown
| New topic | Say "Can we change topic?" or "I want to start a new chat." Claude saves this conversation as its own entry without asking, and the next things you say go to a new one. The voice keeps running. |
```

- [ ] **Step 6: Run the whole suite**

Run: `bun run test`
Expected: all PASS (`bun test` over helper, hooks/lib and shared, then `claude plugin test .`).

- [ ] **Step 7: Commit**

```bash
git add hooks/register.tsx hooks/register.test.tsx hooks/lib/prompts.ts README.md
git commit -m "feat: start a new conversation when the user changes topic

The end tool takes an optional start_new: the entry is saved without
the save question, the voice keeps running, and Claude invites the
new topic in one line that goes in neither entry.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Manual check (after both tasks)

Run `/talk-back`, say a few sentences, then "Can we change topic?". Expect: Claude says one short line without asking to save; the band returns to `🎙 Listening`; `.conversations/` holds the first entry under its title; the next things said go to a second, untitled file; the band never showed `Starting voice services…` again.
