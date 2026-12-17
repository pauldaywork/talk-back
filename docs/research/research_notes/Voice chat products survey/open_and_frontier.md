# Open source and frontier

Research date: 2026-12-17.

## Takeaway

The open field splits in two. The tools people actually use, Home Assistant Assist and Open WebUI's voice call, are cascades that wait for silence and run on hardware the user owns. The frontier is open full-duplex models (Moshi, PersonaPlex, MiniCPM-o 4.5, Raon-SpeechChat): they listen while they speak and answer in 0.04–0.27 s when measured, but they reason poorly and need 12–24 GB of GPU memory. Three things changed since the earlier report ([Local voice latency and expression](../../reports/Local%20voice%20latency%20and%20expression.md)), which already covered Moshi, PersonaPlex, Unmute and Hugging Face speech-to-speech. First, Open WebUI 0.12 (October 2026) added a Realtime call mode: a voice model handles small talk and hands real questions to the chat's text model. That is the same split OpenAI describes for GPT-Live. Second, Kyutai published an RL post-training method that improves pause handling, turn-taking, backchannels and interruption in Moshi and PersonaPlex. Third, Kyutai's public Unmute demo returned HTTP 502 when checked today. Ollama and LM Studio have no voice conversation mode. Ollama added local text-to-speech in October 2026 and LM Studio has voice input only, so neither gets a block below. Ultravox has no public demo, so it moves to [what powers them](what_powers_them.md).

## 5. Open source and frontier

