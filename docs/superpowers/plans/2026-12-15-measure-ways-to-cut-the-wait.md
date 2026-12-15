# Measure Ways to Cut the Wait Before a Reply Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Measure, on the same recorded journal audio, how much each of four fixes shortens the wait between the user finishing and Claude's reply starting, and how often each one cuts the user off. Then write a report that recommends which fixes to ship.

**Architecture:** Two measurement-only additions land on main first: a pause log and an opt-in session recorder (`/talk-back record on`). With them the user records ordinary sessions. Everything else stays on the task branch. An offline replay (`bench/replay.ts`) runs Silero, Parakeet and a TypeScript port of Smart Turn v3.2 over each recorded turn. It writes one row per pause, and pure policy functions score every variant on those rows. That gives each variant's wait at real turn ends and its cut-offs at mid-turn pauses. Idea (d), keep listening while Claude thinks, is prototyped in the helper and session and checked end to end through `TALKBACK_MIC_PCM`. Two small scripts measure the remaining waits: the latency log's stage gaps, and Claude's time to first text.

**Tech Stack:** Bun + TypeScript, `bun:test`, onnxruntime-node 1.31.1 (already a dependency), Silero VAD (in `models/`), the Parakeet container on :5092, the Qwen3-TTS container on :8881 (synthetic audio only), and Python through `uv run --with` for the one-off Smart Turn reference check only.

**Spec:** Taskwarrior task `926e4c43-aa0e-4128-b22f-80f1caf1cc71`. Its description and annotations are the spec: `task rc.json.array=on 926e4c43-aa0e-4128-b22f-80f1caf1cc71 export`. Background: `docs/research/reports/Local voice latency and expression.md` and its notes in `docs/research/research_notes/Local voice latency and expression/turn_detection.md`.

## Global Constraints

- Measure and report: prototypes stay on the task branch, and nothing merges until the user picks. **Only exception (user's decision, 2026-12-15):** Tasks 1–2 (pause log and recorder) land on main early at Checkpoint A, so ordinary sessions can be recorded.
- Keep listening while Claude thinks. Words added after a send go into the transcript and are sent as the next message (no cancel-and-resend).
- The fallback wait for unclear endings starts at 6 s. It is tuned from the pause log, not picked up front. `REPLY_AFTER_SILENCE_MS` stays 6000 in runtime code.
- Out of scope: streaming STT, cancelling a Claude turn in flight, cloud turn detectors, merging prototypes before the user picks.
- Recordings go to `~/.cache/talk-back/recordings` (user's decision), only while `/talk-back record on` is set. Files are 0600 and the folder is 0700.
- **No user words or audio in the repo.** Recordings, `pauses.log` and replay rows (which hold transcripts) stay in `~/.cache/talk-back/`. Notes and the report hold only aggregate numbers, and quote no transcript text.
- The report goes to `docs/research/reports/Cutting the wait before a reply.md`, with notes in `docs/research/research_notes/Cutting the wait before a reply/` (project CLAUDE.md).
- No new npm dependencies. Python is used only for the reference check, never as a repo dependency.
- Tests: `bun test ./helper ./hooks/lib ./shared ./bench`. Live tests run only with `TALKBACK_LIVE=1` and need both containers running. Run `claude plugin test .` when `hooks/` changes.
- Commits: Conventional Commits, scope `helper`, `voice`, `bench` or `research`, subject at most 72 characters, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## File Structure

| File | Status | Responsibility |
|---|---|---|
| `helper/latency.ts` | modify | export `CACHE_DIR`, which the pause log and recorder share |
| `helper/pauses.ts` | create | `Pauses`: finds the silences in a listening turn and how each ended; `PAUSE_LOG` |
| `helper/recorder.ts` | create | `Recorder`: appends mic frames (s16le) and mod/helper messages (JSONL with the frame index) |
| `helper/config.ts` | modify | `record` from `TALKBACK_RECORD` |
| `helper/main.ts` | modify | wires the pause log, the recorder and (Task 7) the `thinking` mode |
| `helper/segmenter.ts` | modify | export `concat`; add `Segmenter.flush()` (Task 7) |
| `helper/smartTurn.ts` | create | Whisper log-mel features plus the Smart Turn v3.2 ONNX session |
| `helper/fixtures/` | create | the Python reference script and its feature/probability fixtures |
| `models/smart-turn-v3.2-cpu.onnx` | add | 8 MB model, BSD-2-Clause |
| `hooks/settings.ts`, `hooks/register.tsx` | modify | `/talk-back record on\|off`, passed as `TALKBACK_RECORD=true` |
| `hooks/lib/turnRule.ts` | modify | `endsUnfinished` (idea b) |
| `hooks/lib/session.ts` | modify | sends words heard while Claude thought once the reply ends (Task 7) |
| `bench/recording.ts` | create | loads a recording and splits it into turns (`windowsOf`) |
| `bench/fakeRecording.ts` | create | a TTS-voiced scripted recording, to develop on before real ones exist |
| `bench/policies.ts` | create | `Row`, the variants as pure `Policy` functions, `evaluate`, pause-length stats |
| `bench/replay.ts` | create | CLI: `rows` (recording → rows in the cache) and `report` (markdown tables) |
| `bench/latencyStats.ts` | create | latency.log → median/p90 of each stage gap |
| `bench/ttft.ts` | create | Claude's time to first text under prompt and effort variants |
| `package.json`, `tsconfig.helper.json` | modify | add `./bench` to tests and type checking |

The runtime code goes in `helper/`, and the measurement tools that run beside it go in `bench/`.

---

### Task 1: Pause log

Each pause inside the user's turn becomes one JSON line in `~/.cache/talk-back/pauses.log`: when it started, how long it lasted, whether the user resumed or the turn was sent in it, and the text heard so far. This is the tuning data for the fallback wait.

**Files:**
- Modify: `helper/latency.ts:47`
- Create: `helper/pauses.ts`
- Create: `helper/pauses.spec.ts`
- Modify: `helper/main.ts`

**Interfaces:**
- Produces: `CACHE_DIR: string` (latency.ts); `type Pause = { startMs: number; ms: number; end: 'resumed' | 'sent' }`; `MIN_PAUSE_MS = 300`; `PAUSE_LOG: string`; `class Pauses { listen(): void; frame(isSpeech: boolean): Pause | null; sent(): Pause | null }`. `startMs` counts from the turn's `listen`.

- [ ] **Step 1: Write the failing test**

`helper/pauses.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { Pauses } from './pauses.ts'

// s: a speech frame, .: a silent one; a frame is 32 ms, so a 300 ms pause needs 10 frames.
const run = (p: Pauses, frames: string) => [...frames].map(c => p.frame(c === 's')).filter(Boolean)

test('a silence after speech is a pause once speech resumes; breaths and leading silence are not', () => {
  const p = new Pauses()
  // frames 0–2 silent (before speech), 3–4 speech, 5–9 a breath, 10 speech, 11–20 a pause, 21 speech
  expect(run(p, '...ss.....s..........s')).toEqual([{ startMs: 11 * 32, ms: 320, end: 'resumed' }])
})

test('the silence a turn is sent in ends as sent, and the next turn starts afresh', () => {
  const p = new Pauses()
  run(p, 'ss' + '.'.repeat(20))
  expect(p.sent()).toEqual({ startMs: 64, ms: 640, end: 'sent' })
  expect(p.sent()).toBeNull() // nothing said since
  p.listen()
  expect(run(p, 's' + '.'.repeat(12) + 's')).toEqual([{ startMs: 32, ms: 384, end: 'resumed' }])
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `bun test helper/pauses.spec.ts`
Expected: FAIL, `Cannot find module './pauses.ts'`.

- [ ] **Step 3: Implement**

In `helper/latency.ts`, replace line 47:

```ts
export const CACHE_DIR = `${process.env.XDG_CACHE_HOME || `${homedir()}/.cache`}/talk-back`
export const LATENCY_LOG = `${CACHE_DIR}/latency.log`
```

`helper/pauses.ts`:

```ts
import { FRAME_MS } from './frames.ts'
import { CACHE_DIR } from './latency.ts'

// A silence inside the user's turn: when it started (ms since listen), how long, how it ended.
export type Pause = { startMs: number; ms: number; end: 'resumed' | 'sent' }

// Shorter silences are breaths between words, not pauses.
export const MIN_PAUSE_MS = 300

export const PAUSE_LOG = `${CACHE_DIR}/pauses.log`

// The silences in one listening turn, from each frame's VAD verdict.
export class Pauses {
  private frames = 0 // since listen
  private silent = 0 // frames in the current silence
  private hasSpoken = false

  listen(): void { this.frames = 0; this.silent = 0; this.hasSpoken = false }

  // The pause this frame's speech ended, if long enough.
  frame(isSpeech: boolean): Pause | null {
    let done: Pause | null = null
    if (isSpeech) {
      if (this.hasSpoken) done = this.pause('resumed')
      this.hasSpoken = true
      this.silent = 0
    } else if (this.hasSpoken) this.silent++
    this.frames++
    return done
  }

  // The turn was sent: the pause it was sent in, if any. The next turn starts empty.
  sent(): Pause | null {
    const done = this.hasSpoken ? this.pause('sent') : null
    this.listen()
    return done
  }

  private pause(end: Pause['end']): Pause | null {
    const ms = this.silent * FRAME_MS
    return ms < MIN_PAUSE_MS ? null : { startMs: (this.frames - this.silent) * FRAME_MS, ms, end }
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `bun test helper/pauses.spec.ts helper/latency.spec.ts`
Expected: PASS.

- [ ] **Step 5: Wire it into the helper**

In `helper/main.ts`:

1. Add the import: `import { PAUSE_LOG, type Pause, Pauses } from './pauses.ts'`.
2. After `let hasSpoken = false`, add:

```ts
const pauses = new Pauses()
let heardText: string[] = [] // this turn's segments, for the pause log

// One JSON line per pause in the user's turn: tuning data for ending turns on real speech.
function logPause(p: Pause | null) {
  if (p) logLatency(`${JSON.stringify({ at: new Date().toISOString(), ...p, text: heardText.join(' ') })}\n`, PAUSE_LOG)
}
```

3. In `heardSegment`, replace `if (text) emit({ type: 'segment', text })` with:

```ts
    if (text) { heardText.push(text); emit({ type: 'segment', text }) }
```

4. In `runMic`, inside `if (mode === 'listening') {`, add as its first line:

```ts
      logPause(pauses.frame(p >= LISTEN.threshold))
```

5. In the command loop, change the `listen` branch to also run `pauses.listen(); heardText = []`. Change the `pause` branch to:

```ts
  else if (cmd?.type === 'pause') { latency.mark('asked'); if (mode === 'listening') { logPause(pauses.sent()); mode = 'paused' } } // never cut the stop check
```

- [ ] **Step 6: Run all tests**

Run: `bun test ./helper ./hooks/lib ./shared`
Expected: PASS (live tests skipped).

- [ ] **Step 7: Commit**

```bash
git add helper/latency.ts helper/pauses.ts helper/pauses.spec.ts helper/main.ts
git commit -m "feat(helper): log each pause in the user's turn" -m "One JSON line per pause in ~/.cache/talk-back/pauses.log: its start,
length, whether the user resumed or the turn was sent, and the text
heard so far. Real journal pauses become the data the fallback wait
is tuned on.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Opt-in session recorder and `/talk-back record on|off`

With recording on, the helper appends every mic frame of the session (all modes) to a raw PCM file. It writes every mod and helper message, tagged with the frame index it came at, to a JSONL file beside it. That is enough to replay any turn offline.

**Files:**
- Create: `helper/recorder.ts`, `helper/recorder.spec.ts`
- Modify: `helper/config.ts`, `helper/config.spec.ts`, `helper/main.ts`
- Modify: `hooks/settings.ts`, `hooks/register.tsx`, `hooks/register.test.tsx`

**Interfaces:**
- Consumes: `CACHE_DIR` (Task 1).
- Produces: `RECORDINGS: string`; `class Recorder { constructor(dir?: string, now?: Date); frame(f: Float32Array): void; event(e: object): void }`. Files are `<dir>/<ISO time with : and . as ->.pcm` and `.events.jsonl`. Each event line is `{"frame": n, "from": "mod" | "helper", ...message}`. `Config.record: boolean`. `chooseRecord($, pick): Promise<string>`.

- [ ] **Step 1: Write the failing tests**

`helper/recorder.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { stat } from 'node:fs/promises'
import { Recorder } from './recorder.ts'

test('frames go to raw s16le and messages to JSON lines tagged with their frame, private to the user', async () => {
  const dir = `${process.env.TMPDIR ?? '/tmp'}/talk-back-rec-${process.pid}`
  const r = new Recorder(dir, new Date(Date.UTC(2026, 11, 15, 9, 30)))
  r.event({ from: 'mod', type: 'listen' })
  r.frame(Float32Array.from([0, 0.5, -1]))
  r.frame(Float32Array.from([0.25, 0, 0]))
  r.event({ from: 'helper', type: 'segment', text: 'Hi.' })
  const stem = `${dir}/2026-12-15T09-30-00-000Z`
  expect([...new Int16Array(await Bun.file(`${stem}.pcm`).arrayBuffer())]).toEqual([0, 16384, -32768, 8192, 0, 0])
  expect(await Bun.file(`${stem}.events.jsonl`).text()).toBe(
    '{"frame":0,"from":"mod","type":"listen"}\n{"frame":2,"from":"helper","type":"segment","text":"Hi."}\n',
  )
  expect((await stat(`${stem}.pcm`)).mode & 0o777).toBe(0o600)
  await Bun.$`rm -rf ${dir}`
})

test('a failed write is dropped, never thrown', () => {
  const r = new Recorder('/proc/nope')
  expect(() => { r.frame(new Float32Array(4)); r.event({ type: 'x' }) }).not.toThrow()
})
```

In `helper/config.spec.ts`, add `record: false` to the default object (after `beeps: false`). Then add:

```ts
test('recording comes from TALKBACK_RECORD', () => {
  expect(loadConfig({ TALKBACK_RECORD: 'true' }).record).toBe(true)
})
```

In `hooks/register.test.tsx`, after the ramble test, add:

```ts
test('/talk-back record shows and sets recording, and the helper gets it', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record' })).text).toContain('Recording is off')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record on' })).text).toContain('Recording is on.')
  expect(store.get('record')).toBe('on')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record maybe' })).text).toContain('There is no record setting maybe')
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_RECORD: 'true' })
})
```

- [ ] **Step 2: Run them to verify they fail**

Run: `bun test helper/recorder.spec.ts helper/config.spec.ts && claude plugin test .`
Expected: FAIL: the module is missing, `record` is undefined, and `/talk-back record` is unknown.

- [ ] **Step 3: Implement the recorder and config**

`helper/recorder.ts`:

```ts
import { appendFileSync, mkdirSync } from 'node:fs'
import { CACHE_DIR } from './latency.ts'

