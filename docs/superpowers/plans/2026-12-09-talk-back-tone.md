# /talk-back tone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user pick how the TTS voice sounds with `/talk-back tone [name]`, from three work tones and six journal tones.

**Architecture:** The mod keeps a name → instruction table beside the voice table in `hooks/register.tsx`, saves the pick in `$.store` under `tone`, and passes the instruction to the helper in `TALKBACK_INSTRUCTIONS`, exactly as `/talk-back voice` passes `TALKBACK_VOICE`. `loadConfig` in `helper/config.ts` reads it and falls back to today's warm instruction.

**Tech Stack:** Bun, TypeScript, `bun:test`, `claude plugin test` for the hook tests.

**Spec:** the notes on Taskwarrior task `e43e9209-a9a9-4656-9dbc-c1b85de39327` (`task rc.json.array=on e43e9209-a9a9-4656-9dbc-c1b85de39327 export`).

## Global Constraints

- Default tone is `warm`, instruction kept word for word: `Speak in a warm, gentle, unhurried tone.`
- A tone changes only the TTS instructions, not what Claude says or the journal system prompt.
- `/talk-back tone` lists the tones with ` ✓` on the chosen one; `/talk-back tone <name>` saves it in `$.store` and takes effect at the next `/talk-back`; an unknown name says so and lists them.
- The table lives on the mod side; the helper only reads `TALKBACK_INSTRUCTIONS`.
- Tone instructions, verbatim:
  - Journal: `warm` 'Speak in a warm, gentle, unhurried tone.'; `calm` 'Speak in a calm, relaxed, peaceful tone, slowly and evenly.'; `gentle` 'Speak gently and kindly, with tender, patient care.'; `quiet` 'Speak softly and slowly, in a hushed, soothing tone.'; `bright` 'Speak in a light, cheerful, friendly tone.'; `steady` 'Speak in a grounded, steady, reassuring tone.'
  - Work: `brisk` 'Speak clearly and efficiently, at a brisk, confident pace.'; `focused` 'Speak in a calm, neutral, measured tone, with even pacing.'; `coach` 'Speak in an upbeat, encouraging, energetic tone.'
- Out of scope: switching tone mid-session, per-folder tones, custom tones, changing Claude's replies or prompts.
- Commits: Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: The helper reads TALKBACK_INSTRUCTIONS

**Files:**
- Modify: `helper/config.ts`
- Test: `helper/config.spec.ts`

**Interfaces:**
- Produces: `loadConfig(env).instructions` = `env.TALKBACK_INSTRUCTIONS || 'Speak in a warm, gentle, unhurried tone.'`

- [ ] **Step 1: Write the failing test** — append to `helper/config.spec.ts` (the existing `'Qwen3-TTS as ryan by default'` test already covers the fallback with `{}`):

```ts
test('the tone instruction comes from TALKBACK_INSTRUCTIONS', () => {
  const instructions = 'Speak softly and slowly, in a hushed, soothing tone.'
  expect(loadConfig({ TALKBACK_INSTRUCTIONS: instructions }).instructions).toBe(instructions)
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `bun test helper/config.spec.ts`
Expected: the new test FAILs (gets the warm instruction); the default test passes.

- [ ] **Step 3: Implement** — in `helper/config.ts` replace the comment and the `instructions` value:

```ts
// The voice is /talk-back voice's pick, passed in TALKBACK_VOICE; ryan otherwise.
// The instruction is /talk-back tone's pick, passed in TALKBACK_INSTRUCTIONS; warm otherwise.
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  return {
    ttsUrl: 'http://127.0.0.1:8881/v1', model: 'qwen3-tts', voice: env.TALKBACK_VOICE || 'ryan',
    instructions: env.TALKBACK_INSTRUCTIONS || 'Speak in a warm, gentle, unhurried tone.',
    parakeetUrl: 'http://127.0.0.1:5092',
  }
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `bun test helper/config.spec.ts`
Expected: 3 pass, 0 fail.

- [ ] **Step 5: Commit**

```bash
git add helper/config.ts helper/config.spec.ts
git commit -m "feat(helper): read the TTS instruction from TALKBACK_INSTRUCTIONS"
```

---

### Task 2: /talk-back tone in the mod, and the README

**Files:**
- Modify: `hooks/register.tsx` (beside `VOICE_KEY`/`chooseVoice` ~lines 60-73; env ~line 128; command register ~lines 182-183; `command.run` ~line 210)
- Test: `hooks/register.test.tsx` (after the `/talk-back voice` test, ~line 233)
- Modify: `README.md` (Using it table ~line 115; Configuration **Voice:** paragraph ~lines 182-185)

**Interfaces:**
- Consumes: `TALKBACK_INSTRUCTIONS` read by `loadConfig` (Task 1).
- Produces: `TONE_KEY = 'tone'` in `$.store`; `chooseTone($, pick): Promise<string>`.

- [ ] **Step 1: Write the failing test** — add after the `/talk-back voice` test in `hooks/register.test.tsx`, reusing its `micHarness` and `TYPED`:

```tsx
test('/talk-back tone lists the tones, and a pick is kept and used', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  const list = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone' })).text
  expect(list).toContain('Journal: warm ✓, calm, gentle, quiet, bright, steady')
  expect(list).toContain('Work: brisk, focused, coach')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone Quiet' })).text).toContain('speak in the quiet tone')
  expect(store.get('tone')).toBe('quiet')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone' })).text).toContain('quiet ✓')
  const unknown = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone shouty' })).text
  expect(unknown).toContain('There is no tone shouty')
  expect(unknown).toContain('Work: brisk')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_INSTRUCTIONS: 'Speak softly and slowly, in a hushed, soothing tone.' })
})
```

