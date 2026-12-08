# talk-back

A spoken journal in Claude Code. Type `/journal`, talk, and Claude talks
back. Each session is saved as a markdown entry in `~/Journal`.

- For reflection, not coding.
- Mic, speech recognition and voice all run on your machine. Only the text
  goes to Claude.
- **Linux only, with PipeWire and an NVIDIA GPU.** No macOS or Windows.

## What a session is like

```text
You type:   /journal
Claude:     "Evening. What's on your mind?"
You:        "I keep putting off the decision about the move."
            (a statement: Claude keeps listening)
You:        "What do you think is going on there?"
Claude:     "It sounds like dread of one part of it. Which part do you avoid picturing?"
You:        "Telling my mother, I suppose. Can we leave it there?"
Claude:     "Of course. Shall I save this?"
You:        "Yes."
Claude:     "Saved. Sleep well."
```

It saves `~/Journal/2026-12-07 2130 Putting off the move.md`:

```markdown
---
date: 2026-12-07T21:30
tags: [mood/uneasy, moving, family]
---
# Putting off the move

You keep avoiding the decision about the move. The part you dread is
telling your mother, not the move itself.

---

**Claude:** Evening. What's on your mind?

**You:** I keep putting off the decision about the move. What do you think is going on there?

…
```

The entry is written as you talk, so a crash loses nothing.

## Install

**You need:**

- Linux with PipeWire (`pw-record`, `pw-play`)
- An NVIDIA GPU with ~3.6 GB free VRAM, Docker and the NVIDIA Container Toolkit
- [Bun](https://bun.sh)
- Claude Code, signed in

**Install the plugin:**

```bash
claude plugin marketplace add pauldaywork/talk-back
claude plugin install talk-back@pauldaywork
```

Update later with `claude plugin marketplace update pauldaywork`.

**Start:**

```bash
mkdir -p ~/Journal && cd ~/Journal && claude
```

Then type `/journal`.

- Start Claude in `~/Journal`, so Claude can search your earlier entries.
- The first run installs packages and downloads two Docker images (~10 GB).
  It gives up after 5 minutes per image. On a slow connection, pull them
  first:

  ```bash
  docker pull ghcr.io/achetronic/parakeet:0.12.0-cuda
  docker pull ghcr.io/remsky/kokoro-fastapi-gpu:latest
  ```

- After that, `/journal` starts in a few seconds.

**Optional: a `journal` command.** Add this to `~/.bashrc`:

```bash
alias journal='(cd ~/Journal && claude "/journal")'
```

Or run `./setup.sh` from a clone. It checks the requirements and adds the
alias. `--pull` also downloads the images.

## Using it

| To | Do this |
| --- | --- |
| Think aloud | Just talk. Pauses under 6 s are fine. |
| Get a reply | Ask a question or say "what do you think", "tell me", "can you"… then pause 2 s. Or stay silent for 6 s. |
| Answer Claude | Up to three words ("Yes.") gets a reply after 2 s. Longer answers wait as usual. |
| Interrupt | Say "stop", or press **Stop**. |
| Look back | Ask "what did I say about the move last month?" |
| Finish | Say "Can we stop there?" Claude asks "Shall I save this?" Say "Yes." |
| Finish now | Press **End & save**, or type `/journal end`. |
| Pick the mic | `/journal mic` lists mics. `/journal mic 2` picks one. `0` = system default. |
| Test the mic | `/journal mic test` records 4 s, plays it back, and says if it's too quiet. |

**Band buttons:** click them, or press Ctrl+X, Tab to the button, then Enter.

**The band above the prompt:**

| Band | Meaning |
| --- | --- |
| `Starting voice services…` | The containers are starting |
| `Listening` | Your words are being written down |
| `Thinking…` | Claude is replying |
| `Speaking` | Claude is talking. Say "stop" to interrupt. |
| `⚠ …` | The session ended on an error |

**Good to know:**

- You can type during a session. Claude answers aloud.
- During a session Claude can only read `~/Journal`. Other tools are blocked.
- Entries are named `YYYY-MM-DD HHMM <title>.md`. A crashed session keeps
  the name without a title. A taken name gets ` (2)`.

## How it works

```mermaid
flowchart LR
    Claude["Claude<br/>(text only)"]
    Journal[("~/Journal/*.md")]

    subgraph cc["Claude Code"]
        Mod["the mod<br/>hooks/"]
    end

    subgraph local["Your machine"]
        Helper["the helper<br/>helper/ (Bun)"]
        Mic["pw-record"]
        VAD["Silero VAD"]
        STT["Parakeet<br/>Docker :5092"]
        TTS["Kokoro<br/>Docker :8880"]
        Play["pw-play"]
    end

    Mod <-->|"JSON lines"| Helper
    Mod <-->|"turns and replies"| Claude
    Mod -->|"writes"| Journal
    Mic --> Helper
    Helper <--> VAD
    Helper <-->|"speech → text"| STT
    Helper <-->|"text → speech"| TTS
    Helper --> Play
```

- **The mod** runs in Claude Code. It adds `/journal` and the band, decides
  when to send your words to Claude, writes the entry, and blocks other
  tools.
- **The helper** owns the mic, speakers and containers. Silero detects
  speech, a 2 s pause ends a stretch, and Parakeet turns it into text.
  At start-up it sends each model a tiny request, so the first turn isn't
  slowed by a cold start.
- **Replies:** a question or request phrase is sent after 2 s. Anything else
  is sent after 6 s of silence. The rule is in `hooks/lib/turnRule.ts`.
- **Speaking:** Kokoro speaks the reply sentence by sentence as Claude
  writes it, not after the turn. While Claude talks, the helper listens for
  "stop", which also drops the rest of the reply.

## Configuration

**Voice:** read from `~/.pi/speak.json` (shared with herdr-speak). Defaults:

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

**Containers:** the helper uses any healthy server on these ports, then a
container with these names, and otherwise creates one:

```bash
docker run -d --name kokoro-tts --restart unless-stopped --gpus all \
  -p 127.0.0.1:8880:8880 ghcr.io/remsky/kokoro-fastapi-gpu:latest

docker run -d --name parakeet --restart unless-stopped --gpus all \
  -p 127.0.0.1:5092:5092 -e PARAKEET_WORKERS=1 \
  -e PARAKEET_LONG_AUDIO=true -e PARAKEET_CHUNK_SECONDS=30 \
  -e PARAKEET_CHUNK_OVERLAP_SECONDS=5 \
  ghcr.io/achetronic/parakeet:0.12.0-cuda
```

- To change settings, recreate the container with the same name.
- `PARAKEET_WORKERS=1` keeps it within an 8 GB GPU. The default runs out of
  memory.
- The chunk settings transcribe long speech in 30 s windows. Without them
  Parakeet's VRAM grows with the longest segment it has heard (6.5 GB seen).
- VRAM: Parakeet ~2.7 GB, up to ~3.7 GB; Kokoro ~1 GB.
- RTX 50-series: create `kokoro-tts` with the `latest-cu128` tag.

**Timing** (in code):

| Setting | Default | Change it if |
| --- | --- | --- |
| `silenceMs` in `helper/segmenter.ts` | 2000 ms | you pause long mid-sentence |
| `REPLY_AFTER_SILENCE_MS` in `helper/segmenter.ts` | 6000 ms | Claude jumps in, or you wait too long |
| `SHORT_ANSWER_WORDS` in `hooks/lib/turnRule.ts` | 3 | short answers to Claude go too early or too late |
| `REQUESTS` in `hooks/lib/turnRule.ts` | a list | you want more phrases that trigger a reply |

## Privacy

- **Audio never leaves your machine** and is never saved to disk.
- **Text** (your words as transcribed, and Claude's replies) goes to
  Anthropic, like any Claude Code chat. Earlier entries Claude reads do too.
- **Entries** are plain files in `~/Journal`, stored nowhere else.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `⚠ The microphone stopped` | Check `pw-record` works: `pw-record --rate 16000 /tmp/t.wav`, talk, Ctrl-C, `pw-play /tmp/t.wav`. |
| `Listening`, but nothing is heard | Wrong or muted mic. Check `/journal mic` and `/journal mic test`. |
| Bluetooth headset mic not listed | Switch it to headset mode (below). |
| `⚠ … didn't become healthy` | Check `docker logs parakeet` or `docker logs kokoro-tts`. On the first run, the image is usually still downloading. |
| `⚠ docker run … failed` | Usually the NVIDIA Container Toolkit is missing, or the port is in use. |
| Parakeet out of GPU memory | Check `nvidia-smi`. Then `docker rm -f parakeet`, and the next `/journal` recreates it correctly. |
| "Didn't catch that" toast | Say it again. If it keeps happening, check `docker logs parakeet`. |
| Claude stops itself mid-reply | The mic heard "stop" from the speakers. Use headphones. |
| Claude replies too early or late | Change the timing settings above. |
| "Claude can only read ~/Journal" | A session is still running. Type `/journal end`. |

**Bluetooth headset mode** (music mode has no mic):

```bash
pactl list cards short          # find bluez_card.XX_XX_…
pactl set-card-profile bluez_card.XX_XX_XX_XX_XX_XX headset-head-unit   # a2dp-sink switches back
```

- Headset mode lowers playback quality.
- Reconnecting may switch it back to music mode.
- If PipeWire doesn't show the headset at all, `bluetoothctl connect <address>`.

## Known limits

- English only.
- Replies are decided by words, not tone of voice.
- "Goodbye" isn't special. Ask "Can we stop there?" or press **End & save**.
- You can't talk over Claude, except to say "stop".
- "Stop" is ignored if Claude is saying "stop" at that moment.
- A symlink inside `~/Journal` that points elsewhere is followed.
- One session at a time.

## Development

```bash
bun run test                     # unit tests and plugin tests
TALKBACK_LIVE=1 bun test ./helper # live tests: need both containers, make sound
```

- `helper/listen.spec.ts` tests the whole listening path with Kokoro's
  voice from a file instead of a mic.
- `TALKBACK_MIC_PCM=<file>` makes the helper use a raw 16 kHz mono 16-bit
  file as its mic.
- `bun run helper` starts the helper by hand. Send it
  `{"type":"speak","text":"Hello."}` then `{"type":"exit"}`.

**Latency log:** the helper appends one line per spoken turn to
`~/.cache/talk-back/latency.log` (`$XDG_CACHE_HOME` if set). Timings only,
never words:

```text
2026-12-09T10:00:00.900Z closed=2000 text=2180 asked=2185 first=3600 tts=3720 audio=4000 done=9000 spoke speech=4.2s reply=27ch
```

- The time is your last speech frame; each number is ms after it.
- `closed`: the 2 s pause ended the stretch. `text`: Parakeet answered.
  `asked`: the turn went to Claude. `first`: Claude's first words reached
  the helper. `tts`: the first sentence went to Kokoro. `audio`: its first
  sound came back. `done`: the reply finished (`spoke`) or was stopped
  (`interrupted`).
- `speech` is the last stretch's length, `reply` the reply's characters.
- A stage that didn't happen is left out. The greeting and typed turns
  aren't logged.

**Use your own clone** (changes apply on the next Claude start):

```bash
git clone git@github.com:pauldaywork/talk-back.git ~/Projects/talk-back
claude plugin marketplace add ~/Projects/talk-back
claude plugin install talk-back@pauldaywork
```

**Layout:**

```text
.claude-plugin/    plugin and marketplace manifests
hooks/             the mod: /journal, the band, the tool guard
  lib/             session, reply rule, prompts, entry format, mic list
helper/            the helper: mic, Silero, Parakeet, Kokoro, speakers
models/            the Silero model
types/             state types for the band
docs/superpowers/  design spec and implementation plan
setup.sh           optional requirement check and alias
```

Tests sit beside the files they test, as `*.spec.ts`.

## Licence

MIT, see [LICENSE](LICENSE). Includes:

- [Silero VAD](https://github.com/snakers4/silero-vad) model, © 2020-present
  Silero Team, MIT.
- Markdown stripping adapted from
  [privateer-speak](https://pi.dev/packages/privateer-speak) by Patrick
  (zahnno), MIT.