export const RECORDINGS = `${CACHE_DIR}/recordings`

// A session's mic as raw 16 kHz mono s16le, and every message between mod and
// helper tagged with the frame it came at, so turns can be replayed offline.
// Private journal audio: the files are the user's alone (0600 in a 0700 folder).
export class Recorder {
  private frames = 0
  private pcm: string
  private events: string

  constructor(dir = RECORDINGS, now = new Date()) {
    const stem = `${dir}/${now.toISOString().replace(/[:.]/g, '-')}`
    this.pcm = `${stem}.pcm`
    this.events = `${stem}.events.jsonl`
    try { mkdirSync(dir, { recursive: true, mode: 0o700 }) } catch {}
  }

  frame(f: Float32Array): void {
    const s16 = Int16Array.from(f, x => Math.max(-32768, Math.min(32767, Math.round(x * 32768))))
    this.append(this.pcm, new Uint8Array(s16.buffer))
    this.frames++
  }

  event(e: object): void {
    this.append(this.events, `${JSON.stringify({ frame: this.frames, ...e })}\n`)
  }

  // Recording never breaks a session: a failed write is dropped.
  private append(path: string, data: string | Uint8Array): void {
    try { appendFileSync(path, data, { mode: 0o600 }) } catch {}
  }
}
```

In `helper/config.ts`, add `record?: boolean // /talk-back record on: save the session's mic and messages` to `Config`. Add `record: env.TALKBACK_RECORD === 'true',` after `beeps` in `loadConfig`.

- [ ] **Step 4: Wire it into the helper**

In `helper/main.ts`, add `import { Recorder } from './recorder.ts'`. Move `const config = loadConfig()` above `emit`, and replace `emit` with:

```ts
const config = loadConfig()
// /talk-back record on: the whole session's mic and messages, for replaying offline.
const recorder = config.record ? new Recorder() : undefined
const emit = (msg: HelperToMod) => {
  recorder?.event({ from: 'helper', ...msg })
  process.stdout.write(encodeLine(msg))
}
```

In `runMic`, make the first line of the loop body `recorder?.frame(frame)`. In the command loop, after `const cmd = parseModLine(line)`, add `if (cmd) recorder?.event({ from: 'mod', ...cmd })`.

- [ ] **Step 5: Add the setting**

In `hooks/settings.ts`, after `chooseDebug`:

```ts
const RECORD_KEY = 'record' // 'on' saves each session's mic and messages for replaying; unset is off

// `/talk-back record` shows whether sessions are recorded; `/talk-back record on|off` sets it.
export async function chooseRecord($: EngineInterface, pick: string): Promise<string> {
  const name = pick.toLowerCase()
  if (name === 'on' || name === 'off') {
    await $.store.set(RECORD_KEY, name)
    return `Recording is ${name}. It takes effect at the next /talk-back.`
  }
  const state = (await stored($, RECORD_KEY)) === 'on' ? 'on' : 'off'
  return `${pick ? `There is no record setting ${pick}. ` : ''}Recording is ${state}: when on, each session's mic audio and events are saved in ~/.cache/talk-back/recordings, to replay offline. Set it with /talk-back record on|off.`
}
```

In `helperEnv`, before `return env`:

```ts
  if ((await stored($, RECORD_KEY).catch(() => undefined)) === 'on') env.TALKBACK_RECORD = 'true'
```

Update the comment above `helperEnv` to read "the chosen mic, voice, tone, paragraph pause, debug and recording".

In `hooks/register.tsx`:
- import `chooseRecord` from `./settings.ts`;
- after `if (verb === 'debug') …` add `if (verb === 'record') return { text: await chooseRecord($, pick) }`;
- in the command `description`, after the debug clause, add `; /talk-back record on|off saves session audio to replay`;
- in `argumentHint`, after `debug [true | false] |`, add ` record [on | off] |`.

- [ ] **Step 6: Run all tests**

Run: `bun test ./helper ./hooks/lib ./shared && claude plugin test .`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add helper/recorder.ts helper/recorder.spec.ts helper/config.ts helper/config.spec.ts helper/main.ts hooks/settings.ts hooks/register.tsx hooks/register.test.tsx
git commit -m "feat(voice): add /talk-back record to save session audio" -m "When on, the helper appends the session's mic as 16 kHz s16le and
every mod and helper message, tagged with its frame, to
~/.cache/talk-back/recordings. Turn-ending variants can then be
compared offline on the same real audio. Off by default; files are
private to the user.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Checkpoint A: land the recorder and start recording (user)

The user decided that Tasks 1–2 land on main before the rest. Merging and pushing are outward-facing, so **ask first**: "Tasks 1–2 pass. May I fast-forward main to this branch (the plan, the pause log and the recorder) and push it to origin?"

After a yes:

```bash
git -C /home/paul/Projects/talk-back status --short --branch   # expect only "## main...origin/main"
git -C /home/paul/Projects/talk-back merge --ff-only task/docs-measure-ways-to-cut-the-wait-926e4c43
git -C /home/paul/Projects/talk-back push origin main
```

If the fast-forward fails because main has moved, run `git rebase main` in the worktree. The branch holds only this plan's commits. Rerun `bun test ./helper ./hooks/lib ./shared && claude plugin test .`, then try again.

Then tell the user:
1. Refresh the installed talk-back plugin from main as usual, then run `/talk-back record on`.
2. Journal normally for at least three sessions, about 10 minutes or more each. Say "I'm done" only when you mean it, and avoid ramble mode, which the replay does not model.
3. Say when the recordings exist. Task 9 waits for them; Tasks 3–8 do not.

---

### Task 3: Recording reader, synthetic recording, bench wiring

**Files:**
- Create: `bench/recording.ts`, `bench/recording.spec.ts`, `bench/fakeRecording.ts`
- Modify: `package.json` (the test script), `tsconfig.helper.json` (`include`)

**Interfaces:**
- Consumes: `FrameSplitter` (helper/frames.ts), `asksQuestion` (hooks/lib/turnRule.ts), `RECORDINGS` (Task 2), `synthesize` and `loadConfig`.
- Produces: `type Event = { frame: number; from: 'mod' | 'helper'; type: string; text?: string }`; `type Window = { start: number; end: number; answering: boolean; thinkEnd?: number }` (frame indices: `start` is the `listen`, `end` is the `pause` that sent the turn, and `thinkEnd` is the helper's `speaking` after it); `type Recording = { name: string; frames: Float32Array[]; windows: Window[] }`; `windowsOf(events: Event[]): Window[]`; `loadRecording(pcmPath: string): Promise<Recording>`.

- [ ] **Step 1: Write the failing test**

`bench/recording.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { type Event, windowsOf } from './recording.ts'

