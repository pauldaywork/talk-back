# Self-hosted streaming speech-to-text for talk-back (as of 2026-12-08)

Scope: replace or upgrade `ghcr.io/achetronic/parakeet:0.12.0-cuda` for a local, English-only voice journal on an RTX 4070 Laptop (8 GB VRAM), and test whether streaming STT cuts response time.

Two kinds of evidence are used below. Web and GitHub sources carry a link. Lines marked **[local]** are first-hand measurements made on the user's machine on 2026-12-08 against the already-running containers; the method is given once in the first section that uses them. GitHub star counts and push dates were read from the GitHub API on 2026-12-08; Hugging Face download counts from the Hugging Face API on the same day.

## Does streaming STT cut response time, or is the endpoint (silence) wait the real cost?

### Takeaway
The silence wait is the cost. On this exact GPU, batch Parakeet returns a 5 s segment in about 59 ms, a 20 s segment in about 195 ms and a 60 s segment in about 609 ms, against a fixed 2000 ms endpoint wait; a streaming model can remove at most that 59–609 ms, which is 3%, 9% and 23% of the delay after the user stops talking. Streaming only becomes worth it on its own if STT moves to the CPU (where batch time grows with segment length) or if partial text is used to end the turn sooner.

### Cited Findings
- **[local]** Batch latency of the current server (`achetronic/parakeet:0.12.0-cuda`, fp32, `PARAKEET_WORKERS=1`, RTX 4070 Laptop, warm, localhost HTTP, 16 kHz mono WAV, 7 runs each, wall time from `curl`): 5 s clip median 59 ms (range 58–64 ms); 20 s clip median 195 ms (194–202 ms); 60 s clip median 609 ms (598–617 ms). That is roughly 10 ms per second of audio, about 85–100x real time. Method: the public-domain 11 s sample [`jfk.wav` from whisper.cpp](https://github.com/ggml-org/whisper.cpp/blob/master/samples/jfk.wav), trimmed to 5 s and looped to 20 s and 60 s with ffmpeg; one warm-up request discarded per clip. The looped content is repetitive, so real 60 s speech may differ slightly.
- **[local]** The transcripts came back punctuated and capitalised ("And so, my fellow Americans, ask not what your country can do for you, ask what you can do for your country.").
- Published ONNX Parakeet throughput is in the same range: onnx-asr reports Parakeet v2/v3 at 57x real time on a T4 with CUDA, 320x on an RTX 5070 Ti with TensorRT, and 36x on a Ryzen 9800X3D CPU — [onnx-asr README](https://github.com/istupakov/onnx-asr#benchmarks)
- NVIDIA's leaderboard throughput figures (RTFx 3380 for parakeet-tdt-0.6b-v2, 3,332.74 for v3) are measured with batch size 128 and do not describe single-clip latency — [parakeet-tdt-0.6b-v2 card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2), [parakeet-tdt-0.6b-v3 card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3)
- Streaming finalisation, for comparison. NeMo-Speech.cpp running Nemotron Speech Streaming EN 0.6B (Q8_0) needs 2.3 ms average (2.8 ms p99) of compute per 160 ms chunk on an RTX 4090 and 27.0 ms (28.9 ms p99) on an Intel i7-11700K with 8 threads — [NeMo-Speech.cpp BENCHMARK.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/BENCHMARK.md)
- At end of stream the cache-aware RNNT runner "decodes zero padding to flush the last tokens", and a forced end-of-utterance "finalizes the current utterance once the audio received so far is decoded" — [NeMo-Speech.cpp ASR configuration](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/asr/configuration.md)
- Kyutai states its 1B streaming model has a 500 ms delay, and that its server runs at about 4x real time so the remaining audio is flushed in about 125 ms after end of speech — [Kyutai STT page](https://kyutai.org/next/stt) (read through a search excerpt; the page itself did not render for me)
- NVIDIA's `parakeet_realtime_eou_120m-v1` detects end of utterance with a latency of 160 ms at the 50th percentile, 280 ms at the 90th and 320 ms at the 95th, on TTS-generated test audio — [model card](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- Moonshine v2 reports response latency (end of speech segment to transcript) of 50 ms (Tiny), 148 ms (Small) and 258 ms (Medium) on an Apple M3, against 11,286 ms for Whisper Large v3 — [Moonshine v2 paper](https://arxiv.org/html/2602.12241)
- NeMo-Speech.cpp's own default end-of-utterance threshold is 800 ms of trailing silence (`asr.endpointing.stop_history_eou_ms`), against this app's 2000 ms — [NeMo-Speech.cpp ASR configuration](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/asr/configuration.md)

### Inferences
- Delay from the user's last word to a ready transcript today is about 2000 ms + batch time: about 2.06 s for a 5 s segment, 2.20 s for 20 s, 2.61 s for 60 s. A streaming model that finalises in about 10–50 ms after the endpoint would give about 2.01–2.05 s in all three cases. Saving: about 0.05 s, 0.17 s and 0.58 s.
- The user's belief is right only for long segments, and even there the gain is a quarter of the wait. Halving the silence threshold (2000 ms to 1000 ms) saves 1000 ms on every turn, more than streaming saves on a 60 s monologue.
- A cheaper way to hide the batch cost with no new server: start a speculative transcription once silence passes a shorter mark (for example 500 ms), and discard it if speech resumes. By the time 2000 ms of silence has elapsed the text is already there, because batch time (59–609 ms) fits inside the remaining wait. This is a change to the existing helper, not a new tool.
- Where streaming does help indirectly: partial text lets the endpoint rule look at the words. A partial ending in "?" or "." could justify a shorter silence threshold than one ending mid-clause. That is endpointing design, not STT speed.
- The 2000 ms threshold is a product choice for a journal (people pause to think). Shortening it trades latency against cutting the user off; that trade is outside STT.

### Gaps
- No published per-chunk figure for an RTX 4070 Laptop running a streaming NVIDIA model; the RTX 4090 and i7-11700K numbers bracket it but were not measured here.
- Batch timing was measured with repeated JFK audio, not long natural speech, and with the GPU otherwise idle. Timing while Kokoro is synthesising was not measured.
- CPU batch time on this laptop (i7-12650H) was not measured; see the CPU section.

## What is the latest release of achetronic/parakeet, and what changed since 0.12.0?

### Takeaway
v0.12.0 (2026-11-17) is the latest release, so the app is already current; `main` is one small fix ahead. The server still has no live-audio input: its "streaming" is Server-Sent Events over a fully uploaded file, there is no WebSocket or Realtime endpoint, and it serves only parakeet-tdt-0.6b-v3. It does have an int8 mode (about 670 MB per worker on GPU, or CPU-only), and on this machine the fp32 CUDA process was holding 6.5 GB of VRAM, not 2.7 GB.

### Cited Findings
- Releases: v0.12.0 "Model unloading" published 2026-11-17 is the newest; v0.11.0 2026-11-08; v0.10.0 2026-11-06; v0.9.0 2026-11-05; v0.8.0 2026-07-03. The last commit on `main` (2026-11-17, "fix: resolve malloc_trim without GNU-only macros (#55)") landed 35 minutes after the v0.12.0 release was published — [releases](https://github.com/achetronic/parakeet/releases), [commits](https://github.com/achetronic/parakeet/commits/main)
- Repo health: 402 stars, Apache-2.0, not archived, 4 open issues, first release 2026-01-17, 13 stable releases in ten months, one main maintainer answering issues — [achetronic/parakeet](https://github.com/achetronic/parakeet)
- v0.12.0 adds `-model-unload-after-idle-duration`, `POST /v1/models/unload` and `POST /v1/models/load`; a reload takes "about 3.5 s on CPU, paid by the first request after an unload". Measured release: "1.08 GB of RSS down to 48 MB with int8 on CPU, 490 MiB of VRAM down to 262 MiB on CUDA"; the CUDA context keeps "about 150 MiB" — [v0.12.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.12.0)
- Streaming: since v0.4.0 (2026-06-01) `stream=true` returns `transcript.text.delta` / `transcript.text.done` events, but "The audio is still uploaded in full" — [README, Streaming](https://github.com/achetronic/parakeet#streaming). The v0.4.0 notes say live microphone input would need "OpenAI's Realtime/WebSocket API: that's a different protocol and not part of this release" — [v0.4.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.4.0)
- Live transcription is an open request (issue #27, opened 2026-10-07). The maintainer's only reply (2026-10-16): "I have to research a bit before implementing it to see if I can meet expectations." — [issue #27](https://github.com/achetronic/parakeet/issues/27)
- Model: parakeet-tdt-0.6b-v3 only, exported to ONNX from NVIDIA's checkpoint by the project itself since v0.11.0. A request for the English-only v2 was declined as out of scope — [README](https://github.com/achetronic/parakeet#model-architecture), [issue #24](https://github.com/achetronic/parakeet/issues/24)
- Precision and memory: `-model-precision` is `int8` by default; the CUDA image defaults to fp32. "Each concurrent worker keeps its own model in VRAM: ~670 MB (int8) or ~2.5 GB (fp32)." CPU RAM is about 2 GB per worker for int8, 6 GB for fp32. Default `-workers` is 4 — [README, GPU inference and flags](https://github.com/achetronic/parakeet#gpu-inference-cuda), [v0.10.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.10.0)
- v0.11.0 switched the encoder to local attention (1.9% vs 2.9% WER on a 29-minute reference) and fixed a bug where a clip with about 30 s of cumulative silence silently lost sentences; the reporter confirmed the fix on v0.11.0 — [v0.11.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.11.0), [issue #36](https://github.com/achetronic/parakeet/issues/36)
- ONNX Runtime session options are not configurable yet: a request for thread and spinning settings is open, and the maintainer replied he "will prepare a release with more configurable params" — [issue #35](https://github.com/achetronic/parakeet/issues/35)
- **[local]** `nvidia-smi` on 2026-12-08 showed the `/app/parakeet` process using 6544 MiB of the 8188 MiB card after 17 hours of uptime (Kokoro: 1076 MiB; total used 7647 MiB). The reading was the same before and after the timing test above. The container environment is `PARAKEET_MODEL_PRECISION=fp32`, `PARAKEET_GPU=cuda`, `PARAKEET_WORKERS=1`.
- **[local]** The `0.12.0-cuda` image contains only `/models/asr/fp32` (2.4 GB); the int8 model files are not in it.
- ONNX Runtime's CUDA provider has an effectively unlimited `gpu_mem_limit` by default and grows its arena with `kNextPowerOfTwo` ("subsequent extensions extend by larger amounts (multiplied by powers of two)") — [ONNX Runtime CUDA execution provider docs](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html)

### Inferences
- There is nothing to upgrade to. The gains available inside this project are configuration: int8 precision, CPU mode, or model unloading.
- The 6.5 GB reading most likely comes from ONNX Runtime's GPU arena growing to fit the longest segment seen and never shrinking; the documented defaults allow this, and the server has no flag for ONNX Runtime options such as an arena limit. This is an inference, not confirmed by a source for this server. If true, "STT uses about 2.7 GB" holds only just after start, and STT is the reason a heavier TTS does not fit.
- Running int8 on the GPU needs the int8 model files mounted into the CUDA image (they are not bundled) plus `PARAKEET_MODEL_PRECISION=int8`. Whether int8 on the CUDA provider is as fast as fp32 is not documented.
- Idle unload is a poor fit for a conversation: the first request after an unload pays a reload (3.5 s on CPU; GPU reload time not stated).

### Gaps
- The cause of the 6.5 GB VRAM use was not verified (no restart-and-watch test was run, to avoid disturbing the running container).
- No published int8-on-CUDA speed for this server.
- No roadmap or date for live transcription.

## What other self-hosted Parakeet servers exist?

### Takeaway
The only Parakeet-family server that adds real live-audio input with an OpenAI-style HTTP endpoint and a realtime WebSocket is NVIDIA's own NeMo-Speech.cpp (first release August 2026, v0.3.1 on 2026-12-02); it is young but official and active. The rest are batch wrappers (speaches, groxaxo's FastAPI wrapper), libraries without a server (onnx-asr, parakeet-rs, sherpa-onnx's Parakeet support), or too small to trust.

### Cited Findings
- **NVIDIA/NeMo-Speech.cpp** — 288 stars, Apache-2.0, created 2026-07-15, releases v0.1.0 (2026-08-19), v0.2.0 (2026-10-02), v0.3.0 (2026-10-30), v0.3.1 (2026-12-02), pushed 2026-12-07. Described as "NVIDIA's official solution for local speech inference", built on ggml with GGUF models. ASR models: Nemotron 3.5 ASR Streaming 0.6B, Nemotron Speech Streaming 0.6B (English), Parakeet TDT 0.6B v3, Parakeet CTC 1.1B. Also bundles Silero VAD, endpointing, punctuation and capitalisation — [repo](https://github.com/NVIDIA/NeMo-Speech.cpp)
- NeMo-Speech.cpp server: `nemo-speech serve` binds to 127.0.0.1:8080; "transcription and speech routes expose documented OpenAI-compatible subsets, alongside realtime WebSocket transcription". `POST /v1/audio/transcriptions` takes a WAV upload and has `automatic_punctuation` on by default. The realtime socket is `/v1/audio/transcriptions/realtime` and uses "a project-specific event protocol", explicitly "not the OpenAI Realtime API", although event names mirror it (`session.update`, `input_audio_buffer.append`/`.commit`, `conversation.item.input_audio_transcription.delta` and `.completed`). The docs add: "NVIDIA NIM is the supported production deployment path; this server is intended for local use and direct integration." — [API reference](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/api.md), [server guide](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/server.md)
- NeMo-Speech.cpp container: published on NGC as `nvcr.io/nvidia/nemo-speech.cpp`; from 0.2.0 the default entry point runs the HTTP server — [NGC catalog](https://catalog.ngc.nvidia.com/orgs/nvidia/-/containers/nemo-speech.cpp)
- Model size on disk: `nemotron-speech-streaming-en-0.6b.q8_0.gguf` is 667 MiB (the fp32 safetensors is 2357 MiB) — [model files](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b/tree/main)
- **speaches-ai/speaches** — 3,803 stars, MIT. OpenAI-compatible server for faster-whisper, Kokoro and Piper with an OpenAI-style Realtime API at `/v1/realtime`; the source tree has a Parakeet executor (`src/speaches/executors/parakeet.py`, matching `istupakov/parakeet-tdt` ONNX models). Latest tagged release is v0.9.0-rc.3 from 2025-12-27, and the most recent commits on the default branch are dated 2026-04-18 — [repo](https://github.com/speaches-ai/speaches), [releases](https://github.com/speaches-ai/speaches/releases)
- **groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai** — 222 stars, no licence detected by GitHub, pushed 2026-10-05. FastAPI wrapper, Docker Compose with CPU and GPU profiles, port 5092, batch only as far as the README excerpt shows — [repo](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai)
- **istupakov/onnx-asr** — 395 stars, MIT, pushed 2026-12-08. A Python library, not a server; supports Parakeet v2 (English) and v3, Canary, Whisper. Its ONNX exports are what several servers load — [repo](https://github.com/istupakov/onnx-asr)
- **altunenes/parakeet-rs** — 424 stars, MIT, pushed 2026-12-03. A Rust library, not a server. Covers the widest set of NVIDIA streaming models as ONNX: `parakeet_realtime_eou_120m`, Nemotron Speech Streaming (English), Nemotron 3.5, `parakeet-unified-en-0.6b`, `nemotron-labs-unified-asr-0.6b`, multitalker — [repo](https://github.com/altunenes/parakeet-rs)
- **k2-fsa/sherpa-onnx** — 16,498 stars, Apache-2.0, pushed 2026-12-08. Has export scripts and C/C++ streaming examples for both `nemotron-speech-streaming-en-0.6b` and `nemotron-3.5-asr-streaming-0.6b` (files dated 2026) — [repo](https://github.com/k2-fsa/sherpa-onnx) (paths `scripts/nemo/nemotron-speech-streaming-en-0.6b/`, `c-api-examples/streaming-nemotron-c-api.c`)
- **NVIDIA Speech NIM (Riva)** — has a realtime WebSocket ASR API, but "requires an NVIDIA GPU with a Compute Capability of 8.0 or higher and at least 16 GB of VRAM". Listed GPU memory: Parakeet 0.6b TDT offline 13.75 GB; Nemotron ASR Streaming en-US at batch 32, 4 GB GPU and 9 GB RAM — [NIM ASR support matrix](https://docs.nvidia.com/nim/speech/latest/reference/support-matrix/asr.html), [NIM realtime API](https://docs.nvidia.com/nim/speech/26.10.0/reference/api-references/asr/realtime-asr.html)
- Too small or narrow to recommend: `psyb0t/docker-talkies` (8 stars; WebSocket live ASR with Nemotron, sherpa-onnx, Vosk) — [repo](https://github.com/psyb0t/docker-talkies); `tboby/wyoming-onnx-asr` (89 stars, Wyoming protocol for Home Assistant, pushed 2026-02-12) — [repo](https://github.com/tboby/wyoming-onnx-asr); `Frikallo/parakeet.cpp` (309 stars, Apple Metal focus, pushed 2026-05-04) — [repo](https://github.com/Frikallo/parakeet.cpp)

### Inferences
- NeMo-Speech.cpp is the natural successor if the app ever wants live audio: same vendor as the model, an OpenAI-compatible batch route that could replace the current endpoint with a URL change, and a WebSocket for later. Its weakness is age (five months, 288 stars) and that NVIDIA positions it for local use, not production.
- NIM is ruled out by its 16 GB minimum.
- speaches would let Parakeet and Kokoro live in one container, but its release cadence has stalled (no stable release in a year), so it is a weaker bet than it was in 2025.

### Gaps
- VRAM use of NeMo-Speech.cpp with the Q8_0 Nemotron or Parakeet TDT v3 model is not published.
- Whether speaches' Realtime API works with its Parakeet executor was not confirmed; its docs page for speech-to-text only shows Whisper examples.
- Exact size and tag list of the NGC container were not read.

## Which NVIDIA models support true streaming with low latency, and how good are they?

### Takeaway
Three English models matter: `nemotron-speech-streaming-en-0.6b` (cache-aware, 80 ms–1.12 s chunks, average WER 8.43–6.93, punctuated, best runtime support), `parakeet-unified-en-0.6b` (April 2026; one model for offline and streaming, average WER 5.91 offline and 6.29 at 1.12 s latency, punctuated, but thin serving options), and `parakeet_realtime_eou_120m-v1` (fast end-of-utterance token, but no punctuation, which breaks this app's "?" rule). Batch parakeet-tdt v2/v3 remain more accurate than any low-latency streaming mode except the unified model.

### Cited Findings
- **nemotron-speech-streaming-en-0.6b** — FastConformer cache-aware RNNT, 600M parameters, English. Current checkpoint released 2026-03-12/13; an older 2026-01-05 checkpoint is kept on a branch. Chunk sizes 80 ms, 160 ms, 560 ms, 1120 ms. Average WER on the Open ASR Leaderboard datasets (without punctuation): 6.93 at 1.12 s, 7.07 at 0.56 s, 7.67 at 0.16 s, 8.43 at 0.08 s. Outputs punctuation and capitalisation. NVIDIA Open Model License, commercial use allowed. Runs in NeMo, Transformers (>= 5.13.0), NeMo-Speech.cpp (GGUF) and Riva. 91,378 downloads — [model card](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b)
- The English Nemotron model "is verbatim and keeps `um`, `uh`"; the multilingual 3.5 model drops them — [parakeet-rs README](https://github.com/altunenes/parakeet-rs)
- NeMo-Speech.cpp measured WER for this model on LibriSpeech test-clean: 2.51% at 1.12 s chunks and 2.66% at 160 ms (Q8_0, RTX 4090), against 2.32% and 2.69% for fp32 NeMo — [BENCHMARK.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/BENCHMARK.md)
- **nemotron-3.5-asr-streaming-0.6b** — released 2026-06-04, multilingual (40 locales), same architecture plus language-ID prompt, chunk sizes 80/160/320/560/1120 ms, punctuation built in, OpenMDW-1.1 licence, 389,913 downloads. English FLEURS WER 9.43 (80 ms) to 7.91 (1.12 s). The card says: for English-only use, NVIDIA recommends the English model — [model card](https://huggingface.co/nvidia/nemotron-3.5-asr-streaming-0.6b)
- **parakeet-unified-en-0.6b** — released 2026-04-07, 600M, Unified FastConformer RNNT, English, NVIDIA Open Model License. One set of weights for offline and streaming. Average WER: offline 5.91; streaming 6.14 at 2.08 s latency, 6.29 at 1.12 s, 6.52 at 0.56 s, 6.70 at 0.40 s, 6.92 at 0.32 s, 7.35 at 0.24 s, 8.44 at 0.16 s, 15.63 at 0.08 s. Punctuation and capitalisation built in. Streaming is "buffered, not cache-aware"; latency is chunk plus right context. Documented runtime: NeMo only. For 80 ms the card recommends the Nemotron English model instead. 20,315 downloads — [model card](https://huggingface.co/nvidia/parakeet-unified-en-0.6b)
- **nemotron-labs-unified-asr-0.6b** — card dated 2026-10-27, the 25-language version of the unified model, OpenMDW-1.1. On seven cleaned English sets: offline 4.68, 5.41 at 1.12 s, 5.68 at 0.56 s, 6.27 at 0.32 s, 7.87 at 0.16 s; on the same sets parakeet-tdt-0.6b-v3 scores 4.93 offline and nemotron-3.5 streaming scores 7.26 at 1.12 s. The card notes buffered streaming "makes streaming more computationally expensive than cache-aware streaming at the same latency". 4,596 downloads — [model card](https://huggingface.co/nvidia/nemotron-labs-unified-asr-0.6b)
- **parakeet_realtime_eou_120m-v1** — 120M, cache-aware FastConformer RNNT, 80–160 ms latency, emits an `<EOU>` token at end of utterance (detection latency p50 160 ms, p90 280 ms, p95 320 ms). Average WER 9.30 at 160 ms. "The model supports only English and does not output punctuation or capitalization." NVIDIA Open Model License — [model card](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- **parakeet-tdt-0.6b-v2** (English, released 2025-05-01): average WER 6.05, RTFx 3380 at batch size 128, punctuation and capitalisation, CC-BY-4.0, 127,022 downloads — [model card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2)
- **parakeet-tdt-0.6b-v3** (25 languages, released 2025-08-14): English average WER 6.34, RTFx 3,332.74, punctuation and capitalisation, CC-BY-4.0, 549,685 downloads. Not a streaming model: on the cleaned English sets it scores 4.93 offline but 32.31 when forced into 1.12 s streaming — [v3 card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), [nemotron-labs-unified card](https://huggingface.co/nvidia/nemotron-labs-unified-asr-0.6b)
- **canary-qwen-2.5b** (released 2025-07-17): FastConformer plus Qwen3-1.7B, average WER 5.63, RTFx 418, trained on clips up to 40 s, punctuated, CC-BY-4.0, NeMo only; the card does not describe streaming — [model card](https://huggingface.co/nvidia/canary-qwen-2.5b)
- Newer in 2026: `NVIDIA-Nemotron-3.5-Transcribe-30B-A4B` (created 2026-10-07; 1,025 likes) is a speech-LLM for "complete recordings", not streaming — [NVIDIA ASR model list](https://huggingface.co/api/models?author=nvidia&pipeline_tag=automatic-speech-recognition&sort=createdAt&direction=-1&limit=40), [NeMo-Speech.cpp README](https://github.com/NVIDIA/NeMo-Speech.cpp)
- Serving summary: NeMo-Speech.cpp serves Nemotron Speech Streaming, Nemotron 3.5, Parakeet TDT v3 and Parakeet CTC 1.1B — [README](https://github.com/NVIDIA/NeMo-Speech.cpp); parakeet-rs covers EOU, both Nemotron models and both unified models as ONNX — [README](https://github.com/altunenes/parakeet-rs); sherpa-onnx covers both Nemotron streaming models — [repo](https://github.com/k2-fsa/sherpa-onnx); NIM needs 16 GB VRAM — [support matrix](https://docs.nvidia.com/nim/speech/latest/reference/support-matrix/asr.html)

### Inferences
- Accuracy cost of going streaming with the best-supported option: Nemotron English at 1.12 s chunks is 6.93 average WER against 6.34 for the parakeet-tdt-v3 the app runs now, about 0.6 points worse; at 160 ms chunks it is 7.67, about 1.3 points worse. For a journal where the final text matters more than live captions, the large chunk is the sensible setting.
- `parakeet-unified-en-0.6b` is the most accurate English option on paper (5.91 offline beats v2's 6.05 and v3's 6.34; 6.29 at 1.12 s beats Nemotron's 6.93), but it has no packaged server: only NeMo (Python, fp32) and the parakeet-rs library. It is not in NeMo-Speech.cpp's model list as of v0.3.1.
- `parakeet_realtime_eou_120m` cannot be the transcript source for this app because the reply rule needs "?". It could only serve as a second, small end-of-turn detector beside a punctuating model.
- The WER tables on NVIDIA cards are self-reported and use two different averages (eight leaderboard sets versus seven "cleaned" sets), so compare rows only within one card.
- Canary-Qwen and the 30B Transcribe model are batch models and too large to share 8 GB with TTS.

### Gaps
- I could not read the live Open ASR Leaderboard table (the Space serves it dynamically), so rankings as of December 2026 are not confirmed. One secondary article claims an update on 2026-10-28 with Nemotron-3.5-Transcribe at 5.33 average WER and IBM Granite Speech 5.0 2B at 5.68; unverified — [Apidog roundup](https://apidog.com/blog/best-open-source-speech-to-text-models/)
- No VRAM figures for any of these models outside NIM's table.
- No independent (non-NVIDIA) accuracy comparison of Nemotron streaming against batch Parakeet was found.
- NVIDIA marketing pages quote "0.04 seconds" ASR latency but attribute it to different models on different pages; not used here.

## What non-Parakeet streaming local STT is popular and trusted in 2026?

### Takeaway
The trusted names are WhisperLiveKit (11.3k stars, the most complete streaming server), sherpa-onnx (16.5k stars, the most mature runtime), Moonshine (11.7k stars, small CPU-first streaming models), Kyutai STT (strong model with semantic VAD, but its repo has been quiet since January 2026) and Mistral's Voxtral Realtime (accurate, but needs a 16 GB GPU). None beats the Parakeet/Nemotron family for this app's mix of English accuracy, punctuation and small footprint.

### Cited Findings
- **WhisperLiveKit** — 11,342 stars, Apache-2.0, v0.2.28 on 2026-11-22. Streaming server with an OpenAI-compatible REST route, a Deepgram-compatible WebSocket, and "OpenAI Realtime transcription sessions" at `ws://localhost:8000/v1/realtime`. Backends: Whisper with SimulStreaming (AlignAtt) or LocalAgreement, Voxtral Realtime, Qwen3-ASR (including a causal streaming encoder with "append-only transcripts"), Canary-1b-v2 via NeMo, FunASR. Its benchmarks were run on an H100 — [repo](https://github.com/QuentinFuxa/WhisperLiveKit)
- **sherpa-onnx** — 16,498 stars, Apache-2.0, pushed 2026-12-08; ONNX runtime for streaming and offline ASR, VAD and TTS across many platforms — [repo](https://github.com/k2-fsa/sherpa-onnx)
- **Moonshine** — 11,685 stars, v0.1.6 on 2026-11-06, MIT for code and English models. "Optimized for live streaming, with low latency by doing work while the user is still talking." Moonshine v2 streaming models: Tiny 33.57M parameters, 12.01% average WER; Small 123.36M, 7.84%; Medium 244.93M, 6.65%. Response latency on an Apple M3: 50 ms, 148 ms, 258 ms — [repo](https://github.com/moonshine-ai/moonshine), [Moonshine v2 paper](https://arxiv.org/html/2602.12241), [accuracy docs](https://moonshine-voice.readthedocs.io/en/latest/models/accuracy/)
- **Kyutai STT** — `kyutai/stt-1b-en_fr`: about 1B parameters, English and French, 0.5 s delay, semantic VAD, transcripts include capitalisation and punctuation, CC-BY-4.0. `kyutai/stt-2.6b-en`: English, 2.6B, 2.5 s delay. Production serving is the Rust `moshi-server` over WebSockets; "on a L40S GPU, we can serve 64 simultaneous connections at a real-time factor of 3x". The semantic VAD is available only in the Rust server — [stt-1b-en_fr card](https://huggingface.co/kyutai/stt-1b-en_fr), [delayed-streams-modeling README](https://github.com/kyutai-labs/delayed-streams-modeling), [Kyutai STT page](https://kyutai.org/next/stt)
- Kyutai maintenance: `delayed-streams-modeling` has 3,061 stars and its last commit is 2026-01-26; `kyutai-labs/moshi` (which holds `moshi-server`) has 11,658 stars and was last pushed 2026-09-09 — [delayed-streams-modeling commits](https://github.com/kyutai-labs/delayed-streams-modeling/commits/main), [moshi](https://github.com/kyutai-labs/moshi)
- **Voxtral Mini 4B Realtime 2602** (Mistral) — about 4B parameters (3.4B LLM plus 970M causal audio encoder), Apache-2.0, 13 languages, delay configurable from 80 ms to 2.4 s with 480 ms recommended. English FLEURS WER: 6.46% at 160 ms, 5.91% at 240 ms, 4.90% at 480 ms, 4.34% at 960 ms, 4.05% at 2.4 s, 3.32% offline. Served by vLLM at `/v1/realtime`; needs "a single GPU with at least 16GB memory". 1,317,148 downloads. A newer Arabic variant appeared 2026-10-08; no newer English realtime release was found — [model card](https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602), [Mistral model list](https://huggingface.co/api/models?author=mistralai&search=voxtral&sort=createdAt&direction=-1&limit=20)
- `antirez/voxtral.c` (pure C Voxtral Realtime) has 1,756 stars but was last pushed 2026-02-15 — [repo](https://github.com/antirez/voxtral.c)
- **faster-whisper** — 27,327 stars, MIT, pushed 2026-11-25; batch engine under speaches and others — [repo](https://github.com/SYSTRAN/faster-whisper)
- **ufal/whisper_streaming** — 3,682 stars, last pushed 2025-11-12; WhisperLiveKit lists it as "SOTA 2023" and ships its successor policies — [repo](https://github.com/ufal/whisper_streaming), [WhisperLiveKit README](https://github.com/QuentinFuxa/WhisperLiveKit)
- **collabora/WhisperLive** — 4,373 stars, MIT, pushed 2026-12-03 — [repo](https://github.com/collabora/WhisperLive)
- **KoljaB/RealtimeSTT** — 10,273 stars, Apache-2.0, pushed 2026-11-11; a Python library with VAD and wake word, not a server — [repo](https://github.com/KoljaB/RealtimeSTT)
- A user on a 13th-gen i5 laptop reported whisper.cpp `small.en` (q5_1) took 1 min 7 s for a 16.2 s clip that Parakeet transcribed in 1.27 s, and found Parakeet more accurate (one user's anecdote) — [achetronic/parakeet issue #52](https://github.com/achetronic/parakeet/issues/52)

### Inferences
- Voxtral Realtime is ruled out by VRAM (16 GB) even though its English accuracy at 480 ms is the best of the streaming models listed.
- Kyutai is the only option with a built-in semantic end-of-turn signal, which targets the real bottleneck here (the silence wait). Against it: a 1B model with unpublished VRAM needs, a Rust server to build, and a model repo with no commits for ten months.
- Moonshine Medium (6.65% WER, 245M parameters, MIT) is the lightest credible CPU option and would free the GPU completely, but whether it emits the punctuation this app depends on was not confirmed.
- Whisper-based streaming (WhisperLiveKit, WhisperLive) is popular, but Whisper is slower and no more accurate than Parakeet on English; choosing it would be a step sideways.

### Gaps
- Kyutai STT VRAM use and WER were not found on its model card; the Kyutai page did not render, so the semantic VAD description comes from a search excerpt.
- Moonshine punctuation and capitalisation behaviour: not stated in the paper or the README excerpts read.
- No Linux x86 or NVIDIA latency figures for Moonshine v2 (the paper reports Apple M3 only).
- WhisperLiveKit accuracy and latency per backend were not extracted (its benchmark figures are images, measured on an H100).
- Qwen3-ASR was seen only as a WhisperLiveKit backend; not researched further.

## How do partial (interim) transcripts behave, and can final text arrive within about 100–300 ms of the user stopping?

### Takeaway
Yes for the transducer and delayed-stream models: once the app (or the server) decides the turn has ended, the final text arrives within tens of milliseconds to about 300 ms. Partials from cache-aware transducers and Kyutai/Voxtral are append-only; Whisper-style and Moonshine partials are provisional and get rewritten. The catch is that all of these latencies are counted from the endpoint decision, and that decision is the silence wait.

### Cited Findings
- NeMo-Speech.cpp realtime socket: partials arrive as `conversation.item.input_audio_transcription.delta`, finals as `.completed`. The client can force the final by sending `input_audio_buffer.commit`. Server-side endpointing is off by default ("the server emits one final when the client closes the stream"); when enabled it fires after `stop_history_eou_ms` (default 800 ms) of trailing silence, measured either from the decoder's last non-blank token or from Silero VAD. `endpointing_ms` can be set per session — [API reference](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/api.md), [ASR configuration](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/asr/configuration.md)
- In NeMo-Speech.cpp, post-processing (profanity, inverse text normalisation, punctuation model) "runs on the final transcript"; Nemotron models produce punctuation themselves — [ASR configuration](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/asr/configuration.md), [nemotron-speech-streaming-en-0.6b card](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b)
- Per-chunk compute that bounds the flush: 2.3 ms (RTX 4090) and 27 ms (i7-11700K) for a 160 ms chunk; 3.4 ms and 42.7 ms for a 1.12 s chunk — [BENCHMARK.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/BENCHMARK.md)
- Unified Parakeet streaming is buffered: algorithmic latency equals chunk plus right context, from 160 ms to 2.08 s in 80 ms steps — [parakeet-unified-en-0.6b card](https://huggingface.co/nvidia/parakeet-unified-en-0.6b)
- `parakeet_realtime_eou_120m` emits `<EOU>` with p50 160 ms / p90 280 ms / p95 320 ms latency — [model card](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- Kyutai: text lags audio by a fixed 0.5 s (1B) or 2.5 s (2.6B); with the flush trick the tail is processed in about 125 ms once the VAD predicts the end — [Kyutai STT page](https://kyutai.org/next/stt), [stt-1b-en_fr card](https://huggingface.co/kyutai/stt-1b-en_fr)
- Voxtral Realtime: fixed, configurable delay; one text token per 80 ms; 480 ms recommended — [model card](https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602)
- Moonshine v2 partials are revised: "the provisional states are overwritten by finalized ones and the displayed transcription naturally improves"; a finalised state may need up to 320 ms of future audio — [Moonshine v2 paper](https://arxiv.org/html/2602.12241)
- WhisperLiveKit describes its Qwen3-ASR causal backend as producing "append-only transcripts", and offers LocalAgreement and AlignAtt policies for Whisper — [README](https://github.com/QuentinFuxa/WhisperLiveKit)
- achetronic/parakeet's SSE deltas are pieces of a file that was already uploaded in full; they are not interim results for live audio — [README, Streaming](https://github.com/achetronic/parakeet#streaming)

### Inferences
- For this app the cleanest streaming design keeps Silero VAD in the helper: stream PCM frames while the user talks, send `input_audio_buffer.commit` when the helper's own endpoint fires, and take the `.completed` text. Final text would then follow the commit by roughly one chunk of compute plus a network hop, well inside 100–300 ms on either the GPU or an 8-thread CPU.
- Punctuation in partials can change the app's logic: with Nemotron the "?" is produced by the model as it decodes, so a trailing "?" may already be visible in a partial before the endpoint. Whether the final mark is stable before the flush was not documented.
- With LocalAgreement-style Whisper streaming, the tail of a partial is unconfirmed and can change, so reading "?" from a partial would be unsafe there. (General behaviour of that policy; not quoted from a source read in this session.)

### Gaps
- No source states whether Nemotron's terminal punctuation is emitted before or only after the end-of-stream flush.
- No measured end-to-end "commit to final" latency was found for NeMo-Speech.cpp; the figure above is derived from per-chunk compute.

## Which options run well on CPU so the GPU is freed for TTS, and what is their real-time factor on a laptop CPU?

### Takeaway
Parakeet int8 on CPU is fast enough for short segments and frees all of the STT VRAM, but batch CPU time grows with segment length (one laptop report: 12.8x real time on a short clip, only 3.1x on a 15-minute file), so long journal monologues could add seconds. Streaming Nemotron on CPU through NeMo-Speech.cpp does the work while the user talks (27 ms per 160 ms chunk on a desktop i7), which is the one case where streaming STT clearly pays for itself.

### Cited Findings
- achetronic/parakeet CPU mode: the non-CUDA image runs int8 by default; int8 models take about 670 MB on disk and about 2 GB of RAM per worker; measured RSS 1.08 GB with int8 — [README](https://github.com/achetronic/parakeet#readme), [v0.12.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.12.0)
- Laptop CPU anecdote (Lenovo V17, Intel i5-1335U, CPU only): a 16.2 s MP3 transcribed in 1.27 s; a 15-minute multi-speaker MP3 in 4 min 51 s — [issue #52](https://github.com/achetronic/parakeet/issues/52)
- onnx-asr: Parakeet v2/v3 at 36x real time on a Ryzen 9800X3D CPU and 1.0x on a Cortex-A53 — [onnx-asr README](https://github.com/istupakov/onnx-asr#benchmarks)
- NeMo-Speech.cpp, Nemotron Speech Streaming EN 0.6B Q8_0 on an Intel i7-11700K with 8 threads: 27.0 ms average (28.9 ms p99) per 160 ms chunk, 5.6x real time, 3.00% WER on a LibriSpeech test-clean subset; 42.7 ms (56.4 ms p99) per 1.12 s chunk, 19.2x real time, 3.10% WER. The same model in fp32 NeMo manages only 1.5x real time at 160 ms chunks on that CPU — [BENCHMARK.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/BENCHMARK.md)
- NeMo-Speech.cpp says speech recognition and synthesis "stay faster than real time even on a CPU" — [README](https://github.com/NVIDIA/NeMo-Speech.cpp)
- Moonshine v2 on an Apple M3: 50/148/258 ms response latency at 8%/18%/29% compute load for Tiny/Small/Medium — [Moonshine v2 paper](https://arxiv.org/html/2602.12241)
- A third-party LiteRT int8 export of Nemotron reports p50 chunk compute of 79.9 ms on a small cloud vCPU instance, about 1.0x real time (seen in a search excerpt only, not read in full) — [soniqo/Nemotron-Speech-Streaming-LiteRT](https://huggingface.co/soniqo/Nemotron-Speech-Streaming-LiteRT)
- **[local]** This laptop's CPU is an Intel Core i7-12650H (10 cores, 16 threads).
- GPU alternative that keeps most of the VRAM: achetronic int8 on CUDA is documented at about 670 MB per worker; a release note measured 490 MiB — [README](https://github.com/achetronic/parakeet#gpu-inference-cuda), [v0.12.0 notes](https://github.com/achetronic/parakeet/releases/tag/v0.12.0)

### Inferences
- From the i5-1335U report, short-clip CPU speed is about 12.8x real time on a 15 W chip; the i7-12650H is a 45 W part with three times the performance cores, so 20–40x is a reasonable expectation. That would put a 5 s segment near 0.15–0.25 s, 20 s near 0.5–1 s, and 60 s near 1.5–3 s. This is an estimate, not a measurement.
- The same report's 15-minute result (3.1x real time) warns that long inputs can be much slower per second than short ones on a laptop CPU (windowing overlap, thermal limits, or both). A 60 s segment sits between the two cases, so it must be measured before relying on CPU batch mode.
- On CPU, batch cost is no longer negligible beside the 2000 ms wait, and it lands after the user stops. Two fixes exist: speculative transcription during the silence wait (hides up to about 2 s of work with no new server), or a streaming model that has already consumed the audio.
- Ranking for freeing VRAM, least change first: (1) the same achetronic server in CPU int8 mode, about 0 MB VRAM; (2) the same server with int8 on CUDA, about 0.5–0.7 GB; (3) NeMo-Speech.cpp with the 667 MiB Q8_0 Nemotron model on CPU, streaming.

### Gaps
- No CPU measurement on the i7-12650H. The quickest check is to run the non-CUDA `ghcr.io/achetronic/parakeet:0.12.0` image on a spare port and repeat the 5/20/60 s timing; I did not pull or start new containers.
- No CPU numbers for sherpa-onnx with Nemotron or Parakeet int8 were found.
- CPU contention with the rest of the app (Silero VAD, Claude Code, Kokoro's CPU side) was not assessed.

## Which option should this app use on this hardware?

### Takeaway
Keep batch Parakeet for now and fix the two things that actually cost time and memory: the 2000 ms endpoint wait and the fp32 CUDA process that had grown to 6.5 GB. Move the existing achetronic server to int8 (CPU first, int8-on-CUDA as fallback) to free VRAM for a heavier TTS; adopt streaming only if CPU batch time on long segments proves too slow or the app wants text-aware endpointing, and in that case use NVIDIA's NeMo-Speech.cpp with `nemotron-speech-streaming-en-0.6b`.

### Cited Findings
- Batch STT cost on this GPU is 59/195/609 ms for 5/20/60 s segments — **[local]**, method in the first section
- The current STT process held 6544 MiB of 8188 MiB VRAM — **[local]**
- int8 cuts the same server to about 670 MB per worker on GPU, or runs on CPU in about 2 GB of RAM — [achetronic/parakeet README](https://github.com/achetronic/parakeet#gpu-inference-cuda)
- achetronic/parakeet is at its latest release and has no live-audio input planned — [releases](https://github.com/achetronic/parakeet/releases), [issue #27](https://github.com/achetronic/parakeet/issues/27)
- NeMo-Speech.cpp offers an OpenAI-compatible batch route plus a realtime WebSocket with client-driven commit, a 667 MiB English streaming model with punctuation, and CPU operation at 5.6–19.2x real time on a desktop i7 — [repo](https://github.com/NVIDIA/NeMo-Speech.cpp), [BENCHMARK.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/BENCHMARK.md), [model files](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b/tree/main)
- Streaming Nemotron English is 6.93 (1.12 s chunks) to 7.67 (160 ms) average WER against 6.34 for the batch parakeet-tdt-v3 in use — [nemotron card](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b), [parakeet-tdt-0.6b-v3 card](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3)
- Ruled out by hard limits: Speech NIM/Riva (16 GB VRAM minimum) — [support matrix](https://docs.nvidia.com/nim/speech/latest/reference/support-matrix/asr.html); Voxtral Realtime (16 GB GPU) — [model card](https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602); `parakeet_realtime_eou_120m` as the transcript source (no punctuation) — [model card](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)

### Inferences
- Step 1, no new software: confirm the VRAM growth (restart the container, note VRAM at start and after a long segment). If confirmed, the "2.7 GB" budget is wrong and STT, not TTS, is what blocks a larger TTS model.
- Step 2, free the VRAM with the server already in use: try the CPU int8 image and time 5/20/60 s segments on the i7-12650H. If 60 s segments come back in under about 2 s, CPU mode plus speculative transcription during the silence wait gives the current accuracy, zero STT VRAM and no added delay. If CPU is too slow, mount the int8 models into the CUDA image (about 0.5–0.7 GB).
- Step 3, attack the real latency: shorten the silence threshold, or make it depend on context, before touching the STT engine. Each 500 ms removed from the threshold is worth more than streaming STT saves on a typical segment.
- Step 4, only if wanted: switch to NeMo-Speech.cpp with Nemotron English at 0.56–1.12 s chunks. Cost: about 0.6–0.7 points of WER, filler words kept ("um", "uh"), a WebSocket client in the helper, and a dependency on a five-month-old project. Benefit: final text within tens of milliseconds of the endpoint on CPU or GPU, partial text for smarter endpointing, and a small quantised model.
- Not recommended: Kyutai (best endpointing idea, but stale repo and unknown VRAM), Whisper-based streaming (no accuracy gain over Parakeet for English), Moonshine (attractive on CPU, but punctuation unverified and Medium is 6.65% WER against 6.34%), the unified Parakeet model (most accurate, but no packaged server yet).

### Gaps
- The recommendation rests on two unmeasured numbers: CPU int8 time for 60 s segments on this laptop, and NeMo-Speech.cpp's VRAM and latency on this GPU.
- How often real journal segments reach 60 s is unknown to me; if most are under 20 s, streaming's saving is under 0.2 s.
- `parakeet-unified-en-0.6b` should be rechecked in a few months; if NeMo-Speech.cpp or another server adds it, it becomes the best single model for both batch and streaming.
