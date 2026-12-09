# Rename /journal to /talk-back Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The slash command is `/talk-back`, the same as the plugin's name, and `/journal` is gone.

**Architecture:** A text rename. The mod registers and handles the command in `hooks/register.tsx`; user-facing strings in it and in `hooks/lib/mics.ts` name the command; `setup.sh` writes a shell alias that types it; the README documents it. No logic changes.

**Tech Stack:** Bun, TypeScript, the Claude Code mod API (`$.command.register`, `on('command.run', …)`), bash.

**Spec:** Taskwarrior task `ba6e5374-ca4c-40a9-86a2-5cec1c66307d` (its description and notes; read with `task rc.json.array=on ba6e5374-ca4c-40a9-86a2-5cec1c66307d export`).

## Global Constraints

- The command is `talk-back`; every user-facing `/journal` becomes `/talk-back`.
- Remove `/journal` completely, with no alias.
- The shell alias becomes `alias talk-back='(cd ~/Journal && claude "/talk-back")'`.
- Out of scope, leave unchanged: the `~/Journal` folder, the `end_journal_session` tool, internal names such as `journalGuard`, `JournalSession`, `journalDir` and the prompt section id `talk-back:journal`, and the dated files under `docs/superpowers`, `reports` and `research_notes`.
- Done when `grep -rn '/journal'` finds nothing outside `docs/superpowers`, `reports` and `research_notes`, and `bun run test` passes.

---

### Task 1: Rename the command in the mod

**Files:**
- Modify: `hooks/register.tsx` (lines 37, 47, 63, 69, 72, 82, 92, 178, 198, 201)
- Modify: `hooks/lib/mics.ts:27,34`
- Modify: `helper/mic.ts:3`, `helper/config.ts:5` (comments only)
- Test: `hooks/register.test.tsx`, `hooks/lib/mics.spec.ts:35`

**Interfaces:**
- Consumes: nothing.
- Produces: the command `talk-back`, with the same args as before (`''`, `end`, `mic`, `mic <n>`, `mic test`, `voice`, `voice <name>`).

Every change is one of two exact substitutions, so `sed` does it:
- `/journal` → `/talk-back` (case-sensitive, so `~/Journal` is untouched)
- `'journal'` → `'talk-back'` (with the quotes, so `'talk-back:journal'` and `journalDir` are untouched)

- [ ] **Step 1: Update the tests**

```bash
sed -i "s#/journal#/talk-back#g; s#'journal'#'talk-back'#g" hooks/register.test.tsx hooks/lib/mics.spec.ts
```

Check the result: `grep -n "journal" hooks/register.test.tsx hooks/lib/mics.spec.ts` should show no `/journal` and no `'journal'`. Line 23 now reads `expect(commands).toContain('talk-back')`, the `$.command.run` calls use `command: 'talk-back'`, line 140 submits `text: '/talk-back end', command: { name: 'talk-back', args: 'end' }`, line 143 checks `.not.toContain('/talk-back end')`, and `mics.spec.ts:35` expects `'Pick one with /talk-back mic <number>.'`.

- [ ] **Step 2: Run the tests to see them fail**

Run: `bun run test`
Expected: FAIL. `mics.spec.ts` fails on the `Pick one with …` line, and the register tests fail because `talk-back` isn't registered.

- [ ] **Step 3: Rename in the code**

```bash
sed -i "s#/journal#/talk-back#g; s#'journal'#'talk-back'#g" hooks/register.tsx hooks/lib/mics.ts helper/mic.ts helper/config.ts
```

Then check `hooks/register.tsx`:

```bash
grep -n "journal" hooks/register.tsx
```

Expected: lines 178–179 read

```ts
      name: 'talk-back', description: 'Start a spoken journal session (/talk-back end saves and stops; /talk-back mic picks the mic; /talk-back mic test records and plays back; /talk-back voice picks the voice)',
```

line 198 reads `on('command.run', { command: 'talk-back' }, async ($, e) => {`, and the only `journal` left are `journalGuard`, `journalDir`, `'talk-back:journal'`, `~/Journal`, and prose like "journal session".

- [ ] **Step 4: Run the tests to see them pass**

Run: `bun run test`
Expected: PASS, both the `bun test` suites and `claude plugin test .`.

- [ ] **Step 5: Commit**

```bash
git add hooks/register.tsx hooks/register.test.tsx hooks/lib/mics.ts hooks/lib/mics.spec.ts helper/mic.ts helper/config.ts
git commit -m "feat!: rename the /journal command to /talk-back

The command now matches the plugin's name. /journal is removed with
no alias.

BREAKING CHANGE: type /talk-back instead of /journal."
```

(End the message with the Co-Authored-By line from the session's attribution reminder.)

---

### Task 2: Rename the shell alias and the README

**Files:**
- Modify: `setup.sh:20,34,37`
- Modify: `README.md` (lines 3, 14, 73, 85, 87, 90, 106–109, 160, 177, 230, 234, 238, 305)

**Interfaces:**
- Consumes: the `/talk-back` command from Task 1.
- Produces: nothing code uses.

- [ ] **Step 1: Rename in setup.sh**

```bash
sed -i "s#/journal#/talk-back#g; s#^alias journal=#alias talk-back=#; s#'journal' command#'talk-back' command#" setup.sh
```

Lines 20, 34 and 37 now read:

```bash
need pw-dump "PipeWire, for /talk-back mic"
alias talk-back='(cd ~/Journal && claude "/talk-back")'
echo "  ✓ 'talk-back' command in ~/.bashrc (open a new terminal, or: source ~/.bashrc)"
```

The marked `# >>> talk-back >>>` block is deleted and rewritten on every run, so the old `journal` alias goes away on the next `./setup.sh`. Check the script still parses: `bash -n setup.sh` (no output).

- [ ] **Step 2: Rename in the README**

```bash
sed -i "s#/journal#/talk-back#g; s#^alias journal=#alias talk-back=#; s#a \`journal\` command#a \`talk-back\` command#" README.md
```

Line 87 now reads ``**Optional: a `talk-back` command.** Add this to `~/.bashrc`:`` and line 90 ``alias talk-back='(cd ~/Journal && claude "/talk-back")'``. The commands table (106–109), the troubleshooting rows (230, 234, 238) and line 305 now say `/talk-back`. Read the changed lines once (`git diff README.md`) to make sure each still reads well; "A spoken journal in Claude Code" on line 3 stays.

- [ ] **Step 3: Check the done-when grep and the tests**

```bash
grep -rn '/journal' . --exclude-dir=node_modules --exclude-dir=.git | grep -v 'docs/superpowers\|reports\|research_notes'
bun run test
```

Expected: the grep prints nothing; the tests PASS.

- [ ] **Step 4: Commit**

```bash
git add setup.sh README.md
git commit -m "feat(setup): rename the journal alias to talk-back

setup.sh's alias is now talk-back, and the README documents
/talk-back in place of /journal."
```

(End the message with the Co-Authored-By line from the session's attribution reminder.)