test('a turn runs from listen to the pause that sent it, knowing whether Claude had asked', () => {
  const events: Event[] = [
    { frame: 0, from: 'mod', type: 'say', text: 'Hi. ' },
    { frame: 1, from: 'mod', type: 'speak', text: 'What is up?' },
    { frame: 2, from: 'helper', type: 'speaking' }, // the greeting: no turn yet
    { frame: 5, from: 'mod', type: 'listen' },
    { frame: 40, from: 'helper', type: 'segment', text: 'Work.' },
    { frame: 50, from: 'mod', type: 'pause' },
    { frame: 80, from: 'helper', type: 'speaking' },
    { frame: 90, from: 'mod', type: 'speak', text: 'I see.' },
    { frame: 120, from: 'mod', type: 'listen' },
    { frame: 200, from: 'mod', type: 'exit' }, // never sent: not a turn
  ]
  expect(windowsOf(events)).toEqual([{ start: 5, end: 50, answering: true, thinkEnd: 80 }])
})
```

- [ ] **Step 2: Wire `bench` into tests and run to verify it fails**

In `package.json`, change the test script to `"bun test ./helper ./hooks/lib ./shared ./bench && claude plugin test ."`. In `tsconfig.helper.json`, set `"include": ["helper", "hooks/lib", "shared", "bench"]`.

Run: `bun test bench/recording.spec.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

`bench/recording.ts`:

```ts
import { basename } from 'node:path'
import { FrameSplitter } from '../helper/frames.ts'
import { asksQuestion } from '../hooks/lib/turnRule.ts'

export type Event = { frame: number; from: 'mod' | 'helper'; type: string; text?: string }
// One listening turn, in frames: from `listen` to the `pause` that sent it, then
// Claude thinking until the helper starts `speaking`.
export type Window = { start: number; end: number; answering: boolean; thinkEnd?: number }
export type Recording = { name: string; frames: Float32Array[]; windows: Window[] }

export function windowsOf(events: Event[]): Window[] {
  const out: Window[] = []
  let reply = '' // Claude's reply before the next listen
  let start: number | undefined
  let answering = false
  for (const e of events) {
    if (e.from === 'helper') {
      const last = out.at(-1)
      if (e.type === 'speaking' && last && last.thinkEnd === undefined) last.thinkEnd = e.frame
    } else if (e.type === 'say' || e.type === 'speak') reply += e.text ?? ''
    else if (e.type === 'listen') { start = e.frame; answering = asksQuestion(reply); reply = '' }
    else if (e.type === 'pause' && start !== undefined) { out.push({ start, end: e.frame, answering }); start = undefined }
  }
  return out
}

// A recording made by /talk-back record: <name>.pcm and <name>.events.jsonl.
export async function loadRecording(pcmPath: string): Promise<Recording> {
  const frames = new FrameSplitter().push(new Uint8Array(await Bun.file(pcmPath).arrayBuffer()))
  const lines = (await Bun.file(pcmPath.replace(/\.pcm$/, '.events.jsonl')).text()).split('\n').filter(Boolean)
  return { name: basename(pcmPath, '.pcm'), frames, windows: windowsOf(lines.map(l => JSON.parse(l) as Event)) }
}
```

`bench/fakeRecording.ts`. The turns are scripted so the synthetic recording holds a mid-turn question, a trailing "and" and a 2.5 s reflective pause:

```ts
// bun bench/fakeRecording.ts — writes ~/.cache/talk-back/recordings/synthetic.{pcm,events.jsonl}:
// scripted turns voiced by the TTS, to build the replay on before real sessions
// exist. Needs the Qwen3-TTS server. Not the user's words.
import { mkdirSync } from 'node:fs'
import { loadConfig } from '../helper/config.ts'
import { FRAME } from '../helper/frames.ts'
import { RECORDINGS } from '../helper/recorder.ts'
import { synthesize } from '../helper/speaker.ts'

// Claude's reply before each turn; what the user says, with pauses in seconds;
// and how long after the last words today's rules sent the turn.
const TURNS: { reply: string; parts: (string | number)[]; sentAfter: number }[] = [
  { reply: 'Hi. What is on your mind tonight?', parts: ['Today was a long day.', 1.2, 'I kept thinking about the meeting, and', 2.5, 'it just would not leave me alone.'], sentAfter: 6 },
  { reply: 'That sounds draining. What stayed with you most?', parts: ['Why do I keep doing that?', 1.5, 'I suppose because I want them to like me.'], sentAfter: 6 },
  { reply: 'That makes sense.', parts: ['What do you think?'], sentAfter: 2.1 },
]

const pcm: number[] = []
const events: object[] = []
const mark = (from: string, type: string, text?: string) =>
  events.push({ frame: Math.floor(pcm.length / FRAME), from, type, ...(text ? { text } : {}) })
const silence = (s: number) => { for (let i = 0; i < s * 16000; i++) pcm.push(0) }

async function say(text: string) {
  const r = await synthesize(text, loadConfig(), AbortSignal.timeout(60_000))
  const pcm24 = new Int16Array(await r.arrayBuffer())
  for (let i = 0; i < Math.floor(pcm24.length * 2 / 3); i++) pcm.push(pcm24[Math.floor(i * 1.5)]) // 24 → 16 kHz
}

for (const t of TURNS) {
  mark('mod', 'speak', t.reply)
  silence(1)
  mark('mod', 'listen')
  silence(0.5)
  for (const part of t.parts) typeof part === 'number' ? silence(part) : await say(part)
  silence(t.sentAfter)
  mark('mod', 'pause')
  silence(2)
  mark('helper', 'speaking')
  silence(1)
}
mkdirSync(RECORDINGS, { recursive: true, mode: 0o700 })
await Bun.write(`${RECORDINGS}/synthetic.pcm`, new Uint8Array(Int16Array.from(pcm).buffer))
await Bun.write(`${RECORDINGS}/synthetic.events.jsonl`, events.map(e => JSON.stringify(e)).join('\n') + '\n')
console.log(`synthetic: ${(pcm.length / 16000).toFixed(1)} s, ${TURNS.length} turns`)
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `bun test ./bench`
Expected: PASS.

- [ ] **Step 5: Make the synthetic recording**

Run: `docker start qwen3-tts parakeet; sleep 20; bun bench/fakeRecording.ts && bun -e "const {loadRecording}=await import('./bench/recording.ts'); const r=await loadRecording(process.env.HOME+'/.cache/talk-back/recordings/synthetic.pcm'); console.log(r.windows)"`
Expected: `synthetic: ~40 s, 3 turns`, then three windows, the first and second with `answering: true` and the third with `answering: false`.

- [ ] **Step 6: Commit**

```bash
git add bench/recording.ts bench/recording.spec.ts bench/fakeRecording.ts package.json tsconfig.helper.json
git commit -m "feat(bench): read recorded sessions as turns" -m "windowsOf splits a recording's events into listening turns, each
ending at the pause that sent it, with whether Claude had just asked
something. A TTS-voiced synthetic recording gives the replay audio
before real sessions are recorded.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Smart Turn v3.2 in TypeScript, checked against the Python reference

Smart Turn takes Whisper log-mel features of the turn's last 8 s. No TypeScript port exists. If the features are wrong, accuracy degrades silently, so the port must match the Python reference.

**Files:**
- Add: `models/smart-turn-v3.2-cpu.onnx`
- Create: `helper/smartTurn.ts`, `helper/smartTurn.spec.ts`
- Create: `helper/fixtures/smart_turn_ref.py`, `helper/fixtures/smart-turn-long.f32`, `helper/fixtures/smart-turn-short.f32`, `helper/fixtures/smart-turn-ref.json`

**Interfaces:**
- Produces: `melFeatures(audio: Float32Array): Float32Array` (80 × 800, mel-major); `class SmartTurn { static create(modelPath?: string): Promise<SmartTurn>; score(audio: Float32Array): Promise<number> }`. `score` is the probability (0–1) that the turn is finished, given the turn's 16 kHz audio so far.

- [ ] **Step 1: Get the model and check its input and output names**

```bash
curl -s https://huggingface.co/api/models/pipecat-ai/smart-turn-v3 | grep -o '"rfilename":"[^"]*onnx"'
curl -fL -o models/smart-turn-v3.2-cpu.onnx https://huggingface.co/pipecat-ai/smart-turn-v3/resolve/main/smart-turn-v3.2-cpu.onnx
bun -e "const ort=await import('onnxruntime-node'); const s=await ort.InferenceSession.create('models/smart-turn-v3.2-cpu.onnx'); console.log(s.inputNames, s.outputNames)"
```

Expected: the listing names `smart-turn-v3.2-cpu.onnx`; the file is about 8 MB; the inputs are `[ "input_features" ]`. If the file name or input name differs, use the real one everywhere below.

- [ ] **Step 2: Write the reference script, compare it with upstream, and make the fixtures**

Fetch upstream's `inference.py` into an empty folder and read its `predict_endpoint`:

```bash
REF=$(mktemp -d) && curl -fsSL https://raw.githubusercontent.com/pipecat-ai/smart-turn/main/inference.py -o "$REF/inference.py" && sed -n '/def truncate/,/return {/p' "$REF/inference.py"
```

