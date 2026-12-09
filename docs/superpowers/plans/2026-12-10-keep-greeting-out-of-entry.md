# Keep Claude's greeting out of the saved entry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Saved conversation entries start with the user's first words, not Claude's greeting.

**Architecture:** `ConversationSession` (`hooks/lib/session.ts`) already drops the hidden `OPENING_PROMPT` in `onPrompt`, but `onAnswer` saves Claude's reply to it as the first `**Claude:**` turn and writes the file. Add one flag, `isGreeting`, set on the helper's `ready` (when `OPENING_PROMPT` is submitted) and cleared at the start of the next `onAnswer`, aborted or not. That answer is still spoken and still sets `isAnsweringClaude`, but is not pushed to `turns` and nothing is written. The file is first written when the user speaks or types; `finish()` already writes nothing when `turns` is empty.

**Tech Stack:** TypeScript Claude Code mod (`hooks/`), Bun tests (`bun test`), `claude plugin test .` for the mod's integration tests.

**Spec:** Taskwarrior task `527b9105-4a04-427f-85ec-84e9fcef42a2` (its description and notes). Read it with `task rc.json.array=on 527b9105-4a04-427f-85ec-84e9fcef42a2 export`.

## Global Constraints

- Mark the turn that answers `OPENING_PROMPT`: set on `'ready'`, cleared at the next `onAnswer`, even an aborted one.
- That turn is still spoken and still sets `isAnsweringClaude`, but is not added to `turns` or saved.
- A session where only the greeting was said saves no entry; the file is first written when the user speaks or types.
- Done when: `bun test` passes (run as `bun run test`), a real `/talk-back` entry starts at the first `**You:**` turn, and Claude still waits correctly for a short answer to its opening question.
- Out of scope: changing the greeting itself or `OPENING_PROMPT`; leaving out other Claude turns.
- Commits: Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Speak the greeting without saving it

**Files:**
- Modify: `hooks/lib/session.ts:31-32` (new field), `:48-53` (`ready`), `:106-120` (`onAnswer`)
- Modify: `README.md:49-50` (example entry)
- Test: `hooks/lib/session.spec.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: no public API change. `ConversationSession` gains a private `isGreeting: boolean`.

- [ ] **Step 1: Update and add the tests**

In `hooks/lib/session.spec.ts`, make these edits. Each one is a full replacement of the named test.

1. Replace `test("Claude's answer is saved and spoken, then it listens", …)` (lines 44-52) with a test that the greeting is spoken but not saved, and that a short answer to its question is still sent:

```ts
test("Claude's greeting is spoken, not saved, and a short answer to it is sent", async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hello. What is on your mind?')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Hello. What is on your mind?' })
  expect(files.size).toBe(0) // the entry starts when the user speaks
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(statuses.at(-1)).toBe('listening')
  await s.onHelper({ type: 'segment', text: 'Work, mostly.' }) // short: answers the greeting's question
  expect(submitted.at(-1)).toBe('Work, mostly.')
  const entry = files.get(OPEN)!
  expect(entry).toContain('**You:** Work, mostly.')
  expect(entry).not.toContain('Hello.')
  await s.onAnswer('Tell me about work.') // later answers are saved as before
  expect(files.get(OPEN)).toContain('**Claude:** Tell me about work.')
})

test('an aborted greeting still clears the mark, so the next answer is saved', async () => {
  await s.onHelper({ type: 'ready' })
  await s.onAnswer('Hel', true)
  await s.onPrompt('Typed words.')
  await s.onAnswer('Go on.')
  expect(files.get(OPEN)).toContain('**Claude:** Go on.')
})
```

2. In `test('the reply is said as Claude writes it, and the end speaks nothing twice', …)` (lines 54-66), replace line 61:

```ts
  expect(files.get(OPEN)).toContain('**Claude:** Hello. What is on your mind?')
```

with:

```ts
  expect(files.size).toBe(0) // the greeting is spoken, not saved
```

3. Replace `test('a failed write still speaks the answer', …)` (lines 184-190) so the failing write is a real (non-greeting) answer:

```ts
test('a failed write still speaks the answer', async () => {
  await listening()
  failWrites = true
  await s.onAnswer('Hello.')
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Hello.' })
  expect(notices[0]).toContain('disk full')
})
```

4. Replace `test('an entry never overwrites another of the same minute', …)` (lines 206-216): the greeting no longer writes, so the user must say something first:

```ts
test('an entry never overwrites another of the same minute', async () => {
  files.set(OPEN, 'older')
  files.set('/j/2026-12-07 2130 Calm.md', 'older too')
  await listening()
  await s.onPrompt('I felt calm today.')
  expect(files.get(OPEN)).toBe('older')
  expect(files.get('/j/2026-12-07 2130 (2).md')).toContain('I felt calm today.')
  await s.saveHeader({ title: 'Calm', summary: '', tags: [] })
  expect(files.get('/j/2026-12-07 2130 Calm.md')).toBe('older too')
  expect(files.get('/j/2026-12-07 2130 Calm (2).md')).toContain('# Calm')
  expect(files.has('/j/2026-12-07 2130 (2).md')).toBe(false)
})
```

5. Replace `test('ending through the tool saves the header, speaks goodbye, then exits', …)` (lines 231-245): its `Shall I save this?` was the greeting answer; go through `listening()` and a user turn first:

```ts
test('ending through the tool saves the header, speaks goodbye, then exits', async () => {
  await listening()
  await s.onPrompt('I had a rough day.')
  await s.onAnswer('Shall I save this?')
  const path = await s.saveHeader({ title: 'Rough day', summary: 'You talked.', tags: ['mood/tired'] })
  expect(path).toBe('/j/2026-12-07 2130 Rough day.md')
  expect(files.has(OPEN)).toBe(false)
  expect(files.get(path)).toContain('# Rough day')
  await s.onAnswer('Goodnight.')
  expect(files.get(path)).not.toContain('Goodnight.') // spoken, not saved
  expect(sent.at(-1)).toEqual({ type: 'speak', text: 'Goodnight.' })
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
  expect(statuses.at(-1)).toBe('idle')
})
```

6. Replace `test('End & save writes the header and exits at once', …)` (lines 287-294) with two tests: one where the user said something, one where only the greeting was said:

```ts
test('End & save writes the header and exits at once', async () => {
  await listening()
  await s.onPrompt('Just a quick one.')
  await s.finish(parseHeader('{"title":"Quick one","summary":"","tags":[]}'))
  const entry = files.get('/j/2026-12-07 2130 Quick one.md')!
  expect(entry).toContain('**You:** Just a quick one.')
  expect(entry).not.toContain('Hi.')
  expect(sent.at(-1)).toEqual({ type: 'exit' })
  expect(s.isActive).toBe(false)
})

