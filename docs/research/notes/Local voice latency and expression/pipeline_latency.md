# Pipeline latency and interruption handling in open-source voice-agent stacks (as of 8 December 2026)

Scope note: star counts and last-push dates were read from the GitHub API on 2026-12-08. "Vendor claim" marks numbers a project reports about itself with no independent check. Numbers quoted from a docs example are marked "illustrative". Where a source was only seen through a search summary and not opened, it is marked "secondary".

Project activity (evidence of "popular and maintained"):

| Project | Stars | Last push | Note |
|---|---|---|---|
| [pipecat-ai/pipecat](https://github.com/pipecat-ai/pipecat) | 17,652 | 2026-12-08 | active daily |
| [livekit/agents](https://github.com/livekit/agents) | 15,513 | 2026-12-08 | active daily |
| [huggingface/speech-to-speech](https://github.com/huggingface/speech-to-speech) | 13,976 | 2026-12-07 | active; fully local; closest to this project |
| [TEN-framework/ten-framework](https://github.com/TEN-framework/ten-framework) | 11,257 | 2026-12-07 | active |
| [KoljaB/RealtimeSTT](https://github.com/KoljaB/RealtimeSTT) | 10,273 | 2026-11-11 | |
| [KoljaB/RealtimeTTS](https://github.com/KoljaB/RealtimeTTS) | 4,064 | 2026-11-18 | |
| [KoljaB/RealtimeVoiceChat](https://github.com/KoljaB/RealtimeVoiceChat) | 3,884 | 2026-11-12 | README says no longer actively maintained; recent pushes are a relicense to Apache-2.0 |
| [kyutai-labs/unmute](https://github.com/kyutai-labs/unmute) | 1,570 | 2026-09-09 | last three commits are dependency and README housekeeping |
| [pipecat-ai/smart-turn](https://github.com/pipecat-ai/smart-turn) | 1,706 | 2026-11-09 | turn-detection model, v3.2 |
| [kyutai-labs/moshi](https://github.com/kyutai-labs/moshi) | 11,658 | 2026-09-09 | full-duplex reference |
| [NVIDIA/personaplex](https://github.com/NVIDIA/personaplex) | 12,432 | 2026-11-30 | full-duplex, Moshi-based |
| [SesameAILabs/csm](https://github.com/SesameAILabs/csm) | 14,764 | 2025-05-27 | no pushes for 18 months |

## 1. What end-to-end latency do the stacks report, and how does it break down by stage?

### Takeaway
Published cascaded-pipeline numbers cluster at roughly 1.2–1.5 s voice-to-voice with cloud models (best case about 0.5 s with co-located GPUs), and an independent listener-side measurement in November 2026 found 2.6–3.1 s medians for Pipecat and LiveKit in practice. In every breakdown the two largest stages are endpointing (300–550 ms) and LLM time to first token (550–650 ms); TTS first audio is 120–250 ms and audio buffering is tens of milliseconds.

### Cited Findings

Pipecat (Daily):
- The Pipecat maintainers' guide (first written February 2025, "This update was published in June 2026") gives this voice-to-voice budget: macOS mic input 40 ms, Opus encode 21, network 10, packet handling 2, jitter buffer 40, Opus decode 1, **transcription and endpointing 300**, **LLM TTFB 650**, **sentence aggregation 20**, **TTS TTFB 120**, Opus encode 21, packet handling 2, network 10, jitter buffer 40, Opus decode 1, macOS speaker output 15; the rows sum to 1,293 ms — [Voice AI & Voice Agents: An Illustrated Primer](https://voiceaiandvoiceagents.com/)
- The same guide states: "If you are building conversational AI applications, 1,500 ms voice-to-voice latency is an important target to aim for", and reports Pipecat agents reaching about 500 ms when all models are co-located in one GPU cluster — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Rule of thumb from the guide: "LLM time-to-first-token of 600 ms or less is fast enough for most voice AI use cases"; for reasoning models, time to first non-thinking token should be under about 700 ms — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Turn decision: a short (about 200 ms) VAD trigger plus the Smart Turn model gives "turn decisions in ~250ms from the time a user pauses while speaking"; older Pipecat VAD defaults used a 0.8 s stop threshold — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)

LiveKit Agents:
- A LiveKit-based agent with a local LLM and local TTS (Deepgram Nova 3 STT, Ministral 3B on Ollama, Pocket TTS; 5 sessions, 36 turns; 15 March 2026) measured, for simple turns, P50/P95: end-of-utterance delay 554/858 ms, LLM TTFT 566/2,246 ms, TTS TTFB 243/296 ms, perceived latency 1,392/3,384 ms. STT finalize time is folded into the end-of-utterance delay — [The Voice Agent Latency Playbook (Hugging Face blog, dvalle08)](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook)
- The same measurement for tool-call turns: about 1.7 s of silence before the spoken acknowledgement and about 1.4 s after the tool finished (P50) — [The Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook)
- LiveKit's own latency guide (13 April 2026) gives no millisecond budget. It rates agent–model co-location "Very high" impact, model choice "High", and STT and TTS model choice "Low" — [LiveKit field guide: understand and improve agent latency](https://livekit.com/field-guides/guide/understand-and-improve-agent-latency)
- LiveKit endpointing defaults: `min_delay` 0.5 s (0.3 s with the multimodal turn detector), `max_delay` 3.0 s (2.5 s with the turn detector) — [LiveKit turn-handling options reference](https://docs.livekit.io/reference/agents/turn-handling-options.md)

Independent comparison:
- An externally measured study (submitted 14 November 2026; 77 calls per architecture; Spanish phone negotiation) found median time to content response, measured on the listener's side: Pipecat 2,616.0 ms, LiveKit 3,090.0 ms, OpenAI's GPT-Live speech model 2,444.8 ms. A tool call added 0.9–1.1 s in every architecture — [arXiv:2611.19118](https://arxiv.org/abs/2611.19118)
- The same study found the frameworks' self-reported latency was shorter than the listener's measured wait by 9% (Pipecat) and 22% (LiveKit) — [arXiv:2611.19118](https://arxiv.org/abs/2611.19118)

Kyutai Unmute:
- "The TTS latency decreases from ~750ms when running everything on a single L40S GPU to around ~450ms on Unmute.sh" (multi-GPU). No STT or end-to-end figure is in the README — [kyutai-labs/unmute README](https://github.com/kyutai-labs/unmute)
- Kyutai STT (1B English/French model) has a fixed 500 ms delay: "words will be transcribed 500ms after they are said"; the 2.6B English model's delay is 2.5 s — [Kyutai STT](https://kyutai.org/stt)
- "Flush trick": after end of speech is predicted, the server is fed audio faster than real time. "The server runs at around 4x real time, so it can process this audio in around 125ms = 500ms/4", so the STT finalize wait drops from 500 ms to about 125 ms — [Kyutai STT](https://kyutai.org/stt)
- Kyutai's announcement says Unmute's response latency is below a second and the TTS starts speaking before the full text is generated (secondary: seen via search summary) — [Kyutai Unmute announcement](https://kyutai.org/2025/05/22/unmute.html)
- Unmute needs "a GPU with CUDA support and at least 16 GB VRAM"; per service: LLM 6.1 GB, STT 2.5 GB, TTS 5.3 GB — [kyutai-labs/unmute README](https://github.com/kyutai-labs/unmute)

Hugging Face speech-to-speech (fully local; default "Silero VAD → Parakeet TDT → Qwen3.5-4B → Qwen3-TTS", Kokoro optional):
- The README publishes no benchmark latency. Its latency-log documentation shows this example record (illustrative, not a benchmark): `stt=0.18s llm=1.24s llm_first_tts=0.42s tts_ttfa=0.12s e2e=2.01s vad_settle=0.61s vad_decision=0.36s hold=0.24s` — [speech-to-speech docs/response-latency.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/response-latency.md)
- VAD defaults: `--min_silence_ms` 64 ms, `--min_speech_ms` 384 ms. Smart Turn v3.2 then validates the end of speech; complete turns start processing immediately and hold output for `--speculative_reopen_ms` (800 ms); incomplete turns wait `--smart_turn_incomplete_delay_ms` (600 ms) before STT/LLM work starts, with output gated by `--smart_turn_max_wait_ms` (2 s) — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)
- Playback buffer: the packaged local client "buffers 196 ms of received audio" with the OpenAI-compatible TTS backend; other backends start playback immediately — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)

KoljaB RealtimeVoiceChat:
- The README reports no latency numbers. The code assumes a default downstream `pipeline_latency` of 0.5 s and measures the real LLM and TTS inference times at startup, logging "Full output pipeline latency: … (LLM: …, TTS: …)" — [transcribe.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/transcribe.py), [speech_pipeline_manager.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/speech_pipeline_manager.py)

TEN framework:
- The README calls its voice assistant "low-latency" and gives no millisecond figures — [TEN-framework/ten-framework](https://github.com/TEN-framework/ten-framework)
- Agora (TEN's sponsor) claims TEN VAD detects speech-to-silence transitions faster than Silero VAD, which it says can lag by several hundred milliseconds (vendor claim on the vendor's own test set; secondary) — [Agora blog on TEN VAD and Turn Detection](https://www.agora.io/en/blog/making-voice-ai-agents-more-human-with-ten-vad-and-turn-detection)

### Inferences
- In the Pipecat table the model-side rows (300 + 650 + 20 + 120 = 1,090 ms) dominate; device and transport add about 200 ms. In talk-back there is no network or codec, so only the mic, speaker and playback-buffer rows apply (tens of milliseconds).
- talk-back's fixed costs today are far above every stack's: 2,000 ms of silence before STT even starts (stacks: 64–500 ms of silence plus a turn model), and the LLM stage costs the whole generation time, not time to first token (stacks: 550–650 ms to first token, then speech starts after the first sentence). These two stages are where nearly all the removable time is. STT finalize (about 0.2 s for a Parakeet-class model in the illustrative log) and Kokoro first audio are small by comparison.
- With a 2,000 ms silence threshold, talk-back cannot respond in under about 2.2 s even if Claude were instantaneous. That is already at the level the independent study measured for Pipecat and LiveKit end to end.
- Self-reported numbers run 9–22% optimistic, so any internal timing of talk-back should be checked once against a recording.

### Gaps
- No stage breakdown was found for Unmute end to end, for KoljaB's projects, or for TEN. TEN publishes no numbers at all that I could find.
- The arXiv comparison's per-stage breakdown and percentiles beyond the median were not in the abstract page; the full PDF was not read.
- No published measurement of Parakeet finalize time or Kokoro time to first audio on an RTX 4070 Laptop was found; these need local measurement.

## 2. Which techniques do the stacks use, and with what measured effect?

### Takeaway
The techniques that every stack uses are (a) a short silence threshold backed by a semantic turn model, (b) streaming LLM text into TTS at sentence boundaries, and (c) doing STT and sometimes LLM work speculatively during the silence wait. Measured savings are rarely published; the clearest numbers are Kyutai's flush trick (500 → 125 ms), Smart Turn's inference cost (10–100 ms on CPU), and pre-rendered audio (about 240 ms, an estimate).

### Cited Findings

Endpointing and turn models:
- Pipecat's guide says fixed pause-based VAD alone causes "either stilted pauses or frequent interruptions" and recommends a ~200 ms VAD trigger combined with Smart Turn, which runs in parallel with transcription and classifies complete vs. incomplete turns in about 30 ms on a cloud vCPU — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Smart Turn v3.2 is audio-based (Whisper Tiny base, about 8M parameters), ships as an 8 MB int8 CPU model and a 32 MB GPU model, "runs in as little as 10ms on some CPUs, and under 100ms on most cloud instances", and took about 65 ms on a standard Pipecat Cloud instance — [pipecat-ai/smart-turn README](https://github.com/pipecat-ai/smart-turn)
- For turns the model judges incomplete, Pipecat's guide describes long waits, signalled by a single LLM-emitted tag: "short-incomplete" means wait about 5 s, "long-incomplete" about 10 s — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- LiveKit's default is a turn-detector model on top of VAD; `"dynamic"` endpointing (Python only) adapts the delay between `min_delay` and `max_delay` from the session's pause statistics (EMA `alpha` 0.9) — [LiveKit turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options.md), [LiveKit turns docs](https://docs.livekit.io/agents/build/turns/)
- Kyutai STT predicts end of turn itself: it "predicts not only the text but also the probability that the user is done talking", and "the delay for the pause prediction adapts based on the content and intonation". This semantic VAD "is available in the Rust server but not yet in the other implementations" — [Kyutai STT](https://kyutai.org/stt)
- Unmute treats the turn as ended when the STT's pause prediction exceeds 0.6 — [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/HEAD/unmute/unmute_handler.py)
- KoljaB's turn detector is text-based: a DistilBERT classifier (`KoljaB/SentenceFinishedClassification`) scores sentence completion on the live transcript, and the score is interpolated onto a pause length (anchor points map probability 0.0 to pause 1.0 and probability 1.0 to pause 0.0), with punctuation considered. The model is warmed at startup and predictions are LRU-cached (256 entries) — [turndetect.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/turndetect.py)

Speculative work during the silence wait:
- Hugging Face speech-to-speech: with Smart Turn, "STT/LLM work may begin speculatively"; complete turns start processing immediately and their output is held for the 800 ms reopen window, during which resumed speech reopens the turn — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)
- In that project, "audio-enabled batches flow through the reopen grace window so TTS can synthesize speculatively before first-audio commit" — [speech-to-speech docs/response-latency.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/response-latency.md)
- KoljaB RealtimeVoiceChat fires a `potential_full_transcription_callback` "when a full transcription is likely imminent (in 'hot' state)", passing the current real-time text, and an abort callback "when the 'hot' state ends before final transcription". The start time is computed as `silence_waiting_time - pipeline_latency - reserve`, so the reply is ready when the silence wait ends — [transcribe.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/transcribe.py)
- LiveKit preemptive generation is on by default (`enabled` True): the LLM starts before the turn is confirmed. `preemptive_tts` is False by default, `max_speech_duration` is 10 s (no preemptive attempt for longer user speech), `max_retries` 3 — [LiveKit turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options.md)
- LiveKit says preemptive generation "can be disabled if users speak for long stretches", and that regenerated replies waste tokens and do not reduce latency — [LiveKit field guide](https://livekit.com/field-guides/guide/understand-and-improve-agent-latency)
- LiveKit publishes no measured saving. The saving per turn is exposed as a `preemptive_lead_time` attribute in debug logs, and users report it sometimes does not trigger at all with their STT — [LiveKit community thread](https://community.livekit.io/t/livekit-preemptive-generation-not-triggering-with-current-stt-model-missing-preflight-transcript-events/1582)
- A known cost: when context changed before turn confirmation, the speculative request was not cancelled and two full LLM requests were billed (livekit-agents 1.2.16) — [livekit/agents issue #4219](https://github.com/livekit/agents/issues/4219)

Streaming LLM text into TTS:
- Pipecat runs conversation inference in streaming mode "almost always" and budgets 20 ms for sentence aggregation before TTS — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Unmute: "As the response is being generated, the backend feeds it to the text-to-speech server to read it out loud" — [kyutai-labs/unmute README](https://github.com/kyutai-labs/unmute)
- Hugging Face speech-to-speech batches LLM output by sentence and measures `llm_first_tts`: from generation start to the first non-empty text handed to TTS, "including sentence batching". The illustrative log shows 0.42 s to first TTS text against 1.24 s for the whole LLM reply — [speech-to-speech docs/response-latency.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/response-latency.md)
- KoljaB RealtimeVoiceChat splits each reply into a "quick answer" (the first fragment) and a final part, with a dedicated quick-TTS worker thread and a `tts_quick_allowed_event` gate, so the first fragment is synthesized while the LLM is still generating — [speech_pipeline_manager.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/speech_pipeline_manager.py)
- In the LiveKit-based measurement with streaming, LLM TTFT was 566 ms and TTS TTFB 243 ms at P50, so first audio came roughly 0.8 s after the LLM request started — [The Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook)

Fillers and acknowledgements:
- Pipecat's guide recommends spoken filler messages, or a watchdog timer that speaks only if a function call runs long, because tool calls push time to first token to about 1,450 ms — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- LiveKit recommends a "Thinking" sound during tool execution so users "are not kept waiting without feedback" — [LiveKit field guide](https://livekit.com/field-guides/guide/understand-and-improve-agent-latency)
- Pre-rendered audio for static phrases is said to remove about 240 ms of TTS TTFB from affected turns (an estimate, not a before/after measurement) — [The Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook)
- In a controlled VR study of LLM voice agents, natural conversational fillers reduced the harm of delays, while artificial wait indicators (icon plus sound) "did not significantly affect user experience" — [arXiv:2507.22352](https://arxiv.org/html/2507.22352v1)

Warm-up, connections, buffers, context:
- LiveKit calls preloading VAD model files before jobs are assigned "table stakes"; it also recommends concise instructions and trimming older turns to cut TTFT, and limiting reasoning effort — [LiveKit field guide](https://livekit.com/field-guides/guide/understand-and-improve-agent-latency)
- KoljaB prewarms the LLM (`self.llm.prewarm()`) and warms the turn-classification model at startup — [speech_pipeline_manager.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/speech_pipeline_manager.py), [turndetect.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/turndetect.py)
- Hugging Face speech-to-speech shortens a TTS engine's quiet tail between sentence chunks (`--phonon_tts_max_trailing_silence_ms 120`) because the tail "adds a pause between sentence-streamed chunks", and exposes `--playback-buffer-ms` — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)
- Bluetooth input devices "can add several hundred milliseconds" — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)

### Inferences
Fit to talk-back (Claude via Claude Code as the LLM, local audio, 8 GB GPU), ordered by expected saving:

| Technique | Fit | Why |
|---|---|---|
| Shorter silence threshold plus a turn model | Strong | Smart Turn v3.2 is an 8 MB CPU ONNX model, audio-only, runs in tens of ms, costs no VRAM and nothing leaves the machine. It replaces the fixed 2,000 ms wait with roughly 200–800 ms for turns judged complete, and keeps a long wait for incomplete ones. talk-back's existing "reply now or wait 6,000 ms" text rule is a home-made version of the same idea; Pipecat's own incomplete-turn waits are 5–10 s, so the 6,000 ms figure is in line with practice. |
| Speculative STT during the silence wait | Strong, cheap | Send the segment to Parakeet as soon as a short silence (say 300 ms) is seen; discard if speech resumes. This hides the whole STT finalize time inside the wait at no user-visible cost. Both Hugging Face speech-to-speech and KoljaB do this. |
| Streaming Claude's text into Kokoro by sentence | Strong if Claude Code can stream | Every stack does it. It changes the LLM stage from "whole reply generated" to "first sentence generated". The saving equals generation time for all text after the first sentence, which grows with reply length; it cannot be quantified without measuring Claude's turn times here. Whether Claude Code exposes partial text is the open question being checked separately. |
| Short first sentence | Moderate, needs streaming | KoljaB's "quick answer" shows the pattern. With Claude it can be done by prompt (ask for a short opening sentence) rather than code. Only useful once text streams. |
| Pre-synthesized acknowledgement | Moderate | If streaming is not possible, a cached Kokoro clip played at end of turn is the only way to shorten perceived silence. Evidence favours a natural spoken filler over a beep. In a journal it risks sounding glib; that is a product call. |
| Speculative LLM (preemptive generation) | Poor | LiveKit itself says to disable it for long speech, and caps it at 10 s of user speech; journaling is long speech. A discarded Claude Code turn still costs tokens and leaves a turn in the session, which a stateless chat-completion call does not. |
| TTS and STT warm-up at session start | Good, cheap | One dummy request to each container at `/journal` start removes first-turn model load; it is standard in all the stacks. |
| HTTP keep-alive, smaller playback buffer | Small | On localhost these are a few milliseconds to tens of milliseconds; worth checking only after instrumentation shows a gap between first PCM received and first audio heard. |

### Gaps
- No stack publishes a before/after number for sentence-streaming versus whole-reply TTS; the benefit is treated as self-evident.
- No measured saving was found for HTTP connection reuse or TTS warm-up on a local pipeline.
- KoljaB's actual pause-duration constants (in `TurnDetector.update_settings`) were not read; only the interpolation anchors were.
- RealtimeSTT and RealtimeTTS READMEs were not read in this session; their sentence-fragment streaming and wake-word features are not described here.
- TEN Turn Detection's model type and latency were not verified beyond the vendor blog.

## 3. How do the stacks do barge-in, and what works on Linux (PipeWire echo-cancel, speexdsp, in-app AEC)?

### Takeaway
Every stack relies on echo cancellation happening on the device (browser WebRTC, or WebRTC AEC3 in a local client), then gates interruptions with a minimum speech duration, a minimum word count, and resume-after-false-interruption; Unmute adds a grace period while the echo canceller converges. On Linux the two ready-made routes are PipeWire's `module-echo-cancel` (WebRTC, no code change) and an in-app WebRTC AEC3 binding; both are documented as imperfect on speakers, and all sources agree headphones remove the problem.

### Cited Findings

Where echo cancellation runs:
- "Echo cancellation is very sensitive to latency, so echo cancellation has to run on the device (not in the cloud)." Browsers, WebRTC and telephony stacks provide it; custom pipelines may have none — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Unmute gets AEC from the browser: its frontend requests the microphone with `echoCancellation: true, autoGainControl: true, noiseSuppression: true` — [unmute useMicrophoneAccess.ts](https://github.com/kyutai-labs/unmute/blob/HEAD/frontend/src/app/useMicrophoneAccess.ts)
- Hugging Face speech-to-speech has an opt-in `--echo-cancellation` flag for its local client: "On speakers, add `--echo-cancellation` so the assistant does not hear itself and you can still interrupt it by voice; headphones don't need it" — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)
- Its implementation "uses `pywebrtc-audio`, which wraps WebRTC's echo canceller (AEC3). Noise suppression and gain control stay off." A separate audio process owns the device streams — [speech-to-speech docs/echo-cancellation.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/echo-cancellation.md)
- Stated limits of that AEC: capture and playback sample rates must match (both 16 kHz or both 24 kHz); "the client does not correct clock drift between separate input and output devices"; and "while the assistant speaks, the canceller can turn the user's voice down along with the echo. Devices, volume, room acoustics and load affect how well cancellation works" — [speech-to-speech docs/echo-cancellation.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/echo-cancellation.md)
- The fallback when there is no AEC is to mute the mic: `--block-mic-during-playback` "pauses the microphone during playback and so disables voice interruptions" — [speech-to-speech docs/echo-cancellation.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/echo-cancellation.md)
- Moshi's command-line client "does not perform any echo cancellation"; Kyutai recommends the web UI because it "provides additional echo cancellation" — [kyutai-labs/moshi README](https://github.com/kyutai-labs/moshi)

PipeWire `module-echo-cancel`:
- The module creates a virtual capture source and playback sink plus the streams to the real devices: applications play into the sink and record from the echo-cancelled source. The only library listed is `aec/libspa-aec-webrtc`, which is the default. It is loaded from a file such as `~/.config/pipewire/pipewire.conf.d/my-echo-cancel.conf`; `monitor.mode` captures from the default sink's monitor instead of creating a sink. Current packaged version on Arch: PipeWire 1.6.12 — [PipeWire echo-cancel module docs](https://docs.pipewire.org/page_module_echo_cancel.html), [Arch man page libpipewire-module-echo-cancel(7)](https://man.archlinux.org/man/libpipewire-module-echo-cancel.7.en)
- A system-level canceller sees all playback, while app-level AEC only knows about audio routed through that app — [Arch Wiki: PipeWire/Examples](https://wiki.archlinux.org/title/PipeWire/Examples)
- Practitioner reports are mixed. An issue titled "WebRTC Echo Cancellation only works if Microphone and Speakers are on the same device" reports failure with separate devices; in the thread, a laptop's built-in mic and speaker worked once `audio.channels = 1` was set (seen via search summary; thread not read in full) — [PipeWire issue #2165](https://gitlab.freedesktop.org/pipewire/pipewire/-/issues/2165)
- A 2022 report found PipeWire's module "noticeably worse" than PulseAudio's with default settings, though both wrap the same WebRTC library (dated; may not reflect current versions) — [PipeWire issue #2692](https://gitlab.freedesktop.org/pipewire/pipewire/-/issues/2692)
- A Fedora user got a working setup by loading the module with defaults and selecting the Echo-Cancel Source in applications — [Fedora Discussion](https://discussion.fedoraproject.org/t/the-microphone-in-the-headphones-picks-up-all-sounds-from-the-headphone-speakers/198857)
- Users tune `aec.args` keys such as `webrtc.gain_control` and `webrtc.extended_filter` (secondary: seen via search summary) — [Arch forums thread](https://bbs.archlinux.org/viewtopic.php?id=301896)

Interruption gating and false-interruption filters:
- Pipecat's guide lists the causes of spurious interruptions as transient noise, "echo-cancellation failures at speech onset", and background speech; every stage must be cancellable and buffered audio flushed; after an interruption, word-level timestamps are used to record only the text the user actually heard — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Pipecat: `MinWordsInterruptionStrategy(min_words=3)` ignores "okay" and lets "yes that's right" interrupt; in Pipecat 1.x this is `MinWordsUserTurnStartStrategy` — [Pipecat interruption strategies](https://docs.pipecat.ai/server/utilities/interruption-strategies), [Pipecat user turn strategies](https://docs.pipecat.ai/server/utilities/user-turn-strategies)
- LiveKit defaults: `min_duration` 0.5 s of speech to count as an interruption, `min_words` 0, `false_interruption_timeout` 2.0 s, `resume_false_interruption` True (the agent resumes where it left off) — [LiveKit turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options.md)
- LiveKit's "adaptive" interruption mode uses an acoustic barge-in model that separates real interruptions from backchannels ("uh-huh", "okay"). It runs on LiveKit Cloud's inference infrastructure, and self-hosted agents authenticate to it with LiveKit API keys. For the first 1.0 s of agent speech the adaptive filter is off and plain VAD interruption applies instead (`backchannel_boundary` default `(1.0, 1.0)`), so that real corrections are not discarded; this is not an anti-echo window. No accuracy or timing numbers are published — [LiveKit adaptive interruption handling](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling.md)
- Unmute: until 3 s of audio have been received in the session, the VAD cannot interrupt the bot (`UNINTERRUPTIBLE_BY_VAD_TIME_SEC = 3`, compared against total audio received, so it is a session-start window, not a per-reply one), with the comment that "the echo cancellation takes a while to kick in, at the start, so the ASR sometimes hears a bit of the TTS audio and interrupts the bot"; "A word from the ASR can still interrupt the bot." After that window, a pause prediction below 0.4 while the bot speaks triggers "Interruption by STT-VAD" — [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/HEAD/unmute/unmute_handler.py)
- Hugging Face speech-to-speech: `--barge_in_ms` sets a separate minimum speech duration while the assistant is speaking; `--min_interruption_words` makes the reply carry on after speech with too few transcribed words ("`1`: turns with no words, such as a cough"); `--false_interruption_timeout_ms` defaults to 2,000 ms. `--min_interruption_words` and `--barge_in_ms` default to 0 (off) — [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)
- Its cancellation design: a generation counter that LLM and TTS threads check on every streamed token, plus a discard flag so the send loop drops queued audio from superseded generations — [speech-to-speech realtime README, Interruption Handling](https://github.com/huggingface/speech-to-speech/blob/HEAD/src/speech_to_speech/api/openai_realtime/README.md)
- Default settings are fragile: in the independent study, Pipecat and LiveKit "stopped at almost every backchannel and often treated it as the carrier's answer"; an "ok" spoken over the agent was registered as agreement in 3 of 15 Pipecat calls and 2 of 15 LiveKit calls (descriptive counts) — [arXiv:2611.19118](https://arxiv.org/abs/2611.19118)

### Inferences
- talk-back's current design (listen for "stop" with no echo cancellation) is the weakest variant in the survey: the stacks either cancel echo or block the mic entirely during playback. Kokoro saying a word that Parakeet hears as "stop" will self-trigger, as the project already observes.
- Smallest change that gives real barge-in: load PipeWire's `module-echo-cancel` and point `pw-record` at the echo-cancelled source and `pw-play` at the echo-cancel sink. It needs no code in the Bun helper beyond target names and runs locally. An in-app AEC3 binding (as Hugging Face uses in Python) would need a native binding for Bun and buys nothing extra here.
- Expect it to work well on headphones (where it is not even needed), acceptably on a headset, and unreliably on laptop speakers: speaker and mic are centimetres apart, the documented failure modes are residual echo at speech onset and the user's own voice being attenuated during double-talk. One report suggests forcing mono (`audio.channels = 1`) for built-in laptop devices.
- Because residual echo is expected, AEC alone is not enough. The gating the stacks converge on is: ignore VAD interruptions while the canceller is still converging (Unmute ignores them for the first 3 s of a session; with PipeWire the same applies to the first seconds of the first reply); require about 0.4–0.5 s of continuous speech (LiveKit 0.5 s, Hugging Face 384 ms); optionally require a minimum number of transcribed words (Pipecat 3); and on a suspected interruption pause playback, then resume if no words arrive within 2 s (LiveKit and Hugging Face both use 2 s). The existing "stop" keyword can stay as the always-on path, matching Unmute's "a word from the ASR can still interrupt".
- LiveKit's adaptive barge-in model is not usable here: it sends audio to LiveKit Cloud, which breaks the rule that audio never leaves the machine. No local, open backchannel model was found.
- In a journal, the user talking over the assistant is rarer than in a negotiation; a headphones-first recommendation with AEC as opt-in (the Hugging Face default) is the lowest-risk policy.

### Gaps
- No practitioner report was found that tests PipeWire `module-echo-cancel` specifically for voice-assistant barge-in on laptop speakers; quality reports are from video calls and are several years old.
- The `webrtc.*` keys accepted in `aec.args`, their defaults, and which WebRTC audio-processing version (AEC3 or older) current PipeWire builds use are not in the module docs or man page and were not verified from source.
- Nothing was found on speexdsp as an alternative canceller in PipeWire or in any of the surveyed stacks; the module docs list only the WebRTC library.
- No stack publishes false-interruption rates with and without AEC, or accuracy of its barge-in filters.
- Pipecat's handling of local (non-WebRTC) audio AEC was not checked.

## 4. What latency do users perceive as natural, and does a reflective or journaling context tolerate more?

### Takeaway
Human turn gaps are around 200 ms, which no cascaded pipeline matches; practitioner targets are 500 ms (ideal) to 1,500 ms (acceptable), and the one controlled study found delays start to feel unnatural around 2 s and become hard to bear beyond 4 s. No study of journaling or reflective voice use was found.

### Cited Findings
- Across 10 languages, speakers show "a general avoidance of overlapping talk and a minimization of silence between conversational turns"; language means lie within about 250 ms of the cross-language mean — [Stivers et al. 2009, PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC2705608)
- Gaps between turns are "of the order of 200 ms", while producing an utterance takes over 600 ms, so listeners must predict the end of the turn and plan their reply early — [Levinson & Torreira 2015, Frontiers in Psychology](https://pmc.ncbi.nlm.nih.gov/articles/PMC4464110)
- Pipecat's guide: "A response time of 500ms is typical. Long pauses feel unnatural." It treats 1,500 ms as the target to aim for and says agents in that range are acceptable to users, while spikes above it should be avoided — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- A controlled VR study of LLM-powered voice agents (ACM CUI 2025) tested delays of 1.5 s, 4.0 s and 6.5 s: delay significantly worsened perceived response time and broader perception, and "was less bearable beyond 4 seconds". It cites earlier work that responses beyond 2 s begin to feel unnatural and silences over 4 s disrupt conversational flow — [arXiv:2507.22352](https://arxiv.org/html/2507.22352v1)
- In the same study, natural conversational fillers mitigated some of the effect and artificial wait indicators did not — [arXiv:2507.22352](https://arxiv.org/html/2507.22352v1)
- A 2024 paper on spoken avatars argues no LLM processing delay fits within human dialogue latencies, while noting users tolerate longer delays from a system than from a person (secondary) — [Human Latency Conversational Turns for Spoken Avatar Systems](https://arxiv.org/html/2404.16053v1)
- A Deepgram guide says callers judge an agent's delay against a human pause of well under a quarter second and that longer pauses make a responder seem less knowledgeable (vendor guidance citing a pause-perception study; secondary) — [Deepgram: why pauses read as hesitation](https://deepgram.com/learn/voice-ai-latency-why-pauses-read-as-hesitation)
- Framework defaults encode a tolerance for long thinking pauses on incomplete turns: Pipecat waits about 5 s or 10 s, LiveKit up to 3.0 s, Hugging Face up to 2 s — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/), [LiveKit turn-handling options](https://docs.livekit.io/reference/agents/turn-handling-options.md), [huggingface/speech-to-speech README](https://github.com/huggingface/speech-to-speech)

### Inferences
- The asymmetry matters for a journal. Replying too early (cutting off a person who is thinking) is worse than replying late, which is why talk-back's long silence thresholds are defensible. But a fixed 2,000 ms wait applies the cost to every turn, including ones that are plainly finished. A turn model lets the wait be short when the turn is complete and long when it is not.
- A reasonable target for talk-back is a response that starts within about 1.5–2 s of the end of a clearly finished utterance, and no stretch of dead silence longer than about 4 s without some spoken or audible sign of life. Today's floor (2 s of silence plus STT plus a whole Claude turn plus TTS) is likely beyond the 4 s threshold on most turns.
- Human gaps of 200 ms depend on predicting the end of turn; that is what turn models and speculative STT approximate. Chasing 200–500 ms is not a sensible goal for this project given Claude's time to first token.

### Gaps
- No research was found on acceptable response latency in journaling, therapy-style, or other reflective voice interactions. The claim that such contexts tolerate more delay is plausible and untested.
- The VR study's exact effect sizes and its filler wording were not read from the full paper.
- The primary sources behind the Deepgram claim were not opened.

## 5. Are there fully local speech-to-speech or full-duplex models that matter as a reference?

### Takeaway
Full-duplex models reach about 200 ms response latency by removing turn detection altogether, but they are their own "brain", need 24–80 GB of VRAM where requirements are published, and reason poorly; none fits an 8 GB laptop GPU or the requirement that Claude does the thinking. They are useful as proof of what removing endpointing buys, and Kyutai's Unmute is the model for wrapping a text LLM instead.

### Cited Findings
- Moshi (Kyutai) is "a speech-text foundation model and full-duplex spoken dialogue framework" that models the user's and its own audio streams at once, with a 7B-parameter temporal transformer. It "achieves a theoretical latency of 160ms (80ms for the frame size of Mimi + 80ms of acoustic delay), with a practical overall latency as low as 200ms on an L4 GPU" — [kyutai-labs/moshi README](https://github.com/kyutai-labs/moshi)
- The PyTorch version of Moshi needs "a GPU with a significant amount of memory (24GB)" — [kyutai-labs/moshi README](https://github.com/kyutai-labs/moshi)
- PersonaPlex (NVIDIA, 7B) is "a real-time, full-duplex speech-to-speech conversational model" with persona control by text prompt and voice conditioning, "based on the Moshi architecture and weights"; it offers `--cpu-offload` when GPU memory is insufficient — [NVIDIA/personaplex README](https://github.com/NVIDIA/personaplex)
- NVIDIA's NemotronLabs VoiceChat (11B, open weights, August 2026) is a full-duplex model with tool calling and a reported 450 ms turn-taking; it requires a GPU with at least 80 GB of VRAM and is marked research-only (secondary sources) — [DEV Community summary](https://dev.to/breachprotocol/nvidias-open-full-duplex-voice-model-wants-an-80gb-gpu-4k58), [MarkTechPost](https://www.marktechpost.com/2026/08/09/nvidia-releases-nemotronlabs-voicechat-11b-an-open-full-duplex-speech-to-speech-model-with-450-ms-turn-taking-and-live-tool-calling/), [arXiv:2609.21967](https://arxiv.org/pdf/2609.21967)
- Reasoning quality of open full-duplex models is low: on Big Bench Audio (Artificial Analysis), VoiceChat scored 38.8%, Freeze-Omni 31.7%, PersonaPlex 19.1%, FLM-Audio 16.0% and Moshi 4.3% (secondary: reported via a search summary of the coverage above; not checked against Artificial Analysis) — [DEV Community summary](https://dev.to/breachprotocol/nvidias-open-full-duplex-voice-model-wants-an-80gb-gpu-4k58)
- Ming Realtime (Inclusion AI) reportedly uses just over 26 GB of VRAM locally (secondary, one review) — [MindStudio blog](https://www.mindstudio.ai/blog/inclusion-ai-ming-realtime-omni-model)
- Sesame's CSM repository has 14,764 stars and no pushes since 27 May 2025; a deployment guide estimates 8–12 GB of VRAM for CSM-1B from parameter count, not from benchmarks — [SesameAILabs/csm](https://github.com/SesameAILabs/csm), [Spheron guide](https://www.spheron.network/blog/speech-to-speech-gpu-cloud-moshi-sesame-csm-hertz-dev/)
- Unmute is Kyutai's answer for keeping a text LLM as the brain: it "allows text LLMs to listen and speak by wrapping them in Kyutai's Text-to-speech and Speech-to-text models" and "works with any text LLM you like". Its STT and TTS services use 2.5 GB and 5.3 GB of VRAM — [kyutai-labs/unmute README](https://github.com/kyutai-labs/unmute)
- A hosted speech-native model was not meaningfully faster than cascades in the independent study: GPT-Live's median was 2,444.8 ms against Pipecat's 2,616.0 ms, a 171 ms gap whose confidence interval includes zero — [arXiv:2611.19118](https://arxiv.org/abs/2611.19118)

### Inferences
- None of the full-duplex models can serve talk-back: Moshi needs three times the available VRAM and VoiceChat ten times (PersonaPlex shares Moshi's 7B architecture; its VRAM figure was not verified), and all of them generate the reply themselves, which removes Claude. Their benchmark scores also show why a text LLM is kept as the brain.
- Unmute's STT plus TTS (2.5 + 5.3 = 7.8 GB) would nominally fill an 8 GB card with no headroom, so swapping Parakeet and Kokoro for Kyutai's models is not practical on this laptop either. What transfers from Unmute is the design: streaming text into TTS, end-of-turn prediction inside the STT, the flush trick, and the session-start grace period before VAD may interrupt.
- The lesson from the full-duplex latency figures is that the gain comes from never waiting for silence. A cascade gets most of that back with a turn model and speculative STT.

### Gaps
- Whether Sesame's CSM is a conversational (full-duplex) model or a speech generator that needs a separate LLM was not verified in this session; the repository's README was not read.
- No 2026 full-duplex model that fits in 8 GB of VRAM was found. The Moshi README's wording ("for the PyTorch version") implies other builds exist; their VRAM use was not checked.
- VoiceChat's 450 ms figure and benchmark scores come from secondary coverage, not the model card or paper.

## 6. How do the stacks measure latency, and what simple instrumentation would show where this pipeline's time goes?

### Takeaway
The common definition is end of user speech to first agent audio, broken into end-of-utterance delay, STT finalize, LLM time to first token (or to first sentence), and TTS time to first audio, reported as P50 and P95 per turn. The stacks log these from inside the server and the best sources insist on checking them against a recording, because internal numbers run 9–22% low.

### Cited Findings
- Pipecat's guide: measure from the end of the user's speech to the start of the agent's speech by recording the conversation and inspecting the waveform in an audio editor; "this server-side view does not account for audio processing"; time to first audio byte is a reasonable proxy — [Voice AI & Voice Agents](https://voiceaiandvoiceagents.com/)
- Pipecat ships a `UserBotLatencyObserver` that "monitors the time between when a user stops speaking and when the bot starts speaking" and, with `enable_metrics=True`, collects a breakdown "including the parts no service measures" (per-service TTFB and text-aggregation time) — [pipecat user_bot_latency_observer.py](https://github.com/pipecat-ai/pipecat/blob/HEAD/src/pipecat/observers/user_bot_latency_observer.py)
- LiveKit reports `e2e_latency` per turn in each chat message's metrics, with LLM TTFT and TTS TTFB from per-plugin metrics, a `preemptive_lead_time` attribute for speculative turns, and `InterruptionMetrics` for barge-in decisions — [LiveKit field guide](https://livekit.com/field-guides/guide/understand-and-improve-agent-latency), [LiveKit community thread](https://community.livekit.io/t/livekit-preemptive-generation-not-triggering-with-current-stt-model-missing-preflight-transcript-events/1582), [LiveKit adaptive interruption handling](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling.md)
- A practitioner formula on LiveKit: perceived latency = end-of-utterance delay + LLM TTFT + TTS TTFB, each recorded as a span in a per-turn trace (Langfuse) and reported at P50 and P95 — [The Voice Agent Latency Playbook](https://huggingface.co/blog/dvalle08/voice-agent-latency-playbook)
- Hugging Face speech-to-speech writes one log line per finished response with `stt`, `llm`, `llm_first_tts`, `llm_total`, `tts_ttfa`, `e2e`, `vad_settle`, `vad_decision`, `hold` and a terminal status. `e2e` "runs from estimated speech end to the first audio block yielded by TTS" (version 2 changed the start point from the VAD handoff to the estimated end of speech). `stt` "covers final transcription processing only". `tts_ttfa` runs from the start of synthesis of the first text segment to the first audio samples, excluding WAV headers — [speech-to-speech docs/response-latency.md](https://github.com/huggingface/speech-to-speech/blob/HEAD/docs/response-latency.md)
- Unmute exports Prometheus histograms for STT and TTS time to first token (`worker_stt_ttft`, `worker_tts_ttft`), service ping times and interrupt counters, logs the flush duration and real-time factor per turn, and has a load-test client that "simulates conversations … to measure latency and throughput" — [unmute metrics.py](https://github.com/kyutai-labs/unmute/blob/HEAD/unmute/metrics.py), [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/HEAD/unmute/unmute_handler.py), [kyutai-labs/unmute README](https://github.com/kyutai-labs/unmute)
- KoljaB RealtimeVoiceChat measures LLM and TTS inference time once at startup and feeds the sum into its turn-timing logic as `pipeline_latency` — [speech_pipeline_manager.py](https://github.com/KoljaB/RealtimeVoiceChat/blob/HEAD/code/speech_pipeline_manager.py)
- The independent study measured on the listener's side with a simulated caller playing recordings, and found framework self-reports 9% (Pipecat) and 22% (LiveKit) shorter than the wait the listener experienced — [arXiv:2611.19118](https://arxiv.org/abs/2611.19118)

### Inferences
- The Hugging Face log line is the closest template: same VAD, same STT family, same kind of TTS endpoint, one line per turn. For talk-back the helper already sees every boundary, so instrumentation is a handful of timestamps and one log line per turn, with no new dependency:

| Timestamp (monotonic clock) | Derived stage |
|---|---|
| `t_speech_end`: last VAD speech frame (estimated end of speech) | start of end-to-end |
| `t_endpoint`: silence timer fires | `vad_hold = t_endpoint − t_speech_end` (today about 2,000 ms) |
| `t_stt_done`: Parakeet response received | `stt = t_stt_done − t_endpoint` |
| `t_submit`: transcript submitted to Claude (after the reply-now-or-wait rule) | `rule_hold = t_submit − t_stt_done` (0 or up to 6,000 ms) |
| `t_reply`: reply text reaches the helper | `llm_total = t_reply − t_submit` |
| `t_tts_first_pcm`: first PCM bytes from Kokoro | `tts_ttfa = t_tts_first_pcm − t_reply` |
| `t_play`: first write to `pw-play` | `e2e = t_play − t_speech_end` |

- Logging these as one line per turn and reading P50 and P95 over a week of sessions will show whether the silence wait or Claude's turn time dominates, which decides between the turn-model work and the streaming work. If Claude Code streaming becomes available, add `t_first_text` (first sentence received) so `llm_first_sentence` can be compared with `llm_total`; that difference is the saving streaming would deliver.
- One external check is enough to calibrate: record the mic and the output sink's monitor together with `pw-record` during a session and compare the silence gap in the waveform with the logged `e2e`. Expect the log to read low by the playback buffer and device latency.

### Gaps
- What `pw-play` and `pw-record` add in buffering by default on this machine is not documented in the sources read; it has to be measured with the recording check above.
- How Claude Code turn time splits into time to first token and generation time is unknown from outside and is the subject of the separate check on streaming.
- TEN framework's and RealtimeVoiceChat's runtime metrics, if any beyond the startup measurement, were not examined.