`helper/fixtures/smart_turn_ref.py`. Its `features()` must match upstream's `predict_endpoint` preprocessing line for line. If upstream pads, truncates or normalises differently from the code below, change this copy to match upstream:

```python
# Reference Smart Turn v3.2 preprocessing and inference, copied from
# https://github.com/pipecat-ai/smart-turn/blob/main/inference.py (predict_endpoint).
# Writes the fixtures helper/smartTurn.spec.ts checks the TypeScript port against.
# usage: smart_turn_ref.py <model.onnx> <fixtures dir> [turn.pcm ...]
import json
import sys

import numpy as np
import onnxruntime as ort
from transformers import WhisperFeatureExtractor

model, out_dir, extra = sys.argv[1], sys.argv[2], sys.argv[3:]
fe = WhisperFeatureExtractor(chunk_length=8)
so = ort.SessionOptions()
so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
so.inter_op_num_threads = 1
so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
session = ort.InferenceSession(model, sess_options=so)


def features(audio):
    audio = audio[-8 * 16000:]
    inputs = fe(audio, sampling_rate=16000, return_tensors="np", padding="max_length",
                max_length=8 * 16000, truncation=True, do_normalize=True)
    return np.expand_dims(inputs.input_features.squeeze(0).astype(np.float32), 0)


def score(f):
    return float(session.run(None, {"input_features": f})[0].flatten()[0])


def signal(seconds):  # the same formula as smartTurn.spec.ts
    t = np.arange(int(seconds * 16000)) / 16000
    return (0.3 * np.sin(2 * np.pi * (220 + 300 * t) * t) + 0.1 * np.sin(2 * np.pi * 1234 * t)).astype(np.float32)


if extra:  # score recorded turns (s16le 16 kHz) to cross-check the port on speech
    print(json.dumps({p: score(features(np.fromfile(p, dtype="<i2").astype(np.float32) / 32768)) for p in extra}))
else:
    out = {}
    for name, seconds in [("long", 10), ("short", 3)]:  # long: truncated to 8 s; short: padded
        f = features(signal(seconds))
        f.tofile(f"{out_dir}/smart-turn-{name}.f32")
        out[name] = score(f)
    print(json.dumps(out))
```

Run: `uv run --no-project --with transformers --with onnxruntime --with numpy python -I helper/fixtures/smart_turn_ref.py models/smart-turn-v3.2-cpu.onnx helper/fixtures > helper/fixtures/smart-turn-ref.json && cat helper/fixtures/smart-turn-ref.json && ls -l helper/fixtures`
Expected: JSON such as `{"long": 0.xx, "short": 0.xx}` and two 256,000-byte `.f32` files.

- [ ] **Step 3: Write the failing test**

`helper/smartTurn.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { melFeatures, SmartTurn } from './smartTurn.ts'

const ref = await Bun.file(`${import.meta.dir}/fixtures/smart-turn-ref.json`).json()
// The reference script's test signal: a chirp and a tone, no randomness.
const signal = (seconds: number) => Float32Array.from({ length: seconds * 16000 }, (_, i) => {
  const t = i / 16000
  return 0.3 * Math.sin(2 * Math.PI * (220 + 300 * t) * t) + 0.1 * Math.sin(2 * Math.PI * 1234 * t)
})

test.each([['long', 10], ['short', 3]] as const)('%s audio: the features and score match the Python reference', async (name, seconds) => {
  const want = new Float32Array(await Bun.file(`${import.meta.dir}/fixtures/smart-turn-${name}.f32`).arrayBuffer())
  const got = melFeatures(signal(seconds))
  expect(got.length).toBe(want.length)
  let worst = 0
  for (let i = 0; i < got.length; i++) worst = Math.max(worst, Math.abs(got[i] - want[i]))
  expect(worst).toBeLessThan(1e-3)
  const st = await SmartTurn.create()
  expect(Math.abs(await st.score(signal(seconds)) - ref[name])).toBeLessThan(0.01)
})
```

Run: `bun test helper/smartTurn.spec.ts`
Expected: FAIL, module not found.

- [ ] **Step 4: Implement**

`helper/smartTurn.ts`:

```ts
import * as ort from 'onnxruntime-node'

const SR = 16000
const N_FFT = 400
const HOP = 160
const N_MELS = 80
export const WINDOW = 8 * SR // the model hears the turn's last 8 s
const FRAMES = WINDOW / HOP // 800: Whisper drops the last of 801
const BINS = N_FFT / 2 + 1

// The Slaney mel scale, as transformers' mel_filter_bank uses for Whisper.
const LOG_STEP = Math.log(6.4) / 27
const hzToMel = (hz: number) => hz < 1000 ? hz * 3 / 200 : 15 + Math.log(hz / 1000) / LOG_STEP
const melToHz = (mel: number) => mel < 15 ? mel * 200 / 3 : 1000 * Math.exp((mel - 15) * LOG_STEP)

// [bin][mel] triangles from 0 to 8 kHz, Slaney-normalised.
const FILTERS = (() => {
  const top = hzToMel(SR / 2)
  const f = Array.from({ length: N_MELS + 2 }, (_, i) => melToHz(top * i / (N_MELS + 1)))
  const out = new Float64Array(BINS * N_MELS)
  for (let k = 0; k < BINS; k++) {
    const hz = k * (SR / 2) / (BINS - 1)
    for (let m = 0; m < N_MELS; m++) {
      const rise = (hz - f[m]) / (f[m + 1] - f[m])
      const fall = (f[m + 2] - hz) / (f[m + 2] - f[m + 1])
      out[k * N_MELS + m] = Math.max(0, Math.min(rise, fall)) * 2 / (f[m + 2] - f[m])
    }
  }
  return out
})()
const HANN = Float64Array.from({ length: N_FFT }, (_, n) => 0.5 - 0.5 * Math.cos(2 * Math.PI * n / N_FFT)) // periodic
const COS = new Float64Array(BINS * N_FFT)
const SIN = new Float64Array(BINS * N_FFT)
for (let k = 0; k < BINS; k++) {
  for (let n = 0; n < N_FFT; n++) { COS[k * N_FFT + n] = Math.cos(2 * Math.PI * k * n / N_FFT); SIN[k * N_FFT + n] = Math.sin(2 * Math.PI * k * n / N_FFT) }
}

// Whisper log-mel features of the last 8 s, [mel][frame], as the reference
// WhisperFeatureExtractor(chunk_length=8) with do_normalize=True gives them.
// shortcut: a direct DFT, about 0.3 s per call; use an FFT if it runs live at every pause.
export function melFeatures(audio: Float32Array): Float32Array {
  const tail = audio.subarray(Math.max(0, audio.length - WINDOW))
  const n = tail.length || 1
  let mean = 0
  for (const v of tail) mean += v
  mean /= n
  let variance = 0
  for (const v of tail) variance += (v - mean) ** 2
  const sd = Math.sqrt(variance / n + 1e-7)
  const x = new Float64Array(WINDOW) // the real samples normalised, then zero padding at the end
  for (let i = 0; i < tail.length; i++) x[i] = (tail[i] - mean) / sd
  const at = (i: number) => x[i < 0 ? -i : i >= WINDOW ? 2 * (WINDOW - 1) - i : i] // reflect padding (center=True)
  const logMel = new Float64Array(N_MELS * FRAMES)
  const frame = new Float64Array(N_FFT)
  const power = new Float64Array(BINS)
  let max = -Infinity
  for (let t = 0; t < FRAMES; t++) {
    for (let i = 0; i < N_FFT; i++) frame[i] = at(t * HOP + i - N_FFT / 2) * HANN[i]
    for (let k = 0; k < BINS; k++) {
      let re = 0
      let im = 0
      for (let i = 0; i < N_FFT; i++) { re += frame[i] * COS[k * N_FFT + i]; im += frame[i] * SIN[k * N_FFT + i] }
      power[k] = re * re + im * im
    }
    for (let m = 0; m < N_MELS; m++) {
      let e = 0
      for (let k = 0; k < BINS; k++) e += FILTERS[k * N_MELS + m] * power[k]
      const l = Math.log10(Math.max(1e-10, e))
      logMel[m * FRAMES + t] = l
      if (l > max) max = l
    }
  }
  return Float32Array.from(logMel, l => (Math.max(l, max - 8) + 4) / 4)
}

// Pipecat Smart Turn v3.2: how likely the user has finished their turn.
export class SmartTurn {
  private constructor(private session: ort.InferenceSession) {}

  static async create(
    modelPath = new URL('../models/smart-turn-v3.2-cpu.onnx', import.meta.url).pathname,
  ): Promise<SmartTurn> {
    return new SmartTurn(await ort.InferenceSession.create(modelPath, {
      executionMode: 'sequential', interOpNumThreads: 1, graphOptimizationLevel: 'all',
    }))
  }

  // From the turn's 16 kHz audio so far, 0–1.
  async score(audio: Float32Array): Promise<number> {
    const out = await this.session.run({ input_features: new ort.Tensor('float32', melFeatures(audio), [1, N_MELS, FRAMES]) })
    return (out[this.session.outputNames[0]].data as Float32Array)[0]
  }
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `bun test helper/smartTurn.spec.ts`
Expected: PASS. If the `short` features fail but `long` passes, the padding side differs: upstream pads at the front, so change `x[i] = …` to `x[WINDOW - tail.length + i] = …`. If the score is off by more than 0.01 while the features match, check whether the output needs a sigmoid (compare `ref` against `1/(1+exp(-raw))`).

- [ ] **Step 6: Commit**

```bash
git add models/smart-turn-v3.2-cpu.onnx helper/smartTurn.ts helper/smartTurn.spec.ts helper/fixtures
git commit -m "feat(helper): port Smart Turn v3.2 to TypeScript" -m "Whisper log-mel features and the 8 MB ONNX model (BSD-2-Clause, from
pipecat-ai/smart-turn-v3). The features and scores match the Python
reference within 1e-3 and 0.01, on fixtures its script writes.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The variants as policies, and the text rule (b)

Each variant answers one question for any pause: after how many ms of silence would it send? Scoring a variant on replay rows then needs no audio.

**Files:**
- Modify: `hooks/lib/turnRule.ts`, `hooks/lib/turnRule.spec.ts`
- Create: `bench/policies.ts`, `bench/policies.spec.ts`

