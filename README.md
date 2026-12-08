# talk-back

A spoken journal that lives in Claude Code. Type `/journal`, and Claude says
hello out loud and listens. You think aloud for as long as you like; when you
ask something, Claude answers in a voice, then goes back to listening. When
you wrap up, the whole conversation is saved as a markdown entry in
`~/Journal`.

It is for reflection, not coding: your hands stay off the keyboard, and a
thoughtful listener is there when you want one. The microphone, speech
recognition and voice all run on your own machine. Only the text of the
conversation goes to Claude.

**Runs on Linux only, with PipeWire and an NVIDIA GPU.** macOS and Windows
are not supported (see [Known limits](#known-limits)).

## What a session is like

```text
You type:   /journal
Claude:     "Evening. What's on your mind?"
You:        "I keep putting off the decision about the move. Every time I
             sit down to think about it I end up doing something else."
            (Claude stays quiet: that was a statement, so you can keep going.)
You:        "What do you think is going on there?"
Claude:     "It sounds less like indecision and more like dread of one part
             of it. Which part do you avoid picturing?"
You:        "Telling my mother, I suppose. Can we leave it there for today?"
Claude:     "Of course. Shall I save this?"
You:        "Yes."
Claude:     "Saved. Sleep well."
```

And this is the file it leaves in `~/Journal`, named
`2026-12-07 2130 Putting off the move.md`:

```markdown
---
date: 2026-12-07T21:30
tags: [mood/uneasy, moving, family]
---
# Putting off the move

You keep avoiding the decision about the move. Talking it through, the part
you dread is telling your mother, not the move itself.

---

**Claude:** Evening. What's on your mind?

**You:** I keep putting off the decision about the move. Every time I sit down to think about it I end up doing something else. What do you think is going on there?

**Claude:** It sounds less like indecision and more like dread of one part of it. Which part do you avoid picturing?

**You:** Telling my mother, I suppose. Can we leave it there for today?

**Claude:** Of course. Shall I save this?

**You:** Yes.

**Claude:** Saved. Sleep well.
```

The entry is written as you go, not only at the end, so a crash loses nothing
you said.

## Quick start

### 1. What you need

- Linux with **PipeWire**: `pw-record` and `pw-play` on your `PATH`, and a
  working default microphone and output.
- An **NVIDIA GPU**, with **Docker** and the **NVIDIA Container Toolkit**.
  About 3.6 GB of free VRAM.
- **Bun**.
- **Claude Code**, signed in.

Two quick checks:

```bash
docker run --rm --gpus all ubuntu nvidia-smi   # Docker can see the GPU
pw-record --rate 16000 /tmp/test.wav           # talk, Ctrl-C, then: pw-play /tmp/test.wav
```

### 2. Install the plugin

The repository is its own plugin marketplace, `pauldaywork`:

```bash
claude plugin marketplace add pauldaywork/talk-back
claude plugin install talk-back-journal@pauldaywork
```

`claude plugin marketplace update pauldaywork` fetches new versions
later.

### 3. First run

```bash
mkdir -p ~/Journal && cd ~/Journal && claude
```

Then type `/journal`.

The first `/journal` sets talk-back up: it makes `~/Journal` and installs
the helper's packages with `bun install`. Then the band shows
`Starting voice services…` while the helper pulls the Parakeet image (about
5 GB) and, if you don't already run Kokoro, its image too (about the same).
It waits up to five minutes per service, then gives up with an error in the
band. On a slow connection, pull them first and run `/journal` again:

```bash
docker pull ghcr.io/achetronic/parakeet:0.12.0-cuda
docker pull ghcr.io/remsky/kokoro-fastapi-gpu:latest
```

### 4. Optional: a `journal` command

This alias starts Claude in `~/Journal` with `/journal` already sent, and
leaves your shell where it was:

```bash
alias journal='(cd ~/Journal && claude "/journal")'
```

Put it in `~/.bashrc` yourself, or, from a clone of the repository, run
`./setup.sh`. It checks for everything in step 1 and adds the alias between
`# >>> talk-back >>>` markers, replacing them on every run so it never
doubles up; `./setup.sh --pull` also pulls the two images.

### Working on talk-back

To run your own clone, so edits take effect at the next Claude start, add
the clone as the marketplace in place of GitHub:

```bash
git clone git@github.com:pauldaywork/talk-back.git ~/Projects/talk-back
claude plugin marketplace add ~/Projects/talk-back
claude plugin install talk-back-journal@pauldaywork
```

After that the containers stay up (`--restart unless-stopped`) and `/journal`
starts in a few seconds. Claude greets you, the band shows `Listening`, and
you talk.

Start Claude in `~/Journal` as shown: when you ask about an earlier entry,
Claude searches the folder it was started in.

## How a conversation works

| You want to | Do this | What happens |
| --- | --- | --- |
| Think aloud | Just talk. Pauses under 6 s are fine. | Each stretch of speech is written to the entry after a 2 s pause. Claude stays quiet. |
| Get a reply | End on a question, or a request such as "what do you think", "any thoughts", "tell me", "help me", "can you", then pause 2 s. Or however you ended, stay silent for 6 s. | Everything you said since Claude last spoke is sent as one turn. Claude answers aloud. |
| Answer Claude's question | Say it. A short answer of three words or fewer ("Yes.", "No thanks.") goes after the pause. | A longer answer is treated as thinking aloud: it waits until you ask something. |
| Interrupt | Say "stop", or press the band's **Stop** button. | Claude stops talking and listens again. |
| Look back | Ask: "what did I say about the move last month?" | Claude searches and reads earlier entries in `~/Journal`. |
| Finish | Say you're done in a way that gets a reply: "Can we stop there?" or "Can you save this?" (after 2 s), or "I'm done for today." (after 6 s). Claude asks "Shall I save this?"; say "Yes." | Claude titles and saves the entry, says goodbye, and the mic closes. |
| Pick the mic | `/journal mic` lists them; `/journal mic 2` picks one, `/journal mic 0` follows the system default. | Kept across sessions; used from the next `/journal`. An unplugged pick falls back to the system default, with a toast. |
| Test the mic | `/journal mic test` | Records 4 s from the chosen mic, plays it back, and says how loud it was (peak and RMS in dBFS) with a verdict: silent, quiet or fine. Not while a session runs. |
| Finish right now | Press **End & save**, or type `/journal end`. | The entry is saved at once, with a title, summary and tags from a quick model call. No spoken goodbye. |

To press a band button (**Stop**, **End & save**), click it, or press
**Ctrl+X** then **Tab** to move the focus into the band, Tab to the button,
and Enter. `/journal end` does the same as **End & save** from the prompt.

The band above the prompt always says where you are:

| Band | Meaning |
| --- | --- |
| `Starting voice services…` | The containers are coming up. |
| `Listening` | The mic is live and your words are being written down. |
| `Thinking…` | Your turn went to Claude. The mic is not transcribed. |
| `Speaking` | Claude is talking. Only "stop" is listened for. |
| `⚠ …` | The session ended on an error; the message says why. |

A few details worth knowing:

- You can type during a session too. A typed message is recorded in the
  entry like a spoken one, and Claude answers it aloud.
- While a session runs, Claude can only Read, Grep and Glob inside
  `~/Journal`. Every other tool is denied until the session ends.
- Entries are named `YYYY-MM-DD HHMM <title>.md`. Until an entry has a
  title it is `YYYY-MM-DD HHMM.md`, with only the date in its front matter,
  and that is how a crashed session stays. A name already taken gets ` (2)`,
  ` (3)`, so nothing is ever written over.
- If the quick model call fails on **End & save**, the entry is titled
  `Journal entry`, with no summary or tags.
- If you end before Claude has greeted you, no entry is written.

## How it works

```mermaid
flowchart LR
    Claude["Claude<br/>(conversation text only)"]
    Journal[("~/Journal/*.md")]

    subgraph cc["Claude Code"]
        Mod["the mod<br/>hooks/register.tsx"]
    end

    subgraph local["Your machine"]
        Helper["the helper<br/>helper/main.ts (Bun)"]
        Mic["pw-record<br/>microphone"]
        VAD["Silero VAD<br/>in-process, ONNX"]
        STT["Parakeet<br/>Docker, GPU, :5092"]
        TTS["Kokoro<br/>Docker, GPU, :8880"]
        Play["pw-play<br/>speakers"]
    end

    Mod <-->|"JSON lines<br/>stdin / stdout"| Helper
    Mod <-->|"your turns, Claude's replies"| Claude
    Mod -->|"writes the entry"| Journal
    Mic -->|"16 kHz PCM"| Helper
    Helper <-->|"is this speech?"| VAD
    Helper <-->|"WAV in, text out"| STT
    Helper <-->|"sentence in, PCM out"| TTS
    Helper -->|"24 kHz PCM"| Play
```

**The mod** (`hooks/`) runs inside Claude Code. It registers `/journal`,
draws the status band, and holds the conversation: it decides when what you
said becomes a turn for Claude, hands each of Claude's replies to the helper
to be spoken, writes the entry after every step, and denies every tool but
reading `~/Journal`. It also adds a system prompt for the session, which
asks Claude to talk like a thoughtful friend in short spoken sentences, and
a tool, `end_journal_session`, that Claude calls to save once you agree.

**The helper** (`helper/`) is a Bun program the mod starts for the length of
a session. It owns the microphone, the speakers and both containers. The two
talk in JSON lines, one object per line: the helper sends `ready`, `segment`,
`speaking`, `spoke`, `interrupted`, `quiet` and `error`; the mod sends `listen`,
`pause`, `speak`, `stop` and `exit`.

**Hearing.** `pw-record` streams the default microphone at 16 kHz. Silero
VAD, running in the helper itself, scores each 32 ms frame as speech or not.
A stretch of speech that ends in 2 s of silence is sent to Parakeet as a WAV
and comes back as text: one `segment`.

**Deciding.** The mod collects segments. When the last sentence heard ends in
a question mark or contains a request phrase, it sends everything collected
to Claude as your message. If neither happens, the helper sends `quiet`
after 6 s with no speech, and the mod sends what it has then. The question
rule is plain text matching, in `hooks/lib/turnRule.ts`.

**Speaking.** Claude's reply is stripped of any markdown, split into
sentences, and each sentence is streamed from Kokoro into one `pw-play`, so
the voice starts as soon as the first sentence is ready.

**Stopping.** While Claude speaks, the mic stays on with a shorter fuse: any
burst of speech is transcribed after 0.4 s of silence, and if it contains
"stop", playback is killed. A "stop" in the sentence Claude is saying at
that moment is ignored, so Claude can't interrupt itself.

## Configuration

**Voice.** The helper reads `~/.pi/speak.json`, the same file herdr-speak
uses, so both speak with one voice. It uses the `openai-compatible`
provider's settings and falls back to the defaults when the file or a key is
missing:

```json
{
  "providers": {
    "openai-compatible": {
      "baseUrl": "http://127.0.0.1:8880/v1",
      "model": "kokoro",
      "voice": "af_bella",
      "rate": 1.0
    }
  }
}
```

The values shown are the defaults. `rate` is the speaking speed.

**Containers.** The helper looks for healthy servers first, and only then
for containers by name. If a container with the name exists it is started;
if not, it is created like this:

```bash
docker run -d --name kokoro-tts --restart unless-stopped --gpus all \
  -p 127.0.0.1:8880:8880 ghcr.io/remsky/kokoro-fastapi-gpu:latest

docker run -d --name parakeet --restart unless-stopped --gpus all \
  -p 127.0.0.1:5092:5092 -e PARAKEET_WORKERS=1 \
  ghcr.io/achetronic/parakeet:0.12.0-cuda
```

So to change a container's settings, remove it and create your own under the
same name; the helper will use it. Parakeet's address is fixed at
`127.0.0.1:5092`.

**Why `PARAKEET_WORKERS=1`.** The Parakeet server starts several workers by
default, and that runs an 8 GB card out of memory. One worker is plenty for
one person talking. With it,
Parakeet takes about 2.7 GB of VRAM and Kokoro about 1 GB: roughly 3.6 GB
for both.

**A lighter Parakeet.** The server also has an `int8` model precision
(`PARAKEET_MODEL_PRECISION=int8`), which needs less memory. The `-cuda`
image is set to `fp32` and ships only the `fp32` model files, so `int8`
means supplying a container that has the `int8` model. talk-back has not
been run that way.

## Privacy

- Your **audio never leaves the machine**. The microphone stream, Silero,
  Parakeet and Kokoro are all local, the two servers listen on `127.0.0.1`
  only, and no audio is written to disk.
- The **text** of the conversation, what you said as transcribed and what
  Claude replied, goes to Anthropic, exactly as if you had typed it into
  Claude Code. So does the transcript when **End & save** asks a model for
  a title.
- When you ask about the past, Claude reads earlier entries, and what it
  reads becomes part of that conversation.
- **Entries** are plain markdown files in `~/Journal`. Nothing else stores
  them.

## Troubleshooting

**`⚠ The microphone stopped: …`** The recorder could not start or exited.
Check that `pw-record` is installed and that it can record on its own (the
check in the quick start). The session ends; the entry so far is saved.

**The band says `Listening` but nothing you say appears.** talk-back is
recording from the wrong mic, or it is muted or too quiet. `/journal mic`
shows which one it uses and lets you pick another, and `/journal mic test`
plays back what it hears. Check the level with `wpctl status` (each source
shows its volume).

**Bluetooth headphones' mic isn't listed.** Bluetooth headphones play in a
music mode (A2DP) that has no microphone. Switch them to headset mode, then
pick them with `/journal mic`:

```bash
pactl list cards short                                  # find the bluez_card name
pactl set-card-profile bluez_card.XX_XX_XX_XX_XX_XX headset-head-unit
```

Headset mode lowers playback quality for everything while it is on;
`a2dp-sink` in place of `headset-head-unit` switches back. A reconnect may
put them back in music mode. If they show as connected but PipeWire has no
device for them at all, another device (often a phone) holds their audio:
`bluetoothctl connect <address>` takes it back.

**`⚠ parakeet didn't become healthy within 300 s`** (or `kokoro-tts`). The
container did not come up. Look at why:

```bash
docker logs parakeet
docker logs kokoro-tts
```

On the first run it is usually the image still downloading. A
`docker run … failed` message in the band instead means Docker refused to
create the container; the end of Docker's own error follows it. The usual
causes are a missing NVIDIA Container Toolkit or a port already in use.

**Parakeet runs out of GPU memory.** `docker logs parakeet` shows the
allocation failing. Either something else is using the card (`nvidia-smi`
shows what), or a `parakeet` container exists that was created without
`PARAKEET_WORKERS=1`. Remove it and let the next `/journal` create it
properly:

```bash
docker rm -f parakeet
```

**"Didn't catch that: …" toasts.** Parakeet failed on one stretch of
speech; the message carries its answer. The session goes on, so say it
again. If every stretch fails, the container has probably died:
`docker logs parakeet`. A "Couldn't speak: …" toast is the same thing on
Kokoro's side.

**Claude cuts itself off.** With speakers, the microphone hears Claude, and
when the transcription of that contains "stop", playback stops. Wear
headphones, or turn on PipeWire's echo-cancel module.

**Claude replies too early, or not when you want.** The rule is in two
places. `silenceMs` in `LISTEN` in `helper/segmenter.ts` is the pause that
ends a stretch of speech (2000 ms): raise it if you pause long mid-thought.
`SHORT_ANSWER_WORDS` in `hooks/lib/turnRule.ts` is how long an answer to
Claude's question may be and still go at once (3), and the request phrases
are the `REQUESTS` list beside it. `REPLY_AFTER_SILENCE_MS` in
`helper/segmenter.ts` is the silence after which Claude replies however you
ended (6000 ms): raise it if Claude jumps in while you gather your thoughts,
lower it if you find yourself waiting.

**"During a journal session Claude can only read ~/Journal."** A session is
still running, and it denies every other tool. Type `/journal end`.

## Development

```bash
bun run test
```

That runs the Bun specs under `helper/` and `hooks/lib/`, then
`claude plugin test .` for the hooks. Tests that need the real servers and
speakers are skipped unless you ask for them:

```bash
TALKBACK_LIVE=1 bun test ./helper
```

The live tests need Kokoro and Parakeet running, and they make sound. The
one to know is `helper/listen.spec.ts`, which runs the whole listening path
with no microphone. It has Kokoro say "Today was a long day.", a pause,
"What do you think?", a pause, and "Yes.", writes that to a file, and feeds
the file to the real helper as its mic. Silero and Parakeet hear it and the
real session decides, with Claude's replies scripted. It passes when the
statement is held back, the question sends both sentences, and "Yes." goes
on its own after Claude's "Shall I save this?".

The file-as-microphone switch works outside tests too: set
`TALKBACK_MIC_PCM` to a raw 16 kHz mono 16-bit file and the helper plays it
in real time in place of `pw-record`, then silence.

`bun run helper` starts the helper by hand. It speaks JSON lines on stdin
and stdout, so `{"type":"speak","text":"Hello."}` followed by
`{"type":"exit"}` is a fair smoke test.

```text
talk-back/
├── .claude-plugin/
│   ├── plugin.json          the plugin manifest
│   └── marketplace.json     the marketplace, pauldaywork
├── hooks/
│   ├── hooks.json           names register.tsx as the mod
│   ├── register.tsx         /journal, the band, the tool guard, the save tool
│   ├── register.test.tsx    the hook tests `claude plugin test` runs
│   └── lib/
│       ├── session.ts       the conversation: turns, statuses, saving
│       ├── turnRule.ts      when what you said becomes a turn
│       ├── prompts.ts       the system prompt, greeting and title prompts
│       ├── transcript.ts    the entry's file name and markdown
│       ├── journalGuard.ts  which tool calls a session allows
│       ├── protocol.ts      the JSON-lines messages, both directions
│       └── status.ts        the band's states
├── helper/
│   ├── main.ts              the helper's loop: listen, speak, stop
│   ├── services.ts          starts and health-checks the two containers
│   ├── config.ts            reads ~/.pi/speak.json
│   ├── micTest.ts           records 4 s, plays it back, prints levels (/journal mic test)
│   ├── level.ts             peak and RMS levels, and the mic test's verdict
│   ├── mic.ts               pw-record, or a file, as 512-sample frames
│   ├── silero.ts            the voice detector
│   ├── segmenter.ts         frames into stretches of speech
│   ├── stt.ts               a stretch of speech to Parakeet
│   ├── speaker.ts           sentences to Kokoro to pw-play
│   └── speechText.ts        markdown stripping, sentences, "stop"
├── models/silero_vad.onnx   the Silero model
├── setup.sh                 optional: checks the requirements, adds the journal alias
├── types/index.d.ts         types the engine reads for the status band
└── docs/superpowers/        the design spec and the implementation plan
```

Specs sit beside the files they test, as `*.spec.ts`.

## Known limits

- **English only.** The request phrases and "stop" are English words in the
  code, and the default voice is an English one.
- **The turn rule reads words, not tone.** It can't tell a rhetorical
  question from a real one. A question Parakeet transcribes without its
  question mark, and with no request phrase, is answered only after the 6 s
  silence.
- **A plain goodbye may not be heard as one.** Nothing listens for
  "goodbye": it reaches Claude under the same rule as everything else, so a
  plain "Goodbye." is answered only after the 6 s silence. Ask ("can we stop
  there?") for a quicker end, or press **End & save**.
- **No talking over Claude.** Apart from "stop", what you say while the band
  shows `Thinking…` or `Speaking` is not transcribed.
- **"Stop" can be missed** when the sentence Claude is saying itself
  contains the word, since that is how its own voice is told from yours.
- **The folder guard is name-based.** It checks how a path or glob is
  spelled, not where it leads, so a symlink inside `~/Journal` that points
  elsewhere would be followed. The only caller is the model.
- **Linux, PipeWire and NVIDIA only.** There is no CPU path and no other
  audio backend.
- **The Kokoro image suits RTX 30 and 40 cards.** A 50-series card needs
  the `latest-cu128` tag; create the `kokoro-tts` container yourself with
  it.
- **Speech is cut into pieces by pauses.** A stretch with no 2 s pause is
  closed after ten minutes, and a sound shorter than a quarter of a second
  is dropped.
- **One session at a time.** A second `/journal` while one runs is refused.

## Licence

MIT, see [LICENSE](LICENSE). Two parts come from other MIT projects:

- `models/silero_vad.onnx` is the [Silero VAD](https://github.com/snakers4/silero-vad)
  model, Copyright (c) 2020-present Silero Team, MIT licensed.
- The markdown stripping in `helper/speechText.ts` is adapted from
  [privateer-speak](https://pi.dev/packages/privateer-speak) by Patrick
  (zahnno), MIT licensed, by way of herdr-speak.
