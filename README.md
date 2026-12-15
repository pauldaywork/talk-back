# Talk Back

A Claude Code mod that starts a two-way spoken conversation. Start a Claude session and type `/talk-back`, talk, and Claude talks back.

- TTS, VAD and STT are local and fit on an 8 GB GPU.
- Claude for generating text response.
- Each session is saved as a markdown entry in `.conversations/`, in the folder you started Claude from.

## Important requirements

- **Linux only**, with PipeWire (`pw-record`, `pw-play`). No macOS or Windows.
- **An NVIDIA GPU with 8 GB of VRAM**, ~6.5 GB of it free while talking.
- **NVIDIA driver 600 or later (CUDA 13.3).** The voice image is built for
  CUDA 13; you don't need the CUDA toolkit, only the driver. On an older
  driver, see **Containers** under [Configuration](#configuration) to use the `cuda12` image.
- **Docker and the NVIDIA Container Toolkit**, so containers can use the GPU.
- **~2.3 GB of disk** for the voice model, plus the two Docker images.
- [Bun](https://bun.sh) and Claude Code, signed in.

## What a session is like

```text
You type:   /talk-back
Claude:     "Evening. What's on your mind?"
You:        "I keep putting off the decision about the move."
            (a statement: Claude keeps listening)
You:        "What do you think is going on there?"
Claude:     "It sounds like dread of one part of it. Which part do you avoid picturing?"
You:        "Having to pack so much stuff, I suppose. Can we leave it there?"
Claude:     "Of course. Shall I save this?"
You:        "Yes."
Claude:     "Saved. Sleep well."
```

It saves `.conversations/2026-12-07 2130 Putting off the move.md`:

```markdown
---
date: 2026-12-07T21:30
tags: [mood/uneasy, moving, prompt/reflective]
---
# Putting off the move

You keep avoiding the decision about the move. The part you dread is
all the packing involved.

---

**You:** I keep putting off the decision about the move. What do you think is going on there?

…
```

The entry is written as you talk, so a crash loses nothing. The
`prompt/` tag names the system prompt the conversation ran under.

## Install

You need everything in [Important requirements](#important-requirements).

**Install the plugin:**

```bash
claude plugin marketplace add pauldaywork/talk-back
claude plugin install talk-back@pauldaywork
```

Update later with `claude plugin marketplace update pauldaywork`.

**Start:**

```bash
cd ~/notes && claude
```

Then type `/talk-back`.

- Entries go to `.conversations/` in that folder, made on the first
  `/talk-back`. Start Claude in the same folder next time, so Claude can
  search your earlier entries.
- If that folder is a git repository, add `.conversations/` to its
  `.gitignore` so entries aren't committed.
- The first run installs packages, downloads two Docker images, and
  downloads the voice model (~2.3 GB) to `~/models/qwen3-tts`. It gives up
  after 5 minutes per image. On a slow connection, pull them first:

  ```bash
  docker pull ghcr.io/achetronic/parakeet:0.12.0-cuda
  docker pull ghcr.io/serveurpersocom/qwentts.cpp:cuda13-2edb35f87b709a070b2d5379f77e5c52a1daa585
  ```

- After that, `/talk-back` starts in a few seconds.

**Optional: a `talk-back` command.** It starts a session in the current
folder. Add this to `~/.bashrc`:

```bash
alias talk-back='claude "/talk-back"'
```

Or run `./setup.sh` from a clone. It checks the requirements and adds the
alias. `--pull` also downloads the images.

## Using it

| To | Do this |
| --- | --- |
| Think aloud | Just talk. Pauses under 6 s are fine. |
| Get a reply | Ask a question or say "what do you think", "tell me", "can you"… then pause 2 s. Or stay silent for 6 s. |
| Ramble | Say "I'm going to ramble for a bit…". No reply, however long you pause or whatever you ask, until you end a sentence with "I'm done", then the usual 6 s of silence. The band shows **🎙 Rambling** while it is on. `/talk-back ramble off` turns this off; takes effect at the next `/talk-back`. |
| Answer Claude | Up to three words ("Yes.") gets a reply after 2 s. Longer answers wait as usual. |
| Interrupt | Say "stop", or press **Stop**. |
| Look back | Ask "what did I say about the move last month?" |
| Finish | Say "Can we stop there?" Claude asks "Shall I save this?" Say "Yes." The question, your yes and the goodbye stay out of the entry, and so does a message that only asks to stop or save. |
| New topic | Say "Can we change topic?" or "I want to start a new chat." Claude saves this conversation as its own entry without asking, and the next things you say go to a new one. The voice keeps running. |
| Finish now | Press **End & save**, or type `/talk-back end`. |
| Pick the mic | `/talk-back mic` lists mics. `/talk-back mic 2` picks one. `0` = system default. |
| Test the mic | `/talk-back mic test` records 4 s, plays it back, and says if it's too quiet. |
| Pick the voice | `/talk-back voice` lists voices. `/talk-back voice sohee` picks one; the default is `dylan`. |
| Test the voice | `/talk-back test short`, `medium` or `long` speaks a sample reply of one paragraph, two or five with the current voice and tone, in blocks, the way a reply is spoken. `short` is the default. |
| Pick the tone | `/talk-back tone` lists tones. `/talk-back tone quiet` picks one; the default is `warm`. Takes effect at the next `/talk-back`. |
| Set the paragraph pause | `/talk-back pause` shows the silence added after a paragraph. `/talk-back pause 0.5` sets it in seconds, decimals allowed, 0 to 10; the default is `1`. Takes effect at the next `/talk-back`, and at once for `/talk-back test`. |
| Debug beeps | `/talk-back debug true` plays a high beep before each block of speech sent to the TTS and a low one after, so you can tell the helper's pauses from the voice's own. `/talk-back debug` shows the setting; the default is `false`. Takes effect at the next `/talk-back`, and at once for `/talk-back test`. |
| Pick the system prompt | `/talk-back prompt` lists the prompts in `hooks/lib/prompts.ts`. `/talk-back prompt original` picks one; the default is `reflective`. Takes effect at the next `/talk-back` and holds for the whole conversation. `reflective` reflects back what it heard, asks at most one question and doesn't flatter you; `original` is the earlier prompt, which just keeps the conversation going. |

**Band buttons:** click them, or press Ctrl+X, Tab to the button, then Enter.

**The band above the prompt:**

| Band | Meaning |
| --- | --- |
| `Starting voice services…` | The containers are starting |
| `Listening` | Your words are being written down |
| `Rambling: say "I'm done" for a reply` | Ramble mode is on: no reply until you say "I'm done" |
| `Thinking…` | Claude is replying |
| `Speaking` | Claude is talking. Say "stop" to interrupt. |
| `⚠ …` | The session ended on an error |

**Good to know:**

- You can type during a session. Claude answers aloud.
- During a session Claude can only read `.conversations` in the current
  folder. Other tools are blocked.
- Entries are named `YYYY-MM-DD HHMM <title>.md`. A crashed session keeps
  the name without a title. A taken name gets ` (2)`.

## How it works

```mermaid
flowchart LR
    Claude["Claude<br/>(text only)"]
    Conversation[(".conversations/*.md")]

    subgraph cc["Claude Code"]
        Mod["the mod<br/>hooks/"]
    end

    subgraph local["Your machine"]
        Helper["the helper<br/>helper/ (Bun)"]
        Mic["pw-record"]
        VAD["Silero VAD"]
        STT["Parakeet<br/>Docker :5092"]
        TTS["Qwen3-TTS<br/>Docker :8881"]
        Play["pw-play"]
    end

    Mod <-->|"JSON lines"| Helper
    Mod <-->|"turns and replies"| Claude
    Mod -->|"writes"| Conversation
    Mic --> Helper
    Helper <--> VAD
    Helper <-->|"speech → text"| STT
    Helper <-->|"text → speech"| TTS
    Helper --> Play
```

- **The mod** runs in Claude Code. It adds `/talk-back` and the band, decides
  when to send your words to Claude, writes the entry, and blocks other
  tools.
- **The helper** owns the mic, speakers and containers. Silero detects
  speech, a 2 s pause ends a stretch, and Parakeet turns it into text.
  At start-up it sends each model a tiny request, so the first turn isn't
  slowed by a cold start.
- **Replies:** a question or request phrase is sent after 2 s. Anything else
  is sent after 6 s of silence. The rule is in `hooks/lib/turnRule.ts`.
- **Speaking:** Qwen3-TTS speaks the reply as Claude writes it, not after
  the turn, in blocks: two sentences first so speech starts quickly, then
  whole paragraphs until a block has at least four sentences. Blocks keep the
  voice steadier than sentences sent one by one. Between blocks the helper
  adds silence, about 1.2 s after a paragraph (`/talk-back pause` sets it) and 0.5 s mid-paragraph. The
  constants are in `helper/speaker.ts`. The odd loud sigh the voice makes in
  place of a word is silenced (`helper/sighGate.ts`). While Claude talks, the helper listens for
  "stop", which also drops the rest of the reply.

## Configuration

**Voice:** Qwen3-TTS 1.7B CustomVoice through
[qwentts.cpp](https://github.com/ServeurpersoCom/qwentts.cpp). Pick `dylan`
(the default), `ryan`, `sohee` or `eric` with `/talk-back voice`. `ryan` is the only native English
speaker; `dylan` and `eric` are Chinese (Beijing and Sichuan dialect). Each block is sent with the instruction of the tone picked with
`/talk-back tone` (the table is in `shared/voices.ts`). The tone changes
only how the voice sounds, not what Claude says.

| Tone | For | Instruction |
| --- | --- | --- |
| `warm` (default) | Personal | Speak in a warm, kind, and friendly tone with very calm energy, using minimal pitch variation and a flat, even delivery. |
| `calm` | Settling a busy mind | Speak in a calm, relaxed, peaceful tone, slowly and evenly. |
| `gentle` | Tender or vulnerable topics | Speak gently and kindly, with tender, patient care. |
| `quiet` | Late-night wind-down | Speak softly and slowly, in a hushed, soothing tone. |
| `bright` | Morning pages, gratitude | Speak in a light, cheerful, friendly tone. |
| `steady` | Hard feelings, venting | Speak in a grounded, steady, reassuring tone. |
| `brisk` | Work: stand-ups, briefings | Speak clearly and efficiently, at a brisk, confident pace. |
| `focused` | Work: thinking a problem through | Speak in a calm, neutral, measured tone, with even pacing. |
| `coach` | Work: prepping a talk or hard conversation | Speak in an upbeat, encouraging, energetic tone. |

**Containers:** the helper uses any healthy server on these ports, then a
container with these names, and otherwise creates one:

```bash
docker run -d --name qwen3-tts --restart unless-stopped --gpus all \
  -p 127.0.0.1:8881:8080 -v ~/models/qwen3-tts:/models:ro \
  -e MODEL_PATH=/models/qwen-talker-1.7b-customvoice-Q8_0.gguf \
  -e CODEC_PATH=/models/qwen-tokenizer-12hz-Q8_0.gguf \
  -e TTS_LANG=English -e MODEL_ALIAS=qwen3-tts \
  ghcr.io/serveurpersocom/qwentts.cpp:cuda13-2edb35f87b709a070b2d5379f77e5c52a1daa585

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
- VRAM: Parakeet ~2.7 GB, up to ~3.7 GB; Qwen3-TTS ~2.9 GB.
- The `cuda13` image needs NVIDIA driver 600 or later (CUDA 13.3). On an
  older driver, create `qwen3-tts` with the `cuda12-…` tag instead.
- The model files come from
  [Serveurperso/Qwen3-TTS-GGUF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF).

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
- **Entries** are plain files in `.conversations/` in the folder you started
  Claude from, stored nowhere else.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `⚠ The microphone stopped` | Check `pw-record` works: `pw-record --rate 16000 /tmp/t.wav`, talk, Ctrl-C, `pw-play /tmp/t.wav`. |
| `Listening`, but nothing is heard | Wrong or muted mic. Check `/talk-back mic` and `/talk-back mic test`. |
| Bluetooth headset mic not listed | Switch it to headset mode (below). |
| `⚠ … didn't become healthy` | Check `docker logs parakeet` or `docker logs qwen3-tts`. On the first run, the image is usually still downloading. |
| `⚠ docker run … failed` | Usually the NVIDIA Container Toolkit is missing, or the port is in use. |
| Parakeet out of GPU memory | Check `nvidia-smi`. Then `docker rm -f parakeet`, and the next `/talk-back` recreates it correctly. |
| "Didn't catch that" toast | Say it again. If it keeps happening, check `docker logs parakeet`. |
| Claude stops itself mid-reply | The mic heard "stop" from the speakers. Use headphones. |
| Claude replies too early or late | Change the timing settings above. |
| "Claude can only read …/.conversations" | A session is still running. Type `/talk-back end`. |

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
- A symlink inside `.conversations` that points elsewhere is followed.
- talk-back refuses to start if `.conversations` itself is a symlink.
- One session at a time.

## Development

```bash
bun run test                     # unit tests and plugin tests
TALKBACK_LIVE=1 bun test ./helper # live tests: need both containers, make sound
```

- `helper/listen.spec.ts` tests the whole listening path with Qwen3-TTS's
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
  the helper. `tts`: the first sentence went to Qwen3-TTS. `audio`: its first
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
hooks/             the mod: /talk-back, the band, the tool guard
  settings.ts      /talk-back mic, voice and tone
  lib/             session, reply rule, prompts, entry format, mic list
shared/            used by both: the mod–helper protocol, voices and tones
helper/            the helper: mic, Silero, Parakeet, Qwen3-TTS, speakers
models/            the Silero model
types/             state types for the band
docs/superpowers/  design spec and implementation plan
docs/research/     research reports and their notes (where deep-research writes)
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

Runs on, downloaded at setup and not included:

- [achetronic/parakeet](https://github.com/achetronic/parakeet), Apache 2.0,
  serving NVIDIA's
  [Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3),
  CC-BY-4.0.
- [qwentts.cpp](https://github.com/ServeurpersoCom/qwentts.cpp) by
  ServeurpersoCom, MIT, serving
  [Qwen3-TTS 1.7B CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice)
  by the Qwen team, Apache 2.0, as
  [Serveurperso/Qwen3-TTS-GGUF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF).