**Interfaces:**
- Consumes: `shouldReply`, `endsUnfinished` (hooks/lib/turnRule.ts).
- Produces:
  - `endsUnfinished(heard: string): boolean`
  - `type Row = { recording: string; turn: number; startMs: number; ms: number; isFinal: boolean; text: string; sttMs: number; score: number; answering: boolean; spokeWhileThinking?: boolean }`
  - `type Policy = (r: Row) => number`; `TRIGGER_MS = 300`; `QUIET_MS = 6000`
  - `closeAt(closeMs: number, fallbackMs?: number): Policy`; `BASELINE: Policy` (= `closeAt(2000)`)
  - `tiered(hi: number, closeMs?: number, fallbackMs?: number): Policy`; `unlessUnfinished(p: Policy, fallbackMs?: number): Policy`
  - `type Result = { name: string; turns: number; medianWaitMs: number; p90WaitMs: number; meanSavedMs: number; cutTurns: number; cutoffs: number; midPauses: number }`
  - `evaluate(name: string, rows: Row[], p: Policy, base?: Policy): Result`; `VARIANTS: [string, Policy][]`; `quantile(xs: number[], q: number): number`

- [ ] **Step 1: Write the failing tests**

Append to `hooks/lib/turnRule.spec.ts` (and add `endsUnfinished` to its import):

```ts
test.each([
  ['I went to the shop and', true],
  ['I went to the shop and.', true], // Parakeet often ends with a full stop
  ['So I was like, um', true],
  ['Because I was tired,', true],
  ["I just, I don't know...", true],
  ['I went home.', false],
  ['I hate that.', false],
  ['What do you think?', false],
])('trails off: %p → %p', (heard, expected) => {
  expect(endsUnfinished(heard)).toBe(expected)
})
```

`bench/policies.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { BASELINE, closeAt, evaluate, type Row, tiered, unlessUnfinished } from './policies.ts'

const row = (o: Partial<Row>): Row => ({
  recording: 'r', turn: 0, startMs: 1000, ms: 500, isFinal: false, text: 'I went home.', sttMs: 100, score: 0.1, answering: false, ...o,
})

test('today: a question is sent once its 2 s segment is transcribed, anything else after 6 s', () => {
  expect(BASELINE(row({ text: 'What do you think?' }))).toBe(2100)
  expect(BASELINE(row({ text: 'Yes.', answering: true }))).toBe(2100)
  expect(BASELINE(row({}))).toBe(6000)
  expect(closeAt(1000)(row({ text: 'Why?' }))).toBe(1100)
})

test('Smart Turn tiers: both say done, the audio alone, a question, else the fallback', () => {
  const p = tiered(0.9, 1000)
  expect(p(row({ score: 0.95, text: 'What do you think?' }))).toBe(800)
  expect(p(row({ score: 0.95, text: 'What do you think?', sttMs: 700 }))).toBe(1000) // text ready at 300 + 700
  expect(p(row({ score: 0.95 }))).toBe(1500)
  expect(p(row({ score: 0.2, text: 'What do you think?' }))).toBe(1100)
  expect(p(row({ score: 0.2 }))).toBe(6000)
})

test('(b) a thought that trails off keeps the fallback wait', () => {
  const p = unlessUnfinished(tiered(0.9, 1000))
  expect(p(row({ score: 0.95, text: 'I went to the shop and' }))).toBe(6000)
  expect(p(row({ score: 0.95 }))).toBe(1500)
})

test('a variant is scored on its waits at real turn ends and the mid-turn pauses it cuts', () => {
  const rows = [
    row({ isFinal: true, ms: 6000 }), // a statement: today 6 s
    row({ isFinal: true, turn: 1, ms: 2100, text: 'Why?', score: 0.95 }), // a question: today 2.1 s
    row({ turn: 2, ms: 1200, score: 0.95 }), // sent at 1.5 s: the user had already resumed
    row({ turn: 2, ms: 1600, score: 0.95 }), // ...but here the user was still pausing: cut off
    row({ isFinal: true, turn: 2, ms: 6000, score: 0.95 }),
  ]
  expect(evaluate('c', rows, tiered(0.9, 1000))).toEqual({
    name: 'c', turns: 3, medianWaitMs: 1500, p90WaitMs: 6000, meanSavedMs: (0 + 1300 + 4500) / 3,
    cutTurns: 1, cutoffs: 1, midPauses: 2,
  })
})
```

- [ ] **Step 2: Run them to verify they fail**

Run: `bun test hooks/lib/turnRule.spec.ts bench/policies.spec.ts`
Expected: FAIL: `endsUnfinished` is not exported, and `./policies.ts` is not found.

- [ ] **Step 3: Implement**

Append to `hooks/lib/turnRule.ts`:

```ts
// A thought that trails off ("and", "um", a comma, "..."): the user is likely mid-thought.
// "the", "a" and "to" end no finished sentence either.
const TRAILING = /(,|…|\.\.\.|\b(and|but|or|because|um+|uh+|erm|er|the|a|to|of|with))[\s.!…]*$/i
export const endsUnfinished = (heard: string): boolean => TRAILING.test(heard.trim())
```

`bench/policies.ts`:

```ts
import { endsUnfinished, shouldReply } from '../hooks/lib/turnRule.ts'

// One pause inside a recorded turn, with everything a variant may know about it.
export type Row = {
  recording: string; turn: number
  startMs: number // since the turn's listen
  ms: number // how long the silence lasted; for the final pause, until today's send
  isFinal: boolean // the user's turn really ended here
  text: string // Parakeet's transcript of the turn up to the pause
  sttMs: number // how long that took (the whole turn so far: an upper bound)
  score: number // Smart Turn, on the turn's audio up to TRIGGER_MS into the pause
  answering: boolean // Claude's last reply asked something
  spokeWhileThinking?: boolean // final pauses: the user spoke after the send, before Claude's voice
}

// Ms of silence after which a variant sends the turn.
export type Policy = (r: Row) => number

export const TRIGGER_MS = 300 // the short pause at which the replay transcribes and scores
export const QUIET_MS = 6000 // today's REPLY_AFTER_SILENCE_MS

// A segment closes after closeMs of silence; a question or request is sent once
// transcribed; anything else after the fallback. Today is closeAt(2000).
export const closeAt = (closeMs: number, fallbackMs = QUIET_MS): Policy =>
  r => shouldReply(r.text, r.answering) ? closeMs + r.sttMs : fallbackMs
export const BASELINE = closeAt(2000)

// (c) Smart Turn at a short pause: about 0.8 s when it and the text rule both say
// done, 1.5 s on the audio alone; otherwise a question as closeAt, else the fallback.
export const tiered = (hi: number, closeMs = 2000, fallbackMs = QUIET_MS): Policy => r => {
  const isQuestion = shouldReply(r.text, r.answering)
  if (r.score >= hi) return Math.max(isQuestion ? 800 : 1500, TRIGGER_MS + r.sttMs)
  return isQuestion ? closeMs + r.sttMs : fallbackMs
}

// (b) A thought that trails off waits the fallback, whatever else says done.
export const unlessUnfinished = (p: Policy, fallbackMs = QUIET_MS): Policy =>
  r => endsUnfinished(r.text) ? fallbackMs : p(r)

export type Result = {
  name: string; turns: number; medianWaitMs: number; p90WaitMs: number; meanSavedMs: number
  cutTurns: number; cutoffs: number; midPauses: number
}

export const quantile = (xs: number[], q: number): number => {
  if (xs.length === 0) return NaN
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)

// The wait at every real turn end, and every mid-turn pause the variant would
// have sent in before the user resumed (a cut-off). Each pause is judged alone.
export function evaluate(name: string, rows: Row[], p: Policy, base: Policy = BASELINE): Result {
  const finals = rows.filter(r => r.isFinal)
  const mids = rows.filter(r => !r.isFinal)
  const cut = mids.filter(r => p(r) < r.ms)
  const waits = finals.map(p)
  return {
    name, turns: finals.length,
    medianWaitMs: quantile(waits, 0.5), p90WaitMs: quantile(waits, 0.9),
    meanSavedMs: mean(finals.map(r => base(r) - p(r))),
    cutTurns: new Set(cut.map(r => `${r.recording}#${r.turn}`)).size, cutoffs: cut.length, midPauses: mids.length,
  }
}

// One at a time, then the combinations, then fallback waits for the best combination.
export const VARIANTS: [string, Policy][] = [
  ['today: 2 s close, 6 s quiet', BASELINE],
  ['(a) 1 s close', closeAt(1000)],
  ['(a) 0.8 s close', closeAt(800)],
  ['(b) text rule on today', unlessUnfinished(BASELINE)],
  ['(a) 1 s + (b)', unlessUnfinished(closeAt(1000))],
  ['(c) Smart Turn ≥ 0.5', tiered(0.5, 1000)],
  ['(c) Smart Turn ≥ 0.7', tiered(0.7, 1000)],
  ['(c) Smart Turn ≥ 0.9', tiered(0.9, 1000)],
  ['(c) ≥ 0.9 + (b)', unlessUnfinished(tiered(0.9, 1000))],
  ...[5000, 4000, 3000].map(f => [`(c) ≥ 0.9 + (b), fallback ${f / 1000} s`, unlessUnfinished(tiered(0.9, 1000, f), f)] as [string, Policy]),
]
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `bun test ./hooks/lib ./bench`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add hooks/lib/turnRule.ts hooks/lib/turnRule.spec.ts bench/policies.ts bench/policies.spec.ts
git commit -m "feat(bench): score turn-ending variants on replayed pauses" -m "Each variant says how long a pause must last before it sends: today's
2 s close and 6 s quiet, a shorter close (a), the trailing-word rule
(b) and Smart Turn tiers (c). evaluate scores a variant on the waits at
real turn ends and the mid-turn pauses it would cut.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Replay recordings into rows, and the report command

**Files:**
- Modify: `helper/segmenter.ts` (export `concat`)
- Create: `bench/replay.ts`, `bench/replay.spec.ts`