### Home Assistant Assist (voice)
- Maker: Open Home Foundation / Nabu Casa
- Latest release: Home Assistant 2026.12.2, 2026-12-10 — https://github.com/home-assistant/core/releases/tag/2026.12.2 ; the latest voice-specific post is Voice Chapter 11 (multilingual assistants, streaming TTS for LLM replies), 2025-10-22 — https://www.home-assistant.io/blog/2025/10/22/voice-chapter-11
- Use: 766,249 active installations (opt-in analytics; host product), 61,442 of the 606,196 that report integrations use `wyoming` (the local voice protocol), 40,901 use `google_generative_ai_conversation`, 24,352 `openai_conversation`, 15,219 `ollama`, read 2026-12-17 — https://analytics.home-assistant.io/data.json ; 92,929 GitHub stars, 2026-12-17 — https://github.com/home-assistant/core
- ★ New ground: no (local-first, but a cascade)
- F1 Form: self-hosted server plus voice satellites (Home Assistant Voice Preview Edition, ESPHome devices, phone app)
- F2 Open or closed: open source (Apache-2.0) — https://github.com/home-assistant/core
- F3 Use case: home control first. LLM agents can be added for open questions.
- F4 Pipeline: cascaded. Wake word, then STT (local Whisper or Speech-to-Phrase, or Home Assistant Link cloud), then the Assist intent engine or an LLM conversation agent, then TTS (local Piper or cloud) — https://www.home-assistant.io/voice_control/voice_remote_local_assistant/
- F5 Response time: claimed. With streaming TTS, the first audio of a long LLM reply starts in about 0.5 s, against over 5 s before (maker's own test) — https://www.home-assistant.io/blog/2025/10/22/voice-chapter-11
- F6 Interruption and turn-taking: wake word starts each turn and silence ends it. The maker documents no barge-in. Automations can ask a satellite a question and act on the answer ("Ask Question") — https://www.home-assistant.io/blog/2025/10/22/voice-chapter-11
- F7 Privacy and local: can run fully local on a Raspberry Pi 4 or Home Assistant Green (Speech-to-Phrase "runs in under a second") — https://www.home-assistant.io/voice_control/voice_remote_local_assistant/ ; the cloud option says it "work[s] to never record anything about you" — https://www.nabucasa.com/
- F8 Price: free. Home Assistant Link (cloud STT/TTS) costs $6.50 a month or $65 a year — https://www.nabucasa.com/link/
- Notes: in Home Assistant 2026.11, the LLM API instance and system prompt are reused between conversation turns — https://www.home-assistant.io/changelogs/core-2026.11/

### Open WebUI voice call
- Maker: Open WebUI (Timothy Baek and community)
- Latest release: v0.14.0, 2026-12-07 (no voice changes beyond Read Aloud fixes) — https://github.com/open-webui/open-webui/releases/tag/v0.14.0 ; the voice change was v0.12.0, which added the Realtime call mode and a VRM avatar, 2026-10-10 — https://openwebui.com/blog/v0-12-0-a-voice-that-talks-back-and-a-face-to-go-with-it
- Use: 161,285 GitHub stars (host product), 2026-12-17 — https://github.com/open-webui/open-webui
- ★ New ground: no. Its Realtime mode, a voice model that delegates to the chat's text model, is a notable open copy of the GPT-Live design.
- F1 Form: self-hosted web app (desktop and mobile browser)
- F2 Open or closed: open source (Open WebUI licence, BSD-3 based with a branding clause) — https://github.com/open-webui/open-webui
- F3 Use case: general chat, work with tools and documents
- F4 Pipeline: two modes. Standard is cascaded: server STT, the chat model, then TTS spoken sentence by sentence by default ("Response Splitting: Punctuation") — https://docs.openwebui.com/features/voice/voice-mode . Realtime is speech-to-speech: any OpenAI-Realtime-protocol model (default `gpt-realtime-2.1-mini`, voice `marin`) holds the call and passes real questions to the chat's selected model — https://docs.openwebui.com/features/voice/realtime-voice
- F5 Response time: not published (docs and v0.12.0 post checked). The Realtime post claims it "answers as quickly as a person" with no figure — https://openwebui.com/blog/v0-12-0-a-voice-that-talks-back-and-a-face-to-go-with-it
- F6 Interruption and turn-taking: Standard is silence-based, sending "after about two seconds of silence". Barge-in ("Allow Voice Interruption in Call") is off by default, and tapping stops the reply — https://docs.openwebui.com/features/voice/voice-mode . In Realtime, the provider detects the end of the turn and users "can interrupt at any moment" — https://docs.openwebui.com/features/voice/realtime-voice
- F7 Privacy and local: self-hosted. Standard can be fully local (local STT, Kokoro.js TTS in the browser). In Realtime, audio goes through the Open WebUI server to the configured provider, which can be a local server that speaks the protocol — https://docs.openwebui.com/features/voice/realtime-voice
- F8 Price: free software. The model and provider costs are the user's.
- Notes: the v0.12.0 post describes Standard as reading the whole reply after it is written, but the current voice-mode docs describe sentence splitting by default. The docs are newer.

### Moshi (Kyutai)
- Maker: Kyutai (non-profit lab, Paris)
- Latest release: Python package `moshi` 0.2.13, 2026-02-12 — https://pypi.org/project/moshi/ ; demo moved to moshi-chat.kyutai.org, 2026-04-24 — https://github.com/kyutai-labs/moshi/commit/6d14a61994f38b282ae75bc4e9c3dcc4d35e7183 ; RL-post-trained checkpoint `moshika-rl-seamless` uploaded 2026-06-02, with Kyutai's interactivity paper (v1 2026-06-09) — https://huggingface.co/kyutai/moshika-rl-seamless , https://arxiv.org/abs/2606.11167
- Use: 11,702 GitHub stars, 2026-12-17 — https://github.com/kyutai-labs/moshi ; 316,299 downloads in the last 30 days of `moshiko-pytorch-bf16`, 2026-12-17 — https://huggingface.co/kyutai/moshiko-pytorch-bf16
- ★ New ground: yes. It was the first open full-duplex spoken dialogue model, and it is still the base that PersonaPlex, MoshiRAG and Kyutai's RL work build on.
- F1 Form: web demo and self-hosted model (PyTorch, MLX, Rust)
- F2 Open or closed: open weights (CC-BY-4.0, per NVIDIA's PersonaPlex page) and open code — https://research.nvidia.com/labs/adlr/personaplex , https://github.com/kyutai-labs/moshi
- F3 Use case: general chat (research demo)
- F4 Pipeline: speech-to-speech, full-duplex. It models the user's and its own audio streams at once with a 7B temporal transformer and the Mimi codec — https://github.com/kyutai-labs/moshi
- F5 Response time: claimed 160 ms theoretical and "as low as 200ms on an L4 GPU" — https://github.com/kyutai-labs/moshi ; measured 0.265 s smooth turn-taking latency and 0.257 s after an interruption (Full-Duplex-Bench v1, National Taiwan University and others) — https://arxiv.org/html/2503.04721v3
- F6 Interruption and turn-taking: full-duplex, with no turn detector. Measured weaknesses: it takes over during user pauses (takeover rate 0.985 on synthetic pauses, where lower is better) and almost never backchannels (frequency 0.001) — https://arxiv.org/html/2503.04721v3 . Kyutai's RL post-training targets exactly pause handling, turn-taking, backchannelling and interruption — https://arxiv.org/abs/2606.11167
- F7 Privacy and local: runs locally. The PyTorch build needs about 24 GB of GPU memory (see [pipeline_latency.md §5](../Local%20voice%20latency%20and%20expression/pipeline_latency.md)). The hosted demo's data policy was not found.
- F8 Price: free
- Notes: it reasons poorly, scoring 4.4% on Big Bench Audio (Artificial Analysis, read 2026-12-17) — https://artificialanalysis.ai/speech-to-speech . MoshiRAG (ICML 2026) adds asynchronous retrieval so knowledge questions don't stall the conversation — https://arxiv.org/abs/2604.12928 , https://github.com/kyutai-labs/moshi-rag

### Unmute (Kyutai)
- Maker: Kyutai
- Latest release: no tagged releases. Last push 2026-09-09. Open-sourced 2025-07-03 — https://github.com/kyutai-labs/unmute , https://kyutai.org/blog/
- Use: 1,572 GitHub stars, 2026-12-17 — https://github.com/kyutai-labs/unmute . No visitor figure for unmute.sh was found.
- ★ New ground: no (covered in the earlier report). It is the clearest open design for giving any text LLM a voice with semantic end-of-turn detection.
- F1 Form: web demo (unmute.sh) and self-hosted stack
- F2 Open or closed: open source (MIT) — https://github.com/kyutai-labs/unmute
- F3 Use case: general chat with any LLM, plus character voices
- F4 Pipeline: cascaded. Kyutai STT, any text LLM, then Kyutai TTS, which starts speaking before the text is complete — https://kyutai.org/unmute/
- F5 Response time: claimed "below a second" in total — https://kyutai.org/unmute/ ; TTS latency of about 450 ms on unmute.sh's multi-GPU setup (claimed) — https://github.com/kyutai-labs/unmute
- F6 Interruption and turn-taking: the STT "figures out when you've stopped speaking but doesn't interrupt you mid-sentence (semantic VAD)" — https://kyutai.org/unmute/ . Barge-in and echo handling are covered in [pipeline_latency.md](../Local%20voice%20latency%20and%20expression/pipeline_latency.md).
- F7 Privacy and local: self-hostable on one CUDA GPU with 16 GB or more — https://github.com/kyutai-labs/unmute
- F8 Price: free
- Notes: unmute.sh returned HTTP 502 when this researcher checked it with curl on 2026-12-17. Kyutai's commercial voice work now goes through its spin-off Gradium — https://techcrunch.com/2025/12/02/paris-based-ai-voice-startup-gradium-nabs-70m-seed . Kyutai's Invincible Voice, an assistive tool for people losing speech that was built on Unmute, got an online demo on 2026-02-24. It suggests replies for the user to pick, so it is not a voice-in, voice-out chat — https://kyutai.org/blog/ , https://gradium.ai/blog/invincible-voice

### NVIDIA PersonaPlex
- Maker: NVIDIA (ADLR)
- Latest release: PersonaPlex-7B-v1, 2026-01-15. Paper arXiv 2602.06053 — https://research.nvidia.com/labs/adlr/personaplex , https://arxiv.org/abs/2602.06053
- Use: 12,465 GitHub stars, 2026-12-17 — https://github.com/NVIDIA/personaplex ; 321,763 downloads in the last 30 days, 2026-12-17 — https://huggingface.co/nvidia/personaplex-7b-v1
- ★ New ground: yes. It is a full-duplex model whose persona (text prompt) and voice (audio prompt) can be set, with the highest Full-Duplex-Bench conversation-dynamics score its makers report.
- F1 Form: self-hosted model with a local web UI. NVIDIA lists no hosted interactive demo, only audio examples.
- F2 Open or closed: code MIT, weights under the NVIDIA Open Model License — https://research.nvidia.com/labs/adlr/personaplex
- F3 Use case: assistant, customer service and role-play personas
- F4 Pipeline: speech-to-speech, full-duplex, built on Moshi's architecture and weights (Helium LLM, Mimi codec) — https://research.nvidia.com/labs/adlr/personaplex
- F5 Response time: claimed by NVIDIA from its own evaluation: about 0.205 s, against Moshi 0.261 s, Freeze-Omni 1.18 s and Gemini Live 1.24 s — https://research.nvidia.com/labs/adlr/personaplex
- F6 Interruption and turn-taking: full-duplex, with interruptions and backchannels learned from the Fisher corpus. On Full-Duplex-Bench (NVIDIA's own run) it scores smooth turn-taking 90.8, user interruption 95.0 and pause handling 60.6, average 82.1, against Gemini Live 75.5 and Moshi 65.3 — https://research.nvidia.com/labs/adlr/personaplex
- F7 Privacy and local: runs locally, with `--cpu-offload` for small GPUs (see [pipeline_latency.md §5](../Local%20voice%20latency%20and%20expression/pipeline_latency.md))
- F8 Price: free
- Notes: it scores 19.1% on Big Bench Audio (Artificial Analysis, read 2026-12-17), so it is fast but not smart — https://artificialanalysis.ai/speech-to-speech

### MiniCPM-o 4.5
- Maker: OpenBMB (Tsinghua NLP and ModelBest)
- Latest release: MiniCPM-o 4.5, weights 2026-02-03, realtime web demo 2026-02-06, technical report 2026-04-30 — https://huggingface.co/openbmb/MiniCPM-o-4_5 , https://arxiv.org/abs/2604.27393
- Use: 142,825 downloads in the last 30 days (plus 143,428 for the GGUF build), 2026-12-17 — https://huggingface.co/openbmb/MiniCPM-o-4_5 , https://huggingface.co/openbmb/MiniCPM-o-4_5-gguf ; 27,262 GitHub stars for the shared MiniCPM-V/o repo (host project) — https://github.com/OpenBMB/MiniCPM-o
- ★ New ground: yes. It is an open full-duplex omni model (voice and video) that can speak unprompted (it decides at 1 Hz whether to speak) and runs full-duplex on a 12 GB GPU through llama.cpp-omni.
- F1 Form: web demo and self-hosted model
- F2 Open or closed: open weights and code, Apache-2.0 — https://huggingface.co/openbmb/MiniCPM-o-4_5
- F3 Use case: general chat with live video
- F4 Pipeline: end-to-end omni model (about 9B): Whisper-medium encoder, Qwen3-8B, then a CosyVoice2 speech decoder interleaving text and speech tokens. Input and output streams are time-multiplexed, so it is full-duplex — https://huggingface.co/openbmb/MiniCPM-o-4_5
- F5 Response time: claimed time to first token of 0.6 s (bf16 and int4). No end-to-end voice latency is published — https://huggingface.co/openbmb/MiniCPM-o-4_5
- F6 Interruption and turn-taking: full-duplex (listens while speaking) and proactive (1 Hz speak-or-not decision). The demo offers half-duplex, full-duplex audio and full-duplex omni modes — https://huggingface.co/openbmb/MiniCPM-o-4_5 , https://openbmb.github.io/MiniCPM-o-Demo
- F7 Privacy and local: local through PyTorch (28 GB GPU) or llama.cpp-omni (full-duplex on a 12 GB NVIDIA GPU or M4 Max with 24 GB). Ollama and GGUF builds are supported — https://huggingface.co/openbmb/MiniCPM-o-4_5
- F8 Price: free
- Notes: the demo hosts are in the US and China. The demo's data policy was not found.

### Qwen-Omni (Qwen3-Omni open weights, Qwen3.5-Omni)
- Maker: Alibaba Qwen team
- Latest release: Qwen3.5-Omni (Plus, Flash and Light; API only). Realtime snapshot `qwen3.5-omni-flash-realtime-2026-03-15`, technical report 2026-04-17 — https://www.alibabacloud.com/help/en/model-studio/qwen3-5-omni-flash-realtime , https://arxiv.org/abs/2604.15804 . The newest open weights are Qwen3-Omni-30B-A3B, 2025-09 — https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct
- Use: 305,626 downloads in the last 30 days of Qwen3-Omni-30B-A3B-Instruct, 2026-12-17 — https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct ; 4,135 GitHub stars — https://github.com/QwenLM/Qwen3-Omni ; public demo Spaces — https://huggingface.co/spaces/Qwen/Qwen3-Omni-Demo , https://huggingface.co/spaces/Qwen/Qwen3.5-Omni-Online-Demo
- ★ New ground: no
- F1 Form: Hugging Face demos, open model, cloud realtime API. The consumer face is Qwen Chat (category 1).
- F2 Open or closed: Qwen3-Omni has open weights (Apache-2.0). Qwen3.5-Omni is closed (API only) — https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct
- F3 Use case: general chat, audio and video understanding
- F4 Pipeline: speech-to-speech. A MoE "Thinker–Talker" model with streaming speech output, half-duplex with VAD — https://github.com/QwenLM/Qwen3-Omni
- F5 Response time: claimed "theoretical end-to-end first-packet latency of 234 ms" in cold start (Qwen3-Omni) — https://arxiv.org/abs/2509.17765 ; measured time to first audio: Qwen3 Omni Realtime 0.88 s, Qwen3.5 Omni Flash Realtime 0.79 s, Qwen3.5 Omni Plus Realtime 2.64 s (Artificial Analysis, read 2026-12-17) — https://artificialanalysis.ai/speech-to-speech
- F6 Interruption and turn-taking: the realtime API supports voice interruption and "intelligent semantic interruption" (Qwen3.5-Omni) — https://www.alibabacloud.com/help/en/model-studio/qwen3-5-omni-flash-realtime
- F7 Privacy and local: Qwen3-Omni runs locally (vLLM recommended; MoE 30B). Qwen3.5-Omni audio goes to Alibaba Cloud — https://github.com/QwenLM/Qwen3-Omni
- F8 Price: weights free. Qwen3.5-Omni Flash Realtime costs $4.50 per 1M audio input tokens and $17.70 per 1M audio output tokens (Singapore) — https://www.alibabacloud.com/help/en/model-studio/qwen3-5-omni-flash-realtime
- Notes: Qwen Audio 3.0 Realtime Plus tops Big Bench Audio at 99.2% but has a 1.54 s time to first audio (Artificial Analysis) — https://artificialanalysis.ai/speech-to-speech

### Raon-SpeechChat (Krafton)
- Maker: KRAFTON
- Latest release: Raon-SpeechChat-9B, about 2026-04-01 (repo created 2026-04-01, report April 2026) — https://huggingface.co/KRAFTON/Raon-SpeechChat-9B , https://arxiv.org/abs/2605.23912
- Use: 1,632 downloads in the last 30 days, 2026-12-17 — https://huggingface.co/KRAFTON/Raon-SpeechChat-9B ; 140 GitHub stars — https://github.com/krafton-ai/Raon-Speech
- ★ New ground: yes. It has the fastest time to first audio on Artificial Analysis's speech-to-speech board (0.04 s), and it is open.
- F1 Form: hosted demo (raon.krafton.ai) and self-hosted demo
- F2 Open or closed: open weights, CC BY-NC 4.0 (non-commercial) — https://huggingface.co/KRAFTON/Raon-SpeechChat-9B
- F3 Use case: general chat (English)
- F4 Pipeline: speech-to-speech, full-duplex, built on Raon-Speech-9B — https://huggingface.co/KRAFTON/Raon-SpeechChat-9B
- F5 Response time: measured 0.04 s average time to first audio on Big Bench Audio, with a 57.5% score (Artificial Analysis, read 2026-12-17) — https://artificialanalysis.ai/speech-to-speech
- F6 Interruption and turn-taking: full-duplex with turn-taking, backchannels and barge-in. The authors claim the strongest overall Full-Duplex-Bench v1.0 turn-taking and interruption results among the models they tested — https://arxiv.org/abs/2605.23912
- F7 Privacy and local: self-hosted demo needs an NVIDIA GPU with 16 GB or more and a 25 GB download — https://huggingface.co/KRAFTON/Raon-SpeechChat-9B
- F8 Price: free (non-commercial)
- Notes: inference, not tested: a 0.04 s time to first audio is below any human gap. It probably reflects a model that starts making sound (filler or backchannel) before it has an answer. Artificial Analysis does not separate first sound from first content.

### Hugging Face speech-to-speech
- Maker: Hugging Face
- Latest release: v1.1.0, 2026-10-24 (Phonon CPU TTS, turn-latency reporting, YAML config). v1.0.0 (2026-09-06) added `serve`, `talk` and `local` commands. v0.2.12 (2026-08-05) made Smart Turn v3.2 the default — https://github.com/huggingface/speech-to-speech/releases
- Use: 13,978 GitHub stars, 2026-12-17 — https://github.com/huggingface/speech-to-speech
- ★ New ground: no (covered in the earlier report). It is the closest open analogue to talk-back.
- F1 Form: local CLI plus an OpenAI-Realtime-compatible server and browser demo
- F2 Open or closed: open source (Apache-2.0) — https://github.com/huggingface/speech-to-speech
- F3 Use case: local voice assistant, robots (Reachy Mini)
- F4 Pipeline: cascaded. Silero VAD, Smart Turn, Parakeet or other STT, a local LLM, then Qwen3-TTS, Kokoro or Phonon — https://github.com/huggingface/speech-to-speech
- F5 Response time: not published. An example log line shows e2e 2.01 s, but it is illustrative, not a benchmark (see [pipeline_latency.md §6](../Local%20voice%20latency%20and%20expression/pipeline_latency.md))
- F6 Interruption and turn-taking: Smart Turn v3.2 semantic end of turn with speculative STT and LLM, barge-in with minimum-speech and minimum-words guards, optional AEC — https://github.com/huggingface/speech-to-speech/releases/tag/v0.2.12 (details in [pipeline_latency.md](../Local%20voice%20latency%20and%20expression/pipeline_latency.md))
- F7 Privacy and local: fully local by default
- F8 Price: free
- Notes: nothing to add since the 2026-12-08 notes except v1.1.0's per-turn latency report.
