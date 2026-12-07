# talk-back

A hands-free spoken journal in Claude Code. You talk, Claude answers aloud as
a conversation partner, and each session is saved as a markdown entry in
`~/Journal`. It is for reflection only.

Speech to text is NVIDIA Parakeet, text to speech is Kokoro, and voice
activity detection is Silero. All three run on your machine.

## Requirements

- Bun.
- PipeWire (`pw-record` and `pw-play`), with a working microphone and speakers.
- Docker with the NVIDIA container toolkit and a GPU.
- Kokoro-FastAPI, the same server herdr-speak uses, on `127.0.0.1:8880`. The
  helper starts a container named `kokoro-tts` if there is none, from
  `ghcr.io/remsky/kokoro-fastapi-gpu:latest`.
- The Parakeet image `ghcr.io/achetronic/parakeet:0.12.0-cuda`, on
  `127.0.0.1:5092`. The helper pulls it and starts a container named
  `parakeet` on first use, so the first `/journal` waits for the download
  (up to 5 minutes before it gives up). The container runs with
  `-e PARAKEET_WORKERS=1`, because the default worker count runs out of
  memory on an 8 GB GPU. Kokoro and Parakeet together use about 3.5 GB of
  GPU memory.

Kokoro's URL, model, voice and speed are read from `~/.pi/speak.json` when it
exists (defaults: `af_bella`, `kokoro`, speed 1).

## Install

The repository is the plugin. It is added as a local marketplace, so edits
are read from the folder.

```bash
bun install
claude plugin marketplace add ~/Projects/talk-back
claude plugin install talk-back@talk-back-local
mkdir -p ~/Journal
```

## Use

```bash
cd ~/Journal && claude
```

Type `/journal`. The band above the prompt shows `Starting voice services…`
while the containers come up, then Claude greets you aloud and the band shows
`Listening`.

Talk as long as you like. Claude replies after you pause for 2 seconds, but
only when your last sentence is a question, or contains a request such as
"what do you think", "any thoughts", "tell me", "help me" or "can you". After
a plain statement it keeps listening and adds your next words to the same
turn. When Claude has just asked you something, a short answer of three
words or fewer ("Yes.", "No thanks.", "Go ahead.") is sent after the pause
too; a longer answer waits for your question as usual. The band shows
`Thinking…`, then `Speaking`.

To interrupt, say "stop" while Claude speaks, or press the band's Stop
button. Claude stops and listens again.

To end, say goodbye. Claude asks "Shall I save this?", and when you agree it
saves the entry, says goodbye and stops listening. You can also press the End
& save button, or run `/journal end`. These save at once, with a title,
summary and tags written by a model call over the transcript. If you end
before saying anything, no entry is written.

A word Parakeet can't make out, or an answer Kokoro can't speak, shows as a
toast and the session goes on. If the microphone or the voice helper stops,
the band shows why and the session ends.

While a session runs, Claude can only Read, Grep and Glob inside `~/Journal`,
so it can look up earlier entries when you ask. Every other tool is denied.

## Entries

Each session is written to `~/Journal` as it goes, as `YYYY-MM-DD HHMM.md`,
your words as soon as each pause ends. When it ends, a header is added and
the file is renamed `YYYY-MM-DD HHMM <title>.md`. A session that crashes
keeps the transcript without a header. A name already taken gets ` (2)`,
` (3)` and so on, so no entry is written over.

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

## Privacy

Audio and transcription stay on your machine: the microphone, the voice
detector, Parakeet and Kokoro all run locally. The text of the conversation
goes to Anthropic like any Claude chat. Entries stay in `~/Journal`.

## Tests

```bash
bun run test
```

This runs the Bun specs under `helper/` and `hooks/lib/`, then
`claude plugin test .` for the hooks. The live checks, which need Kokoro,
Parakeet and the speakers running, are skipped unless you set
`TALKBACK_LIVE=1`:

```bash
TALKBACK_LIVE=1 bun test ./helper
```

One of them, `helper/listen.spec.ts`, runs the listening path end to end
without a microphone. Kokoro says "Today was a long day.", then 2.5 s of
silence, then "What do you think?". The real helper hears that through
Silero and Parakeet and hands it to the real session. The test passes
when the statement is held back and the question sends both sentences
to Claude. Setting `TALKBACK_MIC_PCM` to a raw 16 kHz mono 16-bit file
makes the helper play that file as its microphone.