**Interfaces:**
- Consumes: `loadRecording`, `Recording` (Task 3); `Pauses`, `PAUSE_LOG` (Task 1); `SmartTurn` (Task 4); `Row`, `VARIANTS`, `evaluate`, `quantile`, `TRIGGER_MS` (Task 5); `Silero`, `transcribe`, `LISTEN`, `concat`, `FRAME`, `FRAME_MS`, `CACHE_DIR`.
- Produces: the CLI `bun bench/replay.ts rows <recording.pcm>...`, which writes `~/.cache/talk-back/replay/<name>.jsonl`; and `bun bench/replay.ts report`, which prints markdown. Also `formatReport(rows: Row[], livePauses: number[]): string`.

- [ ] **Step 1: Write the failing test** (for the pure formatter; `rows` is checked by running it in Step 5)

`bench/replay.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import type { Row } from './policies.ts'
import { formatReport } from './replay.ts'

const row = (o: Partial<Row>): Row => ({
  recording: 'r', turn: 0, startMs: 1000, ms: 500, isFinal: false, text: 'I went home.', sttMs: 100, score: 0.1, answering: false, ...o,
})

test('the report has the variant table, the words lost while Claude thinks, and pause lengths', () => {
  const out = formatReport([
    row({ isFinal: true, ms: 6000, spokeWhileThinking: true }),
    row({ ms: 2500, text: 'and' }),
  ], [400, 900, 3100])
  expect(out).toContain('| today: 2 s close, 6 s quiet | 1 | 6.0 s |')
  expect(out).toContain('1 of 1 turns: the user spoke after the send')
  expect(out).toContain('| mid-turn pauses in replay | 1 |')
  expect(out).toContain('| resumed pauses in pauses.log | 3 |')
})
```

Run: `bun test bench/replay.spec.ts`
Expected: FAIL, module not found.

- [ ] **Step 2: Export `concat`**

In `helper/segmenter.ts`, change `function concat(` to `export function concat(`.

- [ ] **Step 3: Implement**

`bench/replay.ts`:

```ts
// Offline replay of /talk-back record sessions: every turn-ending variant on the same audio.
//   bun bench/replay.ts rows <recording.pcm>...  each recording's pauses → ~/.cache/talk-back/replay/<name>.jsonl
//   bun bench/replay.ts report                    markdown tables from every row file and pauses.log
// Rows hold transcripts of private journal audio: they stay in the cache, never in the repo.
import { mkdirSync } from 'node:fs'
import { type Config, loadConfig } from '../helper/config.ts'
import { FRAME, FRAME_MS } from '../helper/frames.ts'
import { CACHE_DIR } from '../helper/latency.ts'
import { type Pause, PAUSE_LOG, Pauses } from '../helper/pauses.ts'
import { concat, LISTEN } from '../helper/segmenter.ts'
import { Silero } from '../helper/silero.ts'
import { SmartTurn } from '../helper/smartTurn.ts'
import { transcribe } from '../helper/stt.ts'
import { endsUnfinished } from '../hooks/lib/turnRule.ts'
import { evaluate, quantile, type Row, TRIGGER_MS, VARIANTS } from './policies.ts'
import { loadRecording, type Recording } from './recording.ts'

const ROWS = `${CACHE_DIR}/replay`

// Every pause of every turn, as the live helper's VAD would see it, with the
// transcript and Smart Turn score a variant could have had at that pause.
async function rowsOf(rec: Recording, vad: Silero, turnModel: SmartTurn, config: Config): Promise<Row[]> {
  const rows: Row[] = []
  for (const [turn, w] of rec.windows.entries()) {
    vad.reset() // as the helper does on listen
    const pauses = new Pauses()
    const found: Pause[] = []
    for (let f = w.start; f < w.end; f++) {
      const p = pauses.frame((await vad.probability(rec.frames[f])) >= LISTEN.threshold)
      if (p) found.push(p)
    }
    const last = pauses.sent()
    if (last) found.push(last)
    let speechWhileThinking = 0 // frames: today these words are lost
    for (let f = w.end; f < (w.thinkEnd ?? w.end); f++) {
      if ((await vad.probability(rec.frames[f])) >= LISTEN.threshold) speechWhileThinking++
    }
    for (const p of found) {
      const upTo = w.start + Math.round((p.startMs + TRIGGER_MS) / FRAME_MS)
      const audio = concat(rec.frames.slice(w.start, Math.min(upTo, rec.frames.length)))
      const t0 = performance.now()
      const text = await transcribe(audio.subarray(0, (p.startMs / FRAME_MS) * FRAME), config)
      const sttMs = Math.round(performance.now() - t0)
      const isFinal = p.end === 'sent'
      rows.push({
        recording: rec.name, turn, startMs: p.startMs, ms: p.ms, isFinal, text, sttMs,
        score: await turnModel.score(audio), answering: w.answering,
        ...(isFinal ? { spokeWhileThinking: speechWhileThinking * FRAME_MS >= LISTEN.minSpeechMs } : {}),
      })
    }
  }
  return rows
}

const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`
const pct = (n: number, of: number) => `${of ? Math.round(100 * n / of) : 0}%`
const lengths = (name: string, xs: number[]) =>
  `| ${name} | ${xs.length} | ${s(quantile(xs, 0.5))} | ${s(quantile(xs, 0.9))} | ${s(quantile(xs, 0.95))} | ${s(quantile(xs, 0.99))} | ${s(Math.max(...xs))} |`

export function formatReport(rows: Row[], livePauses: number[]): string {
  const finals = rows.filter(r => r.isFinal)
  const mids = rows.filter(r => !r.isFinal)
  const unclear = mids.filter(r => endsUnfinished(r.text) || r.score < 0.5)
  const spoke = finals.filter(r => r.spokeWhileThinking).length
  return [
    '| Variant | Turns | Median wait | p90 wait | Mean saved | Turns cut off | Pauses cut |',
    '|---|---|---|---|---|---|---|',
    ...VARIANTS.map(([name, p]) => evaluate(name, rows, p)).map(r =>
      `| ${r.name} | ${r.turns} | ${s(r.medianWaitMs)} | ${s(r.p90WaitMs)} | ${s(r.meanSavedMs)} | ${r.cutTurns} (${pct(r.cutTurns, r.turns)}) | ${r.cutoffs} of ${r.midPauses} |`),
    '',
    `(d) ${spoke} of ${finals.length} turns: the user spoke after the send, before Claude's voice; today those words are lost.`,
    '',
    '| Pauses | n | median | p90 | p95 | p99 | max |',
    '|---|---|---|---|---|---|---|',
    lengths('mid-turn pauses in replay', mids.map(r => r.ms)),
    lengths('unclear endings (trailing word or score < 0.5)', unclear.map(r => r.ms)),
    lengths('resumed pauses in pauses.log', livePauses),
  ].join('\n')
}

const readJsonl = async (path: string) => (await Bun.file(path).text()).split('\n').filter(Boolean).map(l => JSON.parse(l))

if (import.meta.main) {
  const [cmd, ...paths] = process.argv.slice(2)
  if (cmd === 'rows' && paths.length) {
    const config = loadConfig()
    const [vad, turnModel] = await Promise.all([Silero.create(), SmartTurn.create()])
    mkdirSync(ROWS, { recursive: true, mode: 0o700 })
    for (const path of paths) {
      const rec = await loadRecording(path)
      const rows = await rowsOf(rec, vad, turnModel, config)
      await Bun.write(`${ROWS}/${rec.name}.jsonl`, rows.map(r => JSON.stringify(r)).join('\n') + '\n')
      console.log(`${rec.name}: ${rec.windows.length} turns, ${rows.length} pauses`)
    }
  } else if (cmd === 'report') {
    const rows: Row[] = []
    for await (const f of new Bun.Glob('*.jsonl').scan(ROWS)) rows.push(...await readJsonl(`${ROWS}/${f}`))
    const live = (await Bun.file(PAUSE_LOG).exists() ? await readJsonl(PAUSE_LOG) : [])
      .filter(p => p.end === 'resumed').map(p => p.ms as number)
    console.log(formatReport(rows, live))
  } else {
    console.error('usage: bun bench/replay.ts rows <recording.pcm>... | report')
    process.exit(2)
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `bun test ./helper ./bench`
Expected: PASS.

- [ ] **Step 5: Run it on the synthetic recording**

```bash
bun bench/replay.ts rows ~/.cache/talk-back/recordings/synthetic.pcm && bun bench/replay.ts report
```

Expected: `synthetic: 3 turns, N pauses`, with N between 5 and 7: the 1.2 s, 2.5 s and 1.5 s mid pauses, three finals, and maybe a gap between TTS sentences. The table follows. Check by eye: turn 0's 2.5 s pause has text ending in "and", and turn 2's final row reads "What do you think?". Then cross-check the port on speech. Write each synthetic turn's audio to a scratch folder and score it with the Python reference:

The clip script imports repo modules, so it sits in `bench/` for the run and is deleted afterwards:

```bash
OUT=$(mktemp -d); cat > bench/clip.tmp.ts <<'EOF'
import { loadRecording } from './recording.ts'
import { concat } from '../helper/segmenter.ts'
import { SmartTurn } from '../helper/smartTurn.ts'
const [pcm, out] = process.argv.slice(2)
const r = await loadRecording(pcm), st = await SmartTurn.create()
for (const [i, w] of r.windows.entries()) {
  const a = concat(r.frames.slice(w.start, w.end))
  await Bun.write(`${out}/turn${i}.pcm`, new Uint8Array(Int16Array.from(a, x => Math.round(x * 32768)).buffer))
  console.log(`${out}/turn${i}.pcm`, await st.score(a))
}
EOF
bun bench/clip.tmp.ts ~/.cache/talk-back/recordings/synthetic.pcm "$OUT"; rm bench/clip.tmp.ts
uv run --no-project --with transformers --with onnxruntime --with numpy python -I helper/fixtures/smart_turn_ref.py models/smart-turn-v3.2-cpu.onnx helper/fixtures "$OUT"/turn*.pcm
```

Expected: each turn's TypeScript and Python scores agree within 0.01. Write down the pairs for the notes (they are model scores, not words).

- [ ] **Step 6: Commit**

```bash
git add helper/segmenter.ts bench/replay.ts bench/replay.spec.ts
git commit -m "feat(bench): replay recordings into scored pauses" -m "bench/replay.ts rows runs Silero, Parakeet and Smart Turn over every
recorded turn and keeps one row per pause in the cache; report prints
each variant's waits and cut-offs, the words lost while Claude thinks,
and pause lengths to tune the fallback wait on.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: (d) Keep listening while Claude thinks

Today the helper ignores the mic in mode `paused` between the send and the reply. In the new `thinking` mode it keeps segmenting and transcribing; only the quiet timer and the pause log stay off. The session already records those segments. Now it sends them as the next message once the reply ends.

**Files:**
- Modify: `helper/segmenter.ts`, `helper/segmenter.spec.ts` (`flush`)
- Modify: `helper/main.ts`
- Modify: `hooks/lib/session.ts`, `hooks/lib/session.spec.ts`
- Modify: `helper/listen.spec.ts` (a live test through `TALKBACK_MIC_PCM`)

**Interfaces:**
- Produces: `Segmenter.flush(): Float32Array | null`, which returns the segment in progress if it is long enough and resets the segmenter. The helper `Mode` gains `'thinking'`. Session: when a reply ends and the user said something meanwhile, the session sends `listen`, then `pause`, and submits the words heard.

- [ ] **Step 1: Write the failing tests**

Append to `helper/segmenter.spec.ts`:

```ts
test('flush hands over a segment still in progress, and drops a click', () => {
  const s = new Segmenter(opts)
  run(s, [0.9, 0.9, 0.9])
  expect(s.flush()?.length).toBe(3 * 4)
  expect(s.flush()).toBeNull() // already handed over
  run(s, [0.9])
  expect(s.flush()).toBeNull() // shorter than minSpeech
})
```

Append to `hooks/lib/session.spec.ts`:

```ts
test('words heard while Claude thinks are sent as the next message once the reply ends', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'Any thoughts?' })
  await s.onHelper({ type: 'segment', text: 'Oh, and one more thing.' }) // while Claude thinks
  await s.onAnswer('Here is a thought.')
  await s.onHelper({ type: 'spoke' })
  expect(sent.slice(-2)).toEqual([{ type: 'listen' }, { type: 'pause' }])
  expect(submitted.at(-1)).toBe('Oh, and one more thing.')
  expect(statuses.at(-1)).toBe('thinking')
})

