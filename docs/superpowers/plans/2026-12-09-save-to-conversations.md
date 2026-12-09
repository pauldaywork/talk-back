# Save entries to .conversations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each `/journal` entry is saved in `<folder Claude was launched from>/.conversations/` instead of `~/Journal`.

**Architecture:** One variable, `journalDir` in `hooks/register.tsx`, already drives everything: `prepare()` runs `mkdir -p` on it, `JournalSession` writes entries into it, and the tool guard (`isAllowedTool`) allows reads only inside it. Point it at `${e.cwd}/.conversations` and reword every user- or model-facing mention of `~/Journal`.

**Tech Stack:** TypeScript Claude Code mod (`hooks/`), Bun tests, `claude plugin test .` for the mod's integration tests.

**Spec:** Taskwarrior task `7df9cd75-d771-4c7d-9767-10fe31852dff` (its description and notes). Read it with `task rc.json.array=on 7df9cd75-d771-4c7d-9767-10fe31852dff export`.

## Global Constraints

- The folder is `${e.cwd}/.conversations`, made with `mkdir -p` on the first `/journal`.
- During a session Claude may still read only that folder.
- Existing `~/Journal` entries stay where they are; nothing migrates them and the code stops looking there.
- Done when: no `~/Journal` is left in code, prompt or README.
- Out of scope: migrating old entries, adding `.conversations` to `.gitignore`, making the folder configurable.
- Commits: Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Point the mod at `.conversations`

**Files:**
- Modify: `hooks/register.tsx:92` (prepare comment), `:176` (journalDir), `:250` (deny text)
- Modify: `hooks/lib/journalGuard.ts:19-20` (shortcut comment)
- Modify: `hooks/lib/prompts.ts:20-22` (system prompt line)
- Test: `hooks/register.test.tsx`

**Interfaces:**
- Consumes: `e.cwd` from the `session.start` event (already stored in `cwd` at `register.tsx:175`).
- Produces: `journalDir === \`${cwd}/.conversations\``; nothing else changes shape.

- [ ] **Step 1: Update the tests to the new folder**

In `hooks/register.test.tsx`:

1. Every `cwd: '/home/paul/Journal'` becomes `cwd: '/home/paul/Projects'` (lines 22, 177, 194, 210, 221, 248):

```bash
sed -i "s#cwd: '/home/paul/Journal'#cwd: '/home/paul/Projects'#" hooks/register.test.tsx
```

2. Replace the guard test body (lines 45 and 57–61) so it reads:

```tsx
test('while a session runs, Claude may only read ./.conversations', async ($, on) => {
```

```tsx
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'journal', ...TYPED, args: '' })).text).toContain('/home/paul/Projects/.conversations')

  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toContain('.conversations')
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/.ssh/id_ed25519' })).deny).toBeDefined()
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/Journal/a.md' })).deny).toBeDefined() // the old folder is no longer read
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/Projects/.conversations/a.md' })).deny).toBeUndefined()
})
```

3. In the end-tool test (line 117):

```tsx
    expect(path).toMatch(/^\/home\/paul\/Projects\/\.conversations\/\d{4}-\d\d-\d\d \d{4} Calm\.md$/)
```

4. The first-run test (lines 235 and 251):

```tsx
test('the first /journal installs the helper packages and makes ./.conversations', async ($, on) => {
```

```tsx
  expect(ran).toContainEqual(['mkdir', '-p', '/home/paul/Projects/.conversations'])
```

Leave the `on('env.get', …)` handlers in place: they become unused but harmless.

- [ ] **Step 2: Run the tests to see them fail**

Run: `claude plugin test .`
Expected: FAIL in the guard, end-tool and first-run tests (paths still `/home/paul/Journal`, deny text still `~/Journal`).

- [ ] **Step 3: Change the mod**

`hooks/register.tsx:176`, replacing the HOME lookup:

```tsx
    journalDir = `${e.cwd}/.conversations`
```

`hooks/register.tsx:92`:

```tsx
// Makes ./.conversations and installs the helper's packages, once, on the first /journal.
```

`hooks/register.tsx:250`:

```tsx
    return { deny: 'During a journal session Claude can only read .conversations in this folder.' }
```

`hooks/lib/journalGuard.ts:19-20`:

```ts
// shortcut: spellings only, no symlink resolution; the model is the only
// caller here, so a link out of .conversations is not a threat worth stat calls.
```

`hooks/lib/prompts.ts:20-22` (keep the wrap at ~78 columns):

```ts
- Earlier journal entries are markdown files in .conversations in the
  current folder. When the user refers to something from before, or asks,
  search them with Grep and Glob and read them with Read. Do not load them
  otherwise. You have no other tools.
```

- [ ] **Step 4: Run all tests to see them pass**

Run: `bun run test`
Expected: PASS (the Bun unit tests and `claude plugin test .`). `hooks/lib/journalGuard.spec.ts` needs no change: it passes its own directory to `isAllowedTool`.

Then: `grep -n "~/Journal\|/Journal" hooks/register.tsx hooks/lib/journalGuard.ts hooks/lib/prompts.ts`
Expected: no output.

- [ ] **Step 5: Commit**

```bash
git add hooks/register.tsx hooks/register.test.tsx hooks/lib/journalGuard.ts hooks/lib/prompts.ts
git commit -m "feat: save entries to .conversations in the launch folder

Each /journal now writes to <cwd>/.conversations, made on first use,
and the guard lets Claude read only that folder. Entries already in
~/Journal stay there and are no longer read.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Update the README and the setup alias

**Files:**
- Modify: `README.md` (lines 4, 26, 68–76, 87–91, 126, 135, 223, 238, 258)
- Modify: `setup.sh:33-34`

**Interfaces:**
- Consumes: the behaviour from Task 1 (entries in `./.conversations`, deny text "Claude can only read .conversations in this folder").
- Produces: docs only.

- [ ] **Step 1: README edits**

Line 4:

```markdown
back. Each session is saved as a markdown entry in `.conversations/`, in
the folder you started Claude from.
```

(Line 3 stays: `A spoken journal in Claude Code. Type \`/journal\`, talk, and Claude talks`.)

Line 26:

```markdown
It saves `.conversations/2026-12-07 2130 Putting off the move.md`:
```

Lines 68–75 (the **Start** block and its first bullet):

````markdown
```bash
cd ~/notes && claude
```

Then type `/journal`.

- Entries go to `.conversations/` in that folder, made on the first
  `/journal`. Start Claude in the same folder next time, so Claude can
  search your earlier entries.
````

Line 90 (the alias):

```bash
alias journal='claude "/journal"'
```

and change the sentence before it to: `**Optional: a \`journal\` command.** It starts a session in the current folder. Add this to \`~/.bashrc\`:`

Line 126:

```markdown
- During a session Claude can only read `.conversations` in the current
  folder. Other tools are blocked.
```

Line 135 (mermaid node):

```text
    Journal[(".conversations/*.md")]
```

Line 223:

```markdown
- **Entries** are plain files in `.conversations/` in the folder you started
  Claude from, stored nowhere else.
```

Line 238 (troubleshooting row):

```markdown
| "Claude can only read .conversations" | A session is still running. Type `/journal end`. |
```

Line 258:

```markdown
- A symlink inside `.conversations` that points elsewhere is followed.
```

- [ ] **Step 2: setup.sh alias**

`setup.sh:33-34`:

```bash
# Starts a spoken journal session in the current folder.
alias journal='claude "/journal"'
```

- [ ] **Step 3: Verify**

Run: `grep -rn "~/Journal" README.md setup.sh hooks helper`
Expected: no output.

Run: `bash -n setup.sh`
Expected: no output (syntax OK).

Render check: the mermaid label is quoted, so `.` and `*` are safe.

- [ ] **Step 4: Commit**

```bash
git add README.md setup.sh
git commit -m "docs: describe entries in .conversations and a cwd alias

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Manual check (Done when)

Start Claude in a scratch folder, run `/journal`, say a sentence, then `/journal end`. Expect `./.conversations/<date> <time> <title>.md` to exist, and nothing new in `~/Journal`.