- [ ] **Step 2: Run it to see it fail**

Run: `claude plugin test .`
Expected: the new tone test FAILs (`tone` falls through to another branch); the others pass.

- [ ] **Step 3: Add the table and `chooseTone`** — in `hooks/register.tsx`, directly after `chooseVoice`:

```tsx
const TONE_KEY = 'tone'
// TTS instructions only; Claude's words and prompts don't change. warm is the helper's default.
const JOURNAL_TONES: Record<string, string> = {
  warm: 'Speak in a warm, gentle, unhurried tone.',
  calm: 'Speak in a calm, relaxed, peaceful tone, slowly and evenly.',
  gentle: 'Speak gently and kindly, with tender, patient care.',
  quiet: 'Speak softly and slowly, in a hushed, soothing tone.',
  bright: 'Speak in a light, cheerful, friendly tone.',
  steady: 'Speak in a grounded, steady, reassuring tone.',
}
const WORK_TONES: Record<string, string> = {
  brisk: 'Speak clearly and efficiently, at a brisk, confident pace.',
  focused: 'Speak in a calm, neutral, measured tone, with even pacing.',
  coach: 'Speak in an upbeat, encouraging, energetic tone.',
}
const TONES = { ...JOURNAL_TONES, ...WORK_TONES }

// `/talk-back tone` shows the tones; `/talk-back tone <name>` picks one.
async function chooseTone($: EngineInterface, pick: string): Promise<string> {
  const chosen = ((await $.store.get(TONE_KEY)) as string | undefined) ?? 'warm'
  const name = pick.toLowerCase()
  if (Object.hasOwn(TONES, name)) {
    await $.store.set(TONE_KEY, name)
    return `talk-back will speak in the ${name} tone. It takes effect at the next /talk-back.`
  }
  const list = (tones: Record<string, string>) => Object.keys(tones).map(t => `${t}${t === chosen ? ' ✓' : ''}`).join(', ')
  return `${pick ? `There is no tone ${pick}. ` : ''}Journal: ${list(JOURNAL_TONES)}. Work: ${list(WORK_TONES)}. Pick one with /talk-back tone <name>.`
}
```

(`Object.hasOwn`, not `name in TONES`, so `tone constructor` is refused.)

- [ ] **Step 4: Pass the instruction to the helper** — after the two `voice` lines (~128-129):

```tsx
    const tone = (await $.store.get(TONE_KEY).catch(() => undefined)) as string | undefined
    if (tone && Object.hasOwn(TONES, tone)) Object.assign(env, { TALKBACK_INSTRUCTIONS: TONES[tone] })
```

- [ ] **Step 5: Route the verb and describe it** — in `command.run`, after the `voice` line:

```tsx
    if (verb === 'tone') return { text: await chooseTone($, pick) }
```

and in the `$.command.register` call:

```tsx
      name: 'talk-back', description: 'Start a spoken journal session (/talk-back end saves and stops; /talk-back mic picks the mic; /talk-back mic test records and plays back; /talk-back voice picks the voice; /talk-back tone picks the speaking tone)',
      argumentHint: '[end | mic [number | test] | voice [ryan | sohee] | tone [name]]',
```

- [ ] **Step 6: Run the tests**

Run: `bun run test`
Expected: all pass, including the new tone test and the existing voice test (its env stays `{ TALKBACK_VOICE: 'sohee' }` since no tone is stored).

- [ ] **Step 7: Document it** — in `README.md`, under the **Pick the voice** row of the Using it table add:

```markdown
| Pick the tone | `/talk-back tone` lists tones. `/talk-back tone quiet` picks one; the default is `warm`. Takes effect at the next `/talk-back`. |
```

and replace the Configuration sentence `Each sentence is sent with the instruction "Speak in a warm, gentle, unhurried tone." (in `helper/config.ts`).` with:

```markdown
Each sentence is sent with the instruction of the tone picked with
`/talk-back tone` (the table is in `hooks/register.tsx`). The tone changes
only how the voice sounds, not what Claude says.

| Tone | For | Instruction |
| --- | --- | --- |
| `warm` (default) | Journalling | Speak in a warm, gentle, unhurried tone. |
| `calm` | Settling a busy mind | Speak in a calm, relaxed, peaceful tone, slowly and evenly. |
| `gentle` | Tender or vulnerable topics | Speak gently and kindly, with tender, patient care. |
| `quiet` | Late-night wind-down | Speak softly and slowly, in a hushed, soothing tone. |
| `bright` | Morning pages, gratitude | Speak in a light, cheerful, friendly tone. |
| `steady` | Hard feelings, venting | Speak in a grounded, steady, reassuring tone. |
| `brisk` | Work: stand-ups, briefings | Speak clearly and efficiently, at a brisk, confident pace. |
| `focused` | Work: thinking a problem through | Speak in a calm, neutral, measured tone, with even pacing. |
| `coach` | Work: prepping a talk or hard conversation | Speak in an upbeat, encouraging, energetic tone. |
```

- [ ] **Step 8: Commit**

```bash
git add hooks/register.tsx hooks/register.test.tsx README.md
git commit -m "feat: add /talk-back tone to pick a speaking tone"
```

- [ ] **Step 9: Live check (manual, needs the user)** — ask the user to run `/talk-back tone brisk`, `/talk-back`, say a sentence that gets a reply, `/talk-back end`; then the same with `quiet`. Done when the two replies sound audibly different. Report what they say; don't claim it from tests.