test('words said during a ramble wait for "I\'m done" even after a reply', async () => {
  await listening()
  await s.onHelper({ type: 'segment', text: 'Any thoughts?' })
  await s.onHelper({ type: 'segment', text: "I'm going to ramble for a bit." })
  await s.onAnswer('Go ahead.')
  await s.onHelper({ type: 'spoke' })
  expect(sent.at(-1)).toEqual({ type: 'listen' })
  expect(submitted.at(-1)).toBe('Any thoughts?')
})
```

Run: `bun test helper/segmenter.spec.ts hooks/lib/session.spec.ts`
Expected: FAIL: `flush` is not a function, and the session sends only `listen`.

- [ ] **Step 2: Implement `flush` and the session change**

In `helper/segmenter.ts`, after `reset()`:

```ts
  // The segment in progress, if long enough, as if its silence had come; then empty.
  flush(): Float32Array | null {
    const out = this.seg
    const isLongEnough = this.speechFrames * FRAME_MS >= this.o.minSpeechMs
    this.reset()
    return out.length > 0 && isLongEnough ? concat(out) : null
  }
```

In `hooks/lib/session.ts`, replace `replyDone`:

```ts
  // Claude's reply is over: after the goodbye the session ends, otherwise the
  // user's turn. Words said while Claude thought are the next message.
  private replyDone(): void {
    if (this.isEnding) return this.close()
    this.listen()
    if (this.heard.length > 0 && !this.isRambling) this.sendHeard()
  }
```

Run: `bun test ./helper ./hooks/lib`
Expected: PASS, including every existing session test. If an existing test now fails because it left words in `heard` before a reply ended, read it first. Change it only if its expectation contradicts the decided behaviour ("sent as the next message"), and say so in the commit body.

- [ ] **Step 3: Keep the helper listening while Claude thinks**

In `helper/main.ts`:

1. `type Mode = 'paused' | 'listening' | 'thinking' | 'speaking'`.
2. Add, after `heardWhileSpeaking`:

```ts
// A finished stretch of the user's speech: transcribed in order, sent on as a segment.
function heard(audio: Float32Array) {
  latency.mark('closed', audio.length / 16000)
  transcribing = transcribing.then(() => heardSegment(audio))
}

// Words still being said when Claude's reply starts are sent on, not dropped.
function flushThinking() {
  const audio = mode === 'thinking' ? listen.flush() : null
  if (audio) heard(audio)
}
```

3. In `runMic`, replace the `if (mode === 'listening') { … } else if (mode === 'speaking') { … }` block with:

```ts
    if (mode === 'listening' || mode === 'thinking') { // while Claude thinks, words are still heard
      const audio = listen.push(frame, p)
      if (audio) heard(audio)
    }
    if (mode === 'listening') {
      logPause(pauses.frame(p >= LISTEN.threshold))
      if (p >= LISTEN.threshold) { silentMs = 0; hasSpoken = true; latency.mark('speech') }
      else if (hasSpoken && (silentMs += FRAME_MS) >= REPLY_AFTER_SILENCE_MS) {
        hasSpoken = false
        void transcribing.then(() => emit({ type: 'quiet' }))
      }
    } else if (mode === 'speaking') {
      const audio = watch.push(frame, p)
      if (audio) void heardWhileSpeaking(audio)
    }
```

4. In `startReply`, after `if (mode === 'speaking') return`, add `flushThinking()`.
5. In the command loop, make the `listen` branch start with `flushThinking();` (before `latency.reset()`). Change the `pause` branch's `mode = 'paused'` to `mode = 'thinking'`.

- [ ] **Step 4: Write the live end-to-end test**

Append to `helper/listen.spec.ts`:

```ts
// (d) Claude takes 4 s to answer; the user adds a sentence meanwhile.
test.if(live)('words said while Claude thinks are sent as the next message', async () => {
  const pcm = [silence(1), await say('What do you think?'), silence(2.5), await say('Oh, and one more thing.'), silence(9)]
  const seconds = pcm.reduce((n, p) => n + p.length, 0) / 16000
  const file = `${tmpdir()}/talkback-think-${process.pid}.pcm`
  await Bun.write(file, new Uint8Array(Int16Array.from(pcm.flatMap(p => [...p])).buffer))

  const submitted: string[] = []
  const p = Bun.spawn(['bun', `${import.meta.dir}/main.ts`], {
    stdin: 'pipe', stdout: 'pipe', env: { ...process.env, TALKBACK_MIC_PCM: file },
  })
  const replies = ['Hi. What is on your mind?', 'Good question.', 'Noted.']
  const session: ConversationSession = new ConversationSession({
    send: msg => {
      if (msg.type === 'speak') setTimeout(() => void session.onHelper({ type: 'spoke' }), 0)
      else p.stdin.write(JSON.stringify(msg) + '\n')
    },
    submit: text => {
      submitted.push(text)
      const reply = replies.shift()
      if (reply) setTimeout(() => void session.onAnswer(reply), text === OPENING_PROMPT ? 0 : 4000)
    },
    write: async () => {}, rename: async () => {}, remove: async () => {}, exists: async () => false,
    notice: () => {}, setStatus: () => {}, now: () => new Date(),
  }, '/tmp/talkback-test')
  const deadline = setTimeout(() => p.kill(), (seconds + 15) * 1000)

  try {
    session.start()
    let rest = ''
    for await (const chunk of p.stdout) {
      rest += new TextDecoder().decode(chunk)
      const lines = rest.split('\n'); rest = lines.pop()!
      for (const line of lines) {
        const msg = parseHelperLine(line)
        if (msg) await session.onHelper(msg)
      }
      if (submitted.length === 3) break
    }
  } finally {
    clearTimeout(deadline)
    p.stdin.write('{"type":"exit"}\n')
    await p.exited
    await Bun.file(file).delete()
  }
  expect(submitted.slice(1).map(t => t.toLowerCase())).toEqual(['what do you think?', 'oh, and one more thing.'])
}, 120_000)
```

- [ ] **Step 5: Run all tests, live included**

Run: `bun test ./helper ./hooks/lib ./shared ./bench && TALKBACK_LIVE=1 bun test helper/listen.spec.ts`
Expected: PASS, both live tests included. (Start the containers first: `docker start qwen3-tts parakeet`.)

- [ ] **Step 6: Commit**

```bash
git add helper/segmenter.ts helper/segmenter.spec.ts helper/main.ts hooks/lib/session.ts hooks/lib/session.spec.ts helper/listen.spec.ts
git commit -m "feat(voice): keep listening while Claude thinks" -m "Words said after a turn is sent used to be dropped: the helper ignored
the mic until Claude spoke. Now they are transcribed, kept in the
entry and sent as the next message once the reply ends. A trial for
the wait report: an earlier send then costs a cut-off thought, not
lost words.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: The other waits: latency log stages and Claude's time to first text

**Files:**
- Create: `bench/latencyStats.ts`, `bench/latencyStats.spec.ts`
- Create: `bench/ttft.ts`

**Interfaces:**
- Consumes: `LATENCY_LOG` (helper/latency.ts), `quantile` (Task 5), `CONVERSATION_PROMPTS` (hooks/lib/prompts.ts).
- Produces: `parseLine(line: string): Turn | null` with `type Turn = Record<string, number>`; `summarise(turns: Turn[]): string` (markdown); the CLIs `bun bench/latencyStats.ts [log]` and `bun bench/ttft.ts [runs]`.

- [ ] **Step 1: Write the failing test**

`bench/latencyStats.spec.ts`:

```ts
import { expect, test } from 'bun:test'
import { parseLine, summarise } from './latencyStats.ts'

const Q = '2026-12-14T12:14:32.092Z closed=2050 text=2128 asked=2130 first=3942 tts=4182 audio=4209 done=22851 spoke speech=2.9s reply=354ch'
const S = '2026-12-14T12:24:46.634Z closed=1921 text=2061 asked=6018 first=8207 tts=8208 audio=8238 done=38264 spoke speech=10.1s reply=519ch'

test('a log line is its stages in ms', () => {
  expect(parseLine(Q)).toMatchObject({ closed: 2050, text: 2128, asked: 2130, first: 3942, audio: 4209, speech: 2.9, reply: 354 })
  expect(parseLine('garbage')).toBeNull()
})

test('each gap is summarised for question turns and long-silence turns', () => {
  const out = summarise([parseLine(Q)!, parseLine(S)!])
  expect(out).toContain('| transcription | 1 | 78 | 78 | 1 | 140 | 140 |')
  expect(out).toContain('| Claude to first text | 1 | 1812 | 1812 | 1 | 2189 | 2189 |')
})
```

