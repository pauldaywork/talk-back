# Research plan: voice chat products survey

Research date: 2026-12-17.

## Question

Where do voice-in, voice-out conversation tools stand today? Which 30 are most used or most groundbreaking, and how natural and fast do their conversations feel?

## Columns

| ID | Column | What to record |
|---|---|---|
| F1 | Form | app, web app, desktop, device, feature inside a product |
| F2 | Open or closed | licence; open weights or code linked |
| F3 | Use case | general chat, companion, work admin, journaling, other |
| F4 | Pipeline | cascaded (STT → LLM → TTS), speech-to-speech, or half-cascade; the model if named |
| F5 | Response time | number, **measured** (by whom) or **claimed** (by maker), source |
| F6 | Interruption and turn-taking | barge-in; full-duplex; semantic or silence-based end of turn; backchannels |
| F7 | Privacy and local | where audio goes, retention, opt-outs, on-device or self-hosted option |
| F8 | Price | free tier, paid tier, voice limits |

Unknown is a valid answer; write "not published" and the sources checked.

## Ranking rule

1. Rank by the best use figure available: monthly or weekly active users stated by the maker, then app downloads from an analytics firm (Sensor Tower, Appfigures), then GitHub stars. Record the metric, its date and source; never compare across metrics without saying so.
2. A tool counts by the voice feature's use where that is published, otherwise by its host product's, marked "(host product)".
3. Up to 8 of the 30 may be included for breaking new ground (first full-duplex, fastest measured, new turn-taking method, local-first) even if less used; mark them ★ with a one-line reason.
4. Developer platforms (OpenAI Realtime API, Gemini Live API, ElevenLabs Agents, Hume EVI API, Deepgram, Cartesia, Ultravox, LiveKit, Pipecat) and speech models count only if people talk to them directly as users (a consumer app or public demo); otherwise they go in "what powers them".

## Categories

## 1. Big-lab assistant voice modes
ChatGPT Voice and OpenAI's newest voice release; Gemini Live; Claude voice; Microsoft Copilot Voice; Grok voice; Meta AI voice; Perplexity voice; Le Chat voice; Doubao; Qwen / Tongyi; DeepSeek if it has voice.

## 2. Device and OS assistants
Siri (Apple Intelligence, the latest Siri); Alexa+; Gemini for Home / Google Assistant; Meta Ray-Ban and other glasses; Samsung (Bixby / Galaxy AI); car assistants if a big one shipped an LLM voice.

## 3. Companions and conversation-first apps
Sesame (Maya / Miles); Hume (EVI app or demo); Pi; Character.ai voice calls; Replika; Nomi; Tolan; Talkie / MiniMax; any others found.

## 4. Journaling, reflection, coaching and work admin
Rosebud; Reflection; Mindsera; Stoic; Day One; voice coaching and therapy-style apps (e.g. Ash, Wysa if voice); language tutors with voice conversation (Duolingo Video Call, Speak, Praktika); work admin voice agents (calendar, email, meetings) used directly.

## 5. Open source and frontier
Moshi and Unmute (Kyutai); Open WebUI voice call; Home Assistant Assist voice; Ultravox; LM Studio / Ollama voice front ends; open full-duplex models with public demos (e.g. MiniCPM-o, GLM-4-Voice, Qwen-Omni, Step-Audio); academic full-duplex systems with a demo.

## Search queries

For each candidate: `<name> voice latest release 2026`, `<name> voice mode latency`, `<name> interrupt voice`, `<name> privacy voice recordings`, `<name> monthly active users`, `<name> downloads Sensor Tower`. Then, across the field:
- `OpenAI new voice 2026` (site:openai.com), `ChatGPT voice update December 2026`
- `speech-to-speech latency benchmark 2026`, `voice agent latency leaderboard`, `Artificial Analysis speech to speech`
- `full-duplex spoken dialogue benchmark`, `Full-Duplex-Bench`, `turn-taking evaluation voice assistant`
- `most popular AI voice assistant apps 2026 downloads`, `AI companion app voice usage 2026`
- `voice journaling app AI talk back`, `AI voice journal conversation app`

## Per-tool template

### <Tool name>
- Maker:
- Latest release: <what, date> — <primary source URL>
- Use: <figure, metric, date> — <source URL>
- ★ New ground: <reason, or "no">
- F1 Form:
- F2 Open or closed:
- F3 Use case:
- F4 Pipeline: — <source>
- F5 Response time: <value> measured|claimed — <source>
- F6 Interruption and turn-taking: — <source>
- F7 Privacy and local: — <source>
- F8 Price: — <source>
- Notes:
