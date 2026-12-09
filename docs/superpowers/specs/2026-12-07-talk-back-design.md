# talk-back: a spoken journal in Claude Code

Date: 2026-12-07
Status: draft, for review

## Purpose

A personal voice journal. Paul talks, Claude talks back, and the loop runs
hands-free until Paul says goodbye. Each session is saved as a markdown
entry in `~/Journal`. It is for reflection only: nothing about work or code.

## The experience

1. Paul opens Claude Code in `~/Journal` and types `/journal`.
2. Claude greets Paul aloud and starts listening.
3. Paul talks for as long as they like. Claude replies only once Paul has
   paused for about 2 seconds **after a question or a request** ("what do
   you think", "tell me…", "any thoughts", "help me…"). A pause after a
   statement keeps it listening, and the next words are added to the same
   turn.
4. Claude answers as a conversation partner: opinions, ideas and advice when
   asked, in short spoken sentences with no markdown. Qwen3-TTS speaks the
   answer.
5. While Claude speaks, saying "stop" (or pressing the Stop button above
   the prompt) cuts it off and it listens again.
6. When the audio ends, it listens again, and the loop repeats.
7. Paul ends the session naturally ("okay, I'm done, goodnight"). Claude
   asks "Shall I save this?"; on yes it saves the entry, says goodbye, and
   stops listening. The End & save button above the prompt, or `/journal end`,
   also ends the session and saves.

A line above the prompt shows the state throughout: `Starting voice
services…`, `🎙 Listening`, `Thinking…`, `🔊 Speaking`.

## Decisions

| Topic | Decision |
| --- | --- |
| Speech to text | NVIDIA Parakeet TDT 0.6B v3, local, in Docker on the GPU, through the prebuilt `ghcr.io/achetronic/parakeet:0.12.0-cuda` image (OpenAI-compatible `/v1/audio/transcriptions` on port 5092, about 2.5 GB of VRAM). Whisper ruled out. |
| End of speech | Silero VAD (official ONNX model) run with `onnxruntime-node` in the helper, on the CPU. Silence of 2 s ends a segment. |
| Text to speech | Qwen3-TTS 1.7B CustomVoice in the `qwen3-tts` container (qwentts.cpp), `http://127.0.0.1:8881/v1`, voice `ryan` or `sohee` from `/journal voice`, with a warm, gentle style instruction. talk-back has its own voice setting; herdr-speak keeps Kokoro. |
| Services | Started like herdr-speak: probe `/health`, `docker start <name>`, else `docker run`, then wait until healthy. |
| Claude's role | Two-way conversation partner. |
| Reply style | Set in the system prompt while a session runs: short, spoken, no markdown, lists or code. |
| Tools | Read-only search of `~/Journal` only (Read, Grep, Glob inside `~/Journal`), so Claude can look up earlier entries when they come up or Paul asks. Everything else is denied. No summaries are loaded up front. |
| Interrupting | Saying "stop" while Claude speaks. |
| Saving | `~/Journal/YYYY-MM-DD HHMM <title>.md`: title, summary and tags above the full transcript. |
| Language | TypeScript throughout, the helper run with Bun. |

## Architecture

Two pieces in one repository, sharing TypeScript types for their messages.

### The mod (`mod/`)

A Claude Code mod that runs the conversation. It never touches audio.

- **`/journal` command** starts a session: spawns the helper with
  `$.process.spawn`, opens the transcript file, sets the session state to
  active and submits a hidden opening prompt so Claude greets Paul.
- **Turn-taking.** It buffers the helper's `segment` texts. After each
  segment it checks the rule: the buffer's last sentence ends in `?` or
  contains a request phrase. If so it submits the buffer with
  `$.prompt.submit` and clears it; otherwise it keeps waiting.
- **System prompt.** A `prompt.compose` hook adds the journal section while
  a session is active: the partner role, the spoken style, that earlier
  entries live in `~/Journal` and may be searched, and how to end (below).
- **Tool guard.** A `tool.call` hook denies every tool except Read, Grep and
  Glob, and those only on paths inside `~/Journal`, while a session is
  active.
- **Speaking.** A `turn.step` hook sends each piece of the main loop's text
  to the helper as Claude writes it (`say`; thinking is never sent). A
  `turn.complete` hook appends both sides to the transcript and sends
  `speak` with whatever was not said yet (the whole answer if nothing
  streamed, else nothing), which ends the reply.
- **Ending.** The mod registers an `end_journal_session` tool with
  `$.tool`, taking `{ title, summary, tags }`. The system prompt tells Claude
  to confirm with Paul first and call it only after Paul agrees. The tool
  call writes the header and renames the file to include the title; Claude's
  goodbye that follows is spoken, then the helper exits and the session
  clears. The End & save button or `/journal end` does the same at once,
  with the header produced by one `$.model` call over the transcript.
- **Status band.** A `ui.render` hook on `AbovePrompt` shows the state, with
  Stop and End & save buttons. (A mod cannot bind Space while the prompt box
  has focus, so the buttons replace the Space and Esc keys.)

### The helper (`helper/`)

A Bun program the mod spawns for the session's life. It owns the mic,
the speakers and both servers. It talks to the mod in JSON lines: events on
stdout, commands on stdin.

- **Start-up:** ensures Qwen3-TTS and Parakeet are healthy (starting their
  containers if needed), emits `ready`. Meanwhile it sends each a tiny
  request (0.5 s of silence; a word, never played) so the first turn
  doesn't pay the models' cold start; a failure there is ignored.
- **Listening:** `pw-record` → 16 kHz mono PCM → Silero VAD in 32 ms frames.
  A segment opens on speech and closes after 2 s of silence; it is sent as
  WAV to Parakeet and emitted as `{ type: "segment", text }`.
- **Speaking:** `{ type: "say", text }` pieces are buffered; each finished
  sentence (outside a code block) is queued at once and streamed from
  Qwen3-TTS as PCM into one `pw-play` per reply, in order. `{ type: "speak",
  text }` adds the rest and ends the reply. Emits `speaking` at the reply's
  first piece and `spoke` once all of it has played.
- **Stop while speaking:** the mic stays on. Speech segments are closed after
  about 0.4 s of silence and transcribed; if one contains the word "stop"
  and the sentence being spoken does not, playback is killed, the queue and
  any later `say` of that reply are dropped, and it emits `interrupted` at
  the reply's `speak`. If speakers cause trouble, PipeWire's echo-cancel module
  is the fix, not code.
- **Listening is paused** (except for "stop") while Claude thinks or speaks,
  so Claude's voice is never transcribed as Paul's.
- **Latency log:** for each turn Paul's words asked for, the helper times
  each stage from his last speech frame (segment closed, transcript back,
  `pause`, first `say`, first sentence to Qwen3-TTS, its first audio, `spoke`)
  and appends one line to `~/.cache/talk-back/latency.log`. Timings and
  lengths only; a failed write is dropped.

### Messages

```
helper → mod: ready | status{text} | segment{text} | speaking | spoke
              | interrupted | error{message}
mod → helper: listen | pause | say{text} | speak{text} | stop | exit
```

### Transcript file

Written as the session goes, so a crash or closed terminal loses nothing.
Created as `~/Journal/YYYY-MM-DD HHMM.md`; the header is added and the file
renamed to `YYYY-MM-DD HHMM <title>.md` when the session ends.

```markdown
---
date: 2026-12-07T21:30
tags: [mood/hopeful, moving, family]
---
# Feeling stuck about the move

Two or three sentences of summary.

---

**You:** …

**Claude:** …
```

## Errors

- A server that will not start within its timeout: the status says which,
  and `/journal` stops without opening an entry.
- Parakeet failing on one segment: the segment is dropped with a toast
  ("Didn't catch that"); listening continues.
- Qwen3-TTS failing mid-answer: the answer stays on screen, a toast says so,
  and listening resumes.
- The helper exiting unexpectedly: the transcript so far is already on disk;
  the status shows the error and the session ends without a header.

## Testing

- Unit tests for the pure parts: the question-or-request rule, the
  transcript formatter, sentence splitting, and the VAD segmenter fed a
  recorded WAV fixture.
- A `claude plugin test` for the mod: a fake helper emitting scripted
  events; checks that statements are buffered, a question submits, the tool
  guard denies writes and paths outside `~/Journal`, and ending writes the
  file.
- A manual end-to-end session with real audio.

## Settled while planning

- **Space and Esc:** a band Button's `hotkey` never fires from the prompt
  box, and a space is refused, so Stop and End & save are band buttons and
  `/journal end`.
- **Parakeet:** `ghcr.io/achetronic/parakeet:0.12.0-cuda`, prebuilt, health
  at `/health` → `{"status":"ok"}`. groxaxo's server has no published image.
- **Mod messaging:** `$.process.open` / `send` / `read` hold the helper on
  both pipes; `$.fs.write` writes the whole file and `$.fs.rename` renames.
- **Installing:** the repository is the plugin; it is added as a local
  marketplace and installed, so edits are read from the folder.

## Out of scope

- Remembering past entries automatically (Claude searches when needed).
- A smarter end-of-turn detector (such as Pipecat's Smart Turn). Revisit if
  rhetorical questions trigger replies too often.
- Languages other than English, mobile or desktop app surfaces, and sharing
  the mod.