Run: `bun test bench/latencyStats.spec.ts`
Expected: FAIL, module not found.

- [ ] **Step 2: Implement**

`bench/latencyStats.ts`:

```ts
// bun bench/latencyStats.ts [latency.log] — the median and p90 of each wait in a
// spoken turn, for turns sent on a question and turns sent after the long silence.
import { LATENCY_LOG } from '../helper/latency.ts'
import { quantile } from './policies.ts'

export type Turn = Record<string, number>

export function parseLine(line: string): Turn | null {
  const t: Turn = {}
  for (const m of line.matchAll(/(\w+)=([\d.]+)/g)) t[m[1]] = Number(m[2])
  return 'asked' in t ? t : null
}

const GAPS: [string, (t: Turn) => number][] = [
  ['segment close', t => t.closed],
  ['transcription', t => t.text - t.closed],
  ['text to send', t => t.asked - t.text],
  ['Claude to first text', t => t.first - t.asked],
  ['first text to TTS', t => t.tts - t.first],
  ['TTS to audio', t => t.audio - t.tts],
  ['speech end to audio', t => t.audio],
]

const isQuestion = (t: Turn) => t.asked < 3000 // sent at the 2 s close, not the 6 s quiet

export function summarise(turns: Turn[]): string {
  const cells = (ts: Turn[], gap: (t: Turn) => number) => {
    const xs = ts.map(gap).filter(Number.isFinite)
    return `${xs.length} | ${Math.round(quantile(xs, 0.5))} | ${Math.round(quantile(xs, 0.9))}`
  }
  return [
    '| Gap (ms) | question n | median | p90 | long silence n | median | p90 |',
    '|---|---|---|---|---|---|---|',
    ...GAPS.map(([name, gap]) =>
      `| ${name} | ${cells(turns.filter(isQuestion), gap)} | ${cells(turns.filter(t => !isQuestion(t)), gap)} |`),
  ].join('\n')
}

if (import.meta.main) {
  const text = await Bun.file(process.argv[2] ?? LATENCY_LOG).text()
  console.log(summarise(text.split('\n').map(parseLine).filter((t): t is Turn => t !== null)))
}
```

`quantile` of a one-item list returns that item, so the test's median and p90 match.

- [ ] **Step 3: Run the test to verify it passes**

Run: `bun test ./bench`
Expected: PASS.

- [ ] **Step 4: Check the Claude CLI flags the TTFT bench needs**

Run: `claude --help | grep -E -- '--(print|output-format|include-partial-messages|append-system-prompt|model|effort|settings|verbose|max-turns|tools|disallowedTools)'`
Expected: every flag used below exists. If there is no `--effort`, use `--settings '{"effortLevel":"low"}'` for the low-effort variant. If neither exists, drop that variant and say so in the notes. If tools cannot be switched off, keep `--max-turns 1`.

- [ ] **Step 5: Write the TTFT bench**

`bench/ttft.ts`:

```ts
// bun bench/ttft.ts [runs=5] — Claude's time to first text for talk-back-like
// turns, per variant. Talks to Claude through the CLI: uses the user's plan, about
// runs × 3 turns × 4 variants short requests. Sample turns, not the user's words.
import { CONVERSATION_PROMPTS } from '../hooks/lib/prompts.ts'

const TURNS = [
  'I had a long day at work and I keep replaying a conversation with my manager. What do you think?',
  'I think I am more tired than I let on. Any thoughts?',
  'Can you help me work out why I keep putting this off?',
]
const BASE = CONVERSATION_PROMPTS.reflective
const SHORT_OPENING = /- Open each reply with a short first sentence[^-]*/
// About 6,000 words of earlier conversation, as a long session would carry.
const HISTORY = Array.from({ length: 60 }, (_, i) =>
  `You: This is earlier turn ${i}. I talked about the week, the garden, and a book I am reading slowly.\n\nClaude: That sounds steady. What part of the week felt best?`,
).join('\n\n')

const VARIANTS: { name: string; system: string; args: string[]; history?: boolean }[] = [
  { name: 'today', system: BASE, args: [] },
  { name: 'effort low', system: BASE, args: ['--effort', 'low'] },
  { name: 'no short-opening line', system: BASE.replace(SHORT_OPENING, ''), args: [] },
  { name: 'long history', system: BASE, args: [], history: true },
]

async function once(system: string, prompt: string, args: string[]) {
  const p = Bun.spawn(['claude', '-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--max-turns', '1', '--append-system-prompt', system, ...args, prompt], { stdout: 'pipe', stderr: 'ignore' })
  let init: number | undefined, first: number | undefined, text = '', rest = ''
  for await (const chunk of p.stdout) {
    rest += new TextDecoder().decode(chunk)
    const lines = rest.split('\n'); rest = lines.pop()!
    for (const line of lines) {
      const m = JSON.parse(line)
      if (m.type === 'system' && m.subtype === 'init') init ??= performance.now()
      const d = m.type === 'stream_event' ? m.event?.delta : undefined
      if (d?.type === 'text_delta') { first ??= performance.now(); text += d.text }
    }
  }
  await p.exited
  return { ms: init && first ? first - init : NaN, firstSentence: text.split(/(?<=[.!?])\s/)[0].length }
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const runs = Number(process.argv[2] ?? 5)
console.log('| Variant | n | median first text (ms) | median first sentence (chars) |\n|---|---|---|---|')
for (const v of VARIANTS) {
  const got = []
  for (let r = 0; r < runs; r++) {
    for (const t of TURNS) got.push(await once(v.system, v.history ? `${HISTORY}\n\nYou: ${t}` : t, v.args))
  }
  const ok = got.filter(g => Number.isFinite(g.ms))
  console.log(`| ${v.name} | ${ok.length} | ${Math.round(median(ok.map(g => g.ms)))} | ${median(ok.map(g => g.firstSentence))} |`)
}
```

Adjust the `effort low` args to what Step 4 found.

- [ ] **Step 6: Run both**

Run: `bun bench/latencyStats.ts && bun bench/ttft.ts 1`
Expected: the latency table, with "Claude to first text" near the task's 1.8–5 s. Then a TTFT table with four rows, each n = 3. If any row shows n = 0, look at the raw stream with `claude -p --output-format stream-json --verbose --include-partial-messages 'Hi'` and fix the event names in `once`.

- [ ] **Step 7: Commit**

```bash
git add bench/latencyStats.ts bench/latencyStats.spec.ts bench/ttft.ts
git commit -m "feat(bench): measure the waits around the turn decision" -m "latencyStats summarises latency.log by stage for question and
long-silence turns; ttft times Claude's first text under effort,
prompt and history variants. Together they show what is left once the
turn ends sooner.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Run everything on the real recordings and write the report

**Blocked on Checkpoint A:** at least three real recordings in `~/.cache/talk-back/recordings/`, besides `synthetic.*`. If there are none, stop and ask the user.

**Files:**
- Create: `docs/research/research_notes/Cutting the wait before a reply/replay.md`, `other-waits.md`, `fallback.md`
- Create: `docs/research/reports/Cutting the wait before a reply.md`

- [ ] **Step 1: Replay the real recordings**

```bash
docker start parakeet; sleep 15
rm -f ~/.cache/talk-back/replay/synthetic.jsonl
bun bench/replay.ts rows $(ls ~/.cache/talk-back/recordings/*.pcm | grep -v synthetic)
bun bench/replay.ts report
```

Expected: one line per recording, then the tables. Repeat the Task 6 Step 5 cross-check on two real turns, and record only the score pairs.

- [ ] **Step 2: Run the other waits**

Run: `bun bench/latencyStats.ts && bun bench/ttft.ts 5`

- [ ] **Step 3: Write the notes (aggregates only)**

- `replay.md`: the recordings' count, total minutes, turns and pauses (counts only, no names or words); the report command's tables, verbatim; the TS/Python score pairs; the method, with its known limits: each pause is judged alone; `sttMs` transcribes the whole turn so far, an upper bound; the wait after the true end assumes continued silence; ramble turns are not modelled; ground truth is today's sends, so a question sent at 2 s counts as a real end.
- `other-waits.md`: both tables from Step 2, plus which flags each variant used.
- `fallback.md`: the pause-length tables. Read off the p95 and p99 of resumed pauses and of unclear endings, and the cut-off counts of the 3/4/5/6 s fallback rows. Note that pauses longer than 6 s cannot appear in today's data, because the turn was sent first. Turns where the user spoke right after a 6 s send are the visible sign of that limit.

- [ ] **Step 4: Write the report**

`docs/research/reports/Cutting the wait before a reply.md`, in the style of the earlier report (a lead paragraph with the answer, then sections), holding:
1. The answer up front: the recommended set to ship and the expected saving, as median and p90 wait before and after, against the cut-off rate.
2. One section per idea, (a) to (d): what was tried, before and after on the same replayed audio, cut-offs, and a verdict.
3. The other waits: what is left after the turn ends (Claude's first text, TTS), and whether effort, prompt or history moves it.
4. A suggested fallback wait for unclear endings, from the pause data, starting at 6 s. Say how much more data would make it firmer.
5. A ranked recommendation: what to ship, in what order, and why; what not to ship, and why.
6. Limits of the evidence (from `replay.md`).

Quote no transcript text: describe turn types instead, such as "a question to themselves mid-turn".

- [ ] **Step 5: Commit and link**

```bash
git add "docs/research/research_notes/Cutting the wait before a reply" "docs/research/reports/Cutting the wait before a reply.md"
git commit -m "docs(research): report on cutting the wait before a reply" -m "Every turn-ending idea measured on the same replayed journal audio,
with the waits that remain after the turn ends, a suggested fallback
wait, and a ranked set to ship.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
niritasks task note 926e4c43-aa0e-4128-b22f-80f1caf1cc71 "Report: docs/research/reports/Cutting the wait before a reply.md"
```

Then tell the user which set the report recommends, and that the prototypes (Tasks 3–8) remain on the branch until they pick.