test('End & save after only the greeting writes nothing', async () => {
  await listening()
  await s.finish({ title: 'Empty', summary: '', tags: [] })
  expect(files.size).toBe(0)
  expect(sent.at(-1)).toEqual({ type: 'exit' })
})
```

7. Replace `test('a helper that dies leaves the transcript and shows the error', …)` (lines 296-303):

```ts
test('a helper that dies leaves the transcript and shows the error', async () => {
  await listening()
  await s.onPrompt('I felt calm today.')
  await s.onHelperExit()
  expect(files.get(OPEN)).toContain('I felt calm today.')
  expect(statuses.at(-1)).toBe('error')
  expect(s.isActive).toBe(false)
})
```

Leave every other test as it is. `listening()` (lines 87-92) still answers the greeting with `'Hi.'`; that answer is now simply not saved, which the tests above rely on.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `bun test hooks/lib/session.spec.ts`
Expected: FAIL. At least "Claude's greeting is spoken, not saved…" (`files.size` is 1, not 0), "the reply is said as Claude writes it…", "End & save after only the greeting writes nothing" and the `not.toContain('Hi.')` in "End & save writes the header…" fail.

- [ ] **Step 3: Implement the mark in `hooks/lib/session.ts`**

Add the field after `hasSaid` (line 32):

```ts
  private hasSaid = false // this turn's text went to the helper as Claude wrote it
  private isGreeting = false // the next answer replies to OPENING_PROMPT: spoken, not saved
```

In `onHelper`, case `'ready'` (lines 48-53), set it before submitting:

```ts
      case 'ready':
        this.isReady = true
        this.isReplying = true
        this.isGreeting = true
        this.fx.setStatus({ kind: 'thinking' })
        this.fx.submit(OPENING_PROMPT)
        return
```

Replace `onAnswer` (lines 105-120) with:

```ts
  // Every main-loop turn ends here, spoken or not, so the session never strands.
  async onAnswer(text: string, isAborted = false): Promise<void> {
    if (!this.isActive) return
    const hasSaid = this.hasSaid
    this.hasSaid = false
    const isGreeting = this.isGreeting
    this.isGreeting = false // only the first answer, even an aborted one
    if (isAborted || !text.trim()) {
      if (hasSaid) return this.fx.send({ type: 'speak', text: '' }) // the helper ends the reply: spoke follows
      return this.replyDone()
    }
    this.fx.send({ type: 'speak', text: hasSaid ? '' : text }) // all of it was said as it streamed
    if (this.isEnding) return // the goodbye is spoken, not conversation text
    this.isAnsweringClaude = asksQuestion(text)
    if (isGreeting) return // the greeting is spoken, not conversation text
    this.turns.push({ who: 'claude', text })
    this.live = undefined
    await this.record()
  }
```

Note: `isAnsweringClaude` moves above the greeting return so a short answer to the greeting's question is still sent at once. `live` is not reset for the greeting: with no Claude turn saved, words heard during the greeting and after it belong to the same `**You:**` turn.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `bun test hooks/lib/session.spec.ts`
Expected: PASS, all tests.

Then the whole suite, including the mod's integration tests:

Run: `bun run test`
Expected: PASS (`bun test ./helper ./hooks/lib ./shared` and `claude plugin test .` both green).

- [ ] **Step 5: Drop the greeting from the README's example entry**

In `README.md`, delete lines 49-50:

```markdown
**Claude:** Evening. What's on your mind?

```

so the example entry goes straight from the `---` after the summary to:

```markdown
**You:** I keep putting off the decision about the move. What do you think is going on there?
```

Check: `grep -n "Evening. What's on your mind" README.md` prints nothing.

- [ ] **Step 6: Commit**

```bash
git add hooks/lib/session.ts hooks/lib/session.spec.ts README.md
git commit -m "fix(session): keep Claude's greeting out of the saved entry

The reply to the hidden opening prompt was saved as the first Claude
turn, so every entry began with the greeting. It is still spoken and
still lets a short answer to its question through, but it is no longer
written, and an entry is first saved when the user speaks or types.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 7: Check it in a real `/talk-back` (manual, by the user)**

This needs a microphone and a person, so hand it to the user rather than faking it. Ask them to run `/talk-back` in Claude Code, answer the greeting's question with a short reply (two or three words, e.g. "Work, mostly."), and confirm:

1. Claude replies straight away to the short answer (it does not wait for a question).
2. The file in `.conversations/` starts, after the `---` header separator, at the first `**You:**` turn, with no `**Claude:**` greeting.
3. Starting `/talk-back` and ending it right after the greeting leaves no new file.
