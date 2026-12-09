# Turn detection (end-of-turn / endpointing) for talk-back

Research date: 2026-12-08. GitHub stars, push dates and Hugging Face (HF) download counts were read from the GitHub and HF APIs on that date. "Downloads" means HF downloads in the last 30 days. HF reports 0 for repos that hold only raw ONNX files (Smart Turn v3, Kyutai), so that figure says nothing about their use.

Terms used below:
- **False cutoff**: the system ends the turn at a pause when the user had more to say.
- **Latency** (in eot-bench): silence between the user's true last word and the system ending the turn. It is wait time, not compute time.
- **eot-bench**: LiveKit's open benchmark (Apache-2.0). It is run by a vendor that also ranks first on it, but the data, harness and prediction files are public and it includes a silence-only baseline. Its audio is task-oriented human-to-agent conversation, not reflective monologue.

## What local turn-detection models exist and which are popular and trusted in 2026?

### Takeaway
Only one model meets all of talk-back's constraints (local, CPU, ONNX, permissive licence, widely used): Pipecat **Smart Turn v3.2** (8 MB, audio-only, BSD-2-Clause, January 2026, still the latest). LiveKit's v1.1-mini scores better and is far more downloaded, but its licence forbids use outside LiveKit Agents; every other candidate is too heavy, GPU-bound, stale, licence-restricted, or too new to trust.

### Cited Findings

#### Comparison table

| Model | Input | Size | CPU inference | Licence | ONNX | Popularity / activity | Fit for talk-back |
|---|---|---|---|---|---|---|---|
| Pipecat Smart Turn v3.2 (2026-01-07) | Audio only, 16 kHz, last 8 s | ~8M params; 8 MB int8 / 32 MB fp32 | 12.6 ms (AWS c7a.2xlarge) to 94.8 ms (t3.medium), v3 figures | BSD-2-Clause | Yes (official) | 1,706 stars; default in Pipecat (17,652 stars); last commit 2026-11-09 | Yes |
| LiveKit v1.1-mini (2026-11-20) | Audio only (+ turn length) | 310-340 MB RAM per loaded copy | CPU, no ms figure published | LiveKit Model License (LiveKit Agents only) | No: native in-process library | LiveKit Agents 15,513 stars | Blocked by licence |
| LiveKit v1 / v1.1 (2026-06-17 / 2026-11-20) | Audio + agent's last message | Not published | Cloud only (LiveKit Inference) | Cloud service | No | Same | No: audio leaves the machine |
| LiveKit text model (deprecated) | Transcript | 396 MB (Qwen2.5-0.5B base) | ~50-160 ms | LiveKit Model License | Yes | 875,886 downloads | Blocked by licence; slated for removal |
| NVIDIA parakeet_realtime_eou_120m-v1 | Audio (streaming ASR that emits `<EOU>`) | 120M params | Not documented; NVIDIA docs run it on GPU | NVIDIA Open Model License | Community ports only | 1,608 downloads, 164 likes | Weak: second ASR, no pause accuracy data |
| Kyutai semantic VAD (stt-1b-en_fr) | Audio (inside streaming STT) | ~1B params | GPU; Rust server only | CC-BY 4.0 weights | No | DSM repo 3,061 stars (last push 2026-01-26); Unmute 1,570 stars (last push 2026-09-09) | No: GPU, 1B params |
| TEN Turn Detection | Transcript | Qwen2.5-7B fine-tune | Not practical on CPU | Apache-2.0 plus conditions; bars hosting on end-user devices | No | 628 stars; 222 downloads; weights last changed 2025-05-27 | No |
| Vogent Turn 80M | Audio + text | ~80M params | "not optimized for CPU"; ~7 ms on T4 GPU | Apache-2.0 (code); HF weights gated | fp16/fp32 ONNX files in HF repo | 55 stars; 41 downloads; last push 2025-10-28 | No: stale, GPU |
| Namo Turn Detector v1 (VideoSDK) | Transcript | ~135 MB English (DistilBERT); ~295 MB multilingual (mmBERT) | <19 ms / <29 ms (self-reported) | Apache-2.0 | Yes | 49 stars; English model 5,039 downloads; last push 2025-10-01 | Possible text classifier, but stale and unbenchmarked |
| p99lab turn-1-mini (2026-10-06) | Audio only, streaming, one score per 20 ms | 5.37M params, 21 MB | 2.63-2.65 ms per 160 ms step, one thread | Apache-2.0 | v1 graphs only; v2 is PyTorch CPU | 5,342 downloads, 8 likes; one developer | Watch; too new |
| ultraVAD (Ultravox) | Audio + conversation context | 1.37 GB | Not CPU-class | Not stated in HF metadata | No | 250 downloads, 45 likes | No |

Sources for the table rows are the per-model findings below.

#### Pipecat Smart Turn
- v3.2 is the current version: the README is titled "Smart Turn v3.2", the repo has no later model commit than "Smart Turn v3.2" (2026-01-07), and commits since are maintenance only (last: 2026-11-09). The HF repo holds `smart-turn-v3.0.onnx`, `v3.1-cpu/gpu` and `v3.2-cpu/gpu` and was last changed 2026-01-07. No v3.3 or v4 was found. — [smart-turn commits](https://github.com/pipecat-ai/smart-turn/commits/main); [HF pipecat-ai/smart-turn-v3](https://huggingface.co/pipecat-ai/smart-turn-v3)
- Version history: v2 was wav2vec2-based, about 400 MB, 410-900 ms on CPU (superseded). v3 (2025-09-11) moved to a Whisper Tiny encoder plus linear classifier, 8M parameters, 8 MB int8 ONNX. v3.1 (2025-12-03) and v3.2 (2026-01-07) are drop-in replacements. — [Daily: Smart Turn v3](https://www.daily.co/blog/announcing-smart-turn-v3-with-cpu-inference-in-just-12ms/); [smart-turn commits](https://github.com/pipecat-ai/smart-turn/commits/main)
- v3.2 changes: single-word replies ("yes", "okay") are "miscategorized 40% less often"; cafe and office noise added to training and test data; a training padding bug fixed. — [Daily: Smart Turn v3.2](https://www.daily.co/blog/smart-turn-v3-2-handling-noisy-environments-and-short-responses/)
- CPU inference including preprocessing (v3): 12.6 ms on AWS c7a.2xlarge, 15.2 ms on c8g.2xlarge, 33.8 ms on t3.2xlarge, 59.8 ms on c8g.medium, 94.8 ms on t3.medium. Preprocessing alone is about 3 ms. — [Daily: Smart Turn v3](https://www.daily.co/blog/announcing-smart-turn-v3-with-cpu-inference-in-just-12ms/)
- Around 65 ms on a standard Pipecat Cloud 1x instance. The CPU model is int8; the fp32 GPU model is about 1% more accurate. 23 languages. Licence BSD 2-clause. Datasets, training script and weights are all open. — [smart-turn README](https://github.com/pipecat-ai/smart-turn)
- Input format: 16 kHz mono PCM, up to 8 s. Give it the whole current turn, truncated from the start to the last 8 s. Shorter audio is padded with zeros at the beginning. If the user speaks again, re-run on the whole turn, not only the new part. It "is not designed to run on very short audio segments". — [smart-turn README](https://github.com/pipecat-ai/smart-turn)
- Reference inference uses `WhisperFeatureExtractor(chunk_length=8)` with `do_normalize=True`, and treats probability > 0.5 as "complete". — [smart-turn inference.py](https://github.com/pipecat-ai/smart-turn/blob/main/inference.py)
- Self-reported accuracy, v3.2 CPU model, own test set of 31,527 samples: overall 92.63% (false positive rate 4.73%, false negative rate 2.64%); English 94.26% on 7,820 samples (FPR 3.75%, FNR 1.99%). By dataset: `orpheus_midfiller_1` 87.14%, `orpheus_endfiller_1` 96.69%, `human_convcollector_1` 86.67%, `mundo_1` 84.27%, `chirp3_3_short` 91.35%. Most samples are synthetic speech (`chirp3_1` 16,254; `chirp3_2` 8,428). — [smart-turn-v3.2-cpu benchmark](https://huggingface.co/pipecat-ai/smart-turn-v3/blob/main/benchmarks/smart-turn-v3.2-cpu.md)
- Independent result 1 (eot-bench, English, 2,288 turns): Smart Turn v3.2 has 46.8% false cutoffs at a 300 ms latency budget and 22.9% at 600 ms; latency is 1,384 ms at a 5% false-cutoff budget and 956 ms at 10%. The silence-only baseline scores 79.3%, 33.4%, 1,600 ms and 1,130 ms. — [eot-bench README](https://github.com/livekit/eot-bench)
- Independent result 2 (TurnBench, Sesame/CMU and others, 116 English test dialogues): Smart Turn v3 end-of-turn recall 0.752 at false-positive rate 0.047, median latency 1,017 ms. — [TurnBench, arXiv 2608.25218](https://huggingface.co/papers/2608.25218)
- Independent result 3 (Meta paper, proprietary data): Smart Turn v3 precision 68.4%, recall 58.9%, F1 63.3%, with decision latency reported as 800-1,300 ms. The paper calls it "more precision-oriented". — [arXiv 2603.13379](https://arxiv.org/abs/2603.13379)

#### LiveKit turn detector
- v1 and v1-mini were announced 2026-06-17. Both take speech audio directly and fuse a semantic branch (audio encoder, adapter, fine-tuned LLM) with an acoustic branch (encoder plus recurrent layer for timing and prosody). v1 runs in LiveKit Cloud. v1-mini is open-weight, quantized and pruned for CPU, bundled in the Agents SDKs. — [LiveKit: Solving end-of-turn detection](https://livekit.com/blog/solving-end-of-turn-detection)
- v1.1 (2026-11-20) ends turns "15-34% sooner than v1, at the same false-interruption rate". v1.1 uses turn audio plus the agent's last message; v1.1-mini decides from audio alone on CPU. Both were trained on extra non-native English speech so they wait through mid-sentence word-finding pauses. — [LiveKit: Turn detector v1.1](https://livekit.com/blog/turn-detector-v1-1)
- eot-bench, all English: v1.1 reaches 810 ms latency at a 5% false-cutoff budget and 414 ms at 10%; v1.1-mini 1,124 ms and 738 ms. — [LiveKit: Turn detector v1.1](https://livekit.com/blog/turn-detector-v1-1)
- v1-mini uses about 310-340 MB of RAM per loaded copy. The older text-only `MultilingualModel` is deprecated and slated for removal in SDK 2.0; it is 396 MB on disk (Qwen2.5-0.5B-Instruct base), needs under 500 MB RAM and takes about 50-160 ms per turn on CPU. Its English true-positive rate is 99.3% and true-negative rate 87.0%. — [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md)
- Licence: "You cannot use the LiveKit models on a standalone basis or with any other frameworks." They can only be used together with the LiveKit Agents framework. The v1 and v1.1 posts say the mini models use the same LiveKit Model License. — [LiveKit Model License](https://huggingface.co/livekit/turn-detector/blob/main/LICENSE); [LiveKit: Turn detector v1.1](https://livekit.com/blog/turn-detector-v1-1)
- The local model is loaded through an "in-process ctypes transport for `turn-detector-v1-mini`", not an ONNX file. — [livekit/agents transports.py](https://github.com/livekit/agents/blob/main/livekit-agents/livekit/agents/inference/eot/transports.py)
- The legacy `livekit/turn-detector` HF repo had 875,886 downloads in the last 30 days. — [HF livekit/turn-detector](https://huggingface.co/livekit/turn-detector)

#### NVIDIA parakeet_realtime_eou_120m-v1 and other STT models with end-of-utterance tokens
- Cache-aware streaming FastConformer-RNNT, 120M parameters, English only, 80-160 ms ASR latency, emits an `<EOU>` token at the end of each utterance. No punctuation or capitalization. Average WER 9.30% on the HF OpenASR leaderboard sets in the 160 ms setting. NVIDIA Open Model License. — [HF nvidia/parakeet_realtime_eou_120m-v1](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- EOU latency is 160 ms median, 280 ms at the 90th percentile, 320 ms at the 95th. This was measured on TTS-generated DialogStudio audio with 3 seconds of silence appended to each sample. The card reports no false-EOU or early-cutoff rate. — [HF nvidia/parakeet_realtime_eou_120m-v1](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- The official file is a `.nemo` checkpoint (NeMo 2.5.3 or later); the card lists CUDA hardware only. — [HF nvidia/parakeet_realtime_eou_120m-v1](https://huggingface.co/nvidia/parakeet_realtime_eou_120m-v1)
- In NVIDIA's voice-agent stack it is the only listed model that emits EOU and end-of-backchannel (EOB) tokens. `nemotron-speech-streaming-en-0.6b` has punctuation but no EOU tokens, and "no current streaming model gives you both". The shipped device default is `cuda`. — [NVIDIA NeMo Voice Agent docs: speech recognition](https://docs.nvidia.com/nemo/labs-voice-agent/about/core-concepts/speech-pipeline/speech-recognition)
- Community ONNX ports exist but are little used: `soniqo/Parakeet-EOU-120M-ONNX-INT8` 143 downloads, `ysdede/parakeet-realtime-eou-120m-v1-onnx` 47. The busiest port is CoreML for Apple hardware (`FluidInference/parakeet-realtime-eou-120m-coreml`, 51,103 downloads). — [HF model search: parakeet eou](https://huggingface.co/models?search=parakeet%20eou)
- It is not among the models in eot-bench or TurnBench. — [eot-bench README](https://github.com/livekit/eot-bench); [TurnBench](https://huggingface.co/papers/2608.25218)

#### Kyutai semantic VAD (Unmute)
- "Kyutai STT predicts not only the text but also the probability that the user is done talking." "The delay for the pause prediction adapts based on the content and intonation of what the user is saying." "The semantic VAD is available in the Rust server but not yet in the other implementations." — [Kyutai STT](https://kyutai.org/stt)
- Only `kyutai/stt-1b-en_fr` (~1B parameters, English and French, 0.5 s delay) has the semantic VAD. Weights are CC-BY 4.0. — [HF kyutai/stt-1b-en_fr](https://huggingface.co/kyutai/stt-1b-en_fr)
- The production path is a Rust GPU server: an L40S GPU serves 64 connections at 3x real time. — [delayed-streams-modeling README](https://github.com/kyutai-labs/delayed-streams-modeling)
- TurnBench: Kyutai semantic VAD has end-of-turn recall 0.773 at false-positive rate 0.059, median latency 1,007 ms. — [TurnBench](https://huggingface.co/papers/2608.25218)

#### TEN Turn Detection and TEN VAD
- TEN Turn Detection classifies transcript text as `finished`, `unfinished` or `wait`, using a fine-tuned Qwen2.5-7B. English and Chinese. Self-reported English accuracy on its own test set: finished 90.64%, unfinished 98.44%, wait 91%, against two unnamed competitors. — [ten-turn-detection README](https://github.com/TEN-framework/ten-turn-detection)
- Its licence is Apache-2.0 with added conditions: "You may not (i) host the ten-turn-detection or the Derivative Works on any End User devices" and may not deploy it in a way that competes with Agora. — [ten-turn-detection LICENSE](https://github.com/TEN-framework/ten-turn-detection/blob/main/LICENSE)
- 628 stars; HF weights (four safetensors shards) last changed 2025-05-27, 222 downloads. — [ten-turn-detection](https://github.com/TEN-framework/ten-turn-detection); [HF TEN-framework/TEN_Turn_Detection](https://huggingface.co/TEN-framework/TEN_Turn_Detection)
- TEN VAD is covered under the VAD question below.

#### Vogent Turn 80M
- Whisper-Tiny audio encoder plus SmolLM2-135M cut to 12 layers (~80M parameters). Takes up to 8 s of audio plus the previous and current lines of text. Self-reported 94.1% accuracy, AUPRC 0.975, on an unnamed test set. About 7 ms on a T4 GPU in fp16. "The current model release is not optimized for CPU inference." English only. Published 2025-10-17. — [Vogent blog](https://blog.vogent.ai/posts/voturn-80m-state-of-the-art-turn-detection-for-voice-agents); [vogent-turn README](https://github.com/vogent/vogent-turn)
- 55 stars, last push 2025-10-28; HF weights are access-gated, 41 downloads. — [vogent-turn](https://github.com/vogent/vogent-turn); [HF vogent/Vogent-Turn-80M](https://huggingface.co/vogent/Vogent-Turn-80M)

#### Namo Turn Detector v1
- Text-only. English model is DistilBERT-based, ~135 MB, <19 ms, 91.5% accuracy; the multilingual model is mmBERT-based, ~295 MB, <29 ms, 90.86% on English. Quantized ONNX. Apache-2.0. All figures are self-reported on its own 25,000-utterance set. — [NAMO-Turn-Detector-v1 README](https://github.com/videosdk-live/NAMO-Turn-Detector-v1)
- 49 stars, last push 2025-10-01; the English model has 5,039 downloads. — [NAMO-Turn-Detector-v1](https://github.com/videosdk-live/NAMO-Turn-Detector-v1); [HF Namo English](https://huggingface.co/videosdk-live/Namo-Turn-Detector-v1-English)

#### Newer models (2026)
- p99lab **turn-1-mini**: 5,369,033 parameters, 21 MB, audio only, English only, Apache-2.0, streaming (one value per 20 ms frame), 2.63-2.65 ms per 160 ms step on one CPU thread. Recommended single-channel end-of-turn threshold 0.36. The v1 ONNX streaming graphs remain in the repo; v2 runs on PyTorch CPU. Developed by one person. It struggles most with pauses inside numbers, letters and email addresses. — [HF p99lab/turn-1-mini](https://huggingface.co/p99lab/turn-1-mini)
- turn-1-mini on eot-bench, all English: 39.6% false cutoffs at 300 ms, 18.7% at 600 ms, 1,169 ms at a 5% budget, 862 ms at 10%. On short turns it is worse than Smart Turn at 300 ms (60.7% against 54.8%). — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- turn-1-mini has a community Pipecat integration that Pipecat "does not test or officially support". Presets: `fast()` 0.2, `balanced()` 0.5 (default), `patient()` 0.7. Known weakness: after a short answer followed by silence it can wait for the timeout. — [Pipecat docs: turn-1-mini](https://docs.pipecat.ai/api-reference/server/utilities/turn-detection/turn-1-mini)
- The HF repo was created 2026-10-06 and has 5,342 downloads and 8 likes. — [HF p99lab/turn-1-mini](https://huggingface.co/p99lab/turn-1-mini)
- p99lab **turn-1** (the larger model) needs about 6.6 GB of third-party speech encoders and reads the agent's last sentence; it ranks second on eot-bench. — [HF p99lab/turn-1](https://huggingface.co/p99lab/turn-1); [eot-bench README](https://github.com/livekit/eot-bench)
- **pipecat-turn-blend** (community, repo created 2026-11-13, 0 stars): one 105 MB ONNX file combining Silero VAD v6.2, a Whisper-Base student of turn-1, turn-1-mini and a logistic blend. Self-reported 23.5% false cutoffs at 300 ms on eot-bench English. Defaults: `blend_threshold` 0.75, `blend_min_silence_ms` 160, `blend_confirm_scores` 2, `timeout_secs` 3.0. — [Pipecat docs: pipecat-turn-blend](https://docs.pipecat.ai/api-reference/server/extensions/pipecat-turn-blend); [adhiraj4802/pipecat-turn-blend](https://github.com/adhiraj4802/pipecat-turn-blend)
- **ultraVAD** (Ultravox): open weights, 1.37 GB, uses conversation context plus current-turn audio. eot-bench English: 39.7% at 300 ms, 1,321 ms at a 5% budget. — [Daily: Smart Turn v3](https://www.daily.co/blog/announcing-smart-turn-v3-with-cpu-inference-in-just-12ms/); [eot-bench README](https://github.com/livekit/eot-bench)
- **VAP** (Voice Activity Projection, academic, audio-only) is the best system on TurnBench for two-channel dialogue: end-of-turn recall 0.845 at false-positive rate 0.055, median latency 368 ms. In eot-bench's single-channel "silent agent" setup it is near the bottom: 63.5% false cutoffs at 300 ms, 1,724 ms at a 5% budget. — [TurnBench](https://huggingface.co/papers/2608.25218); [eot-bench README](https://github.com/livekit/eot-bench)
- A Meta paper describes a 1.14M-parameter causal end-of-turn model with 36 ms latency, trained on about 350 hours of proprietary data. The paper does not state that code or weights are released. — [arXiv 2603.13379](https://arxiv.org/abs/2603.13379)
- The other eot-bench entries (Deepgram Flux, AssemblyAI, Soniox, Cartesia Ink 2, Gradium, JoinIn AI Baton, OpenAI GPT Realtime 2) are reached through provider API keys in the harness. — [eot-bench README](https://github.com/livekit/eot-bench)

### Inferences
- Smart Turn v3.2 is the only option that is local, CPU-fast, official ONNX, permissively licensed and backed by a large project. Its weakness is accuracy: it is the lowest-ranked learned local model on eot-bench, only modestly ahead of plain silence.
- Three independent measurements agree that Smart Turn-based endpointing lands about 1.0-1.4 s after the end of speech when tuned to rarely interrupt (eot-bench 1,051-1,384 ms at 5%, TurnBench median 1,017 ms, Meta 800-1,300 ms).
- LiveKit v1.1-mini is the strongest CPU model with open weights, but the licence text rules it out for a non-LiveKit app. The full v1.1 model is ruled out twice: it is cloud-only and would send audio off the machine.
- Parakeet EOU would mean running a second streaming recognizer all the time beside the existing Parakeet STT, most likely on the shared GPU, with no published evidence on how it handles mid-thought pauses. Its headline 160 ms figure comes from synthetic speech followed by 3 s of silence, which is the easy case.
- TEN Turn Detection is ruled out on three counts: 7B-parameter LLM, a licence clause against hosting on end-user devices, and no update since May 2025.
- turn-1-mini is technically attractive (streaming, 2.6 ms per step, Apache-2.0, ahead of Smart Turn on eot-bench latency) but is two months old with one maintainer and 8 likes. It does not yet meet the "popular and maintained enough to trust" bar. Worth re-checking in a few months.
- Smart Turn's model has not changed for 11 months while LiveKit shipped two generations. Its repo is still maintained, but accuracy improvements are not arriving quickly.

### Gaps
- No CPU timing for Smart Turn on a laptop-class CPU was found; published figures are for AWS and Modal instances.
- No independent benchmark includes Parakeet EOU, TEN Turn Detection, Namo, Vogent Turn or LiveKit's deprecated text model. Their accuracy figures are all self-reported on their own test sets.
- Inworld SAVA appears in eot-bench as a local adapter (43.0% at 300 ms, 1,299 ms at 5%), but I did not research its licence or size.
- "TurnWave" (a HF model card with self-reported eot-bench scores) and the Rust crate `wavekat-turn` appeared in search results and were not examined.
- Krisp's turn-taking model was not researched beyond the Smart Turn blog's note that it is proprietary and 65 MB.
- I did not find a maintained JavaScript/TypeScript port of Smart Turn. A GitHub repository search for "smart-turn" returned only the upstream repo.

## How do production stacks (Pipecat, LiveKit Agents, Kyutai Unmute, TEN framework) combine VAD with a turn model?

### Takeaway
All of them use the same three-part shape: a short VAD silence (200-550 ms) triggers the turn model, a confident "finished" ends the turn at once, and an "unfinished" verdict extends the wait to a fallback timeout of about 3-5 s (up to 10 s when an LLM says the user is thinking). None of them waits 2 s before asking the model.

### Cited Findings

#### Pipecat
- VAD defaults: `VAD_CONFIDENCE = 0.7`, `VAD_START_SECS = 0.2`, `VAD_STOP_SECS = 0.2`, `VAD_MIN_VOLUME = 0.6`. — [pipecat vad_analyzer.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/audio/vad/vad_analyzer.py)
- Smart Turn "works best when the VAD analyzer is set to a short `stop_secs` value"; 0.2 s is recommended and is the default. When VAD detects a pause, the model analyzes up to the most recent 8 s of the turn and classifies it complete or incomplete. — [Pipecat docs: Smart Turn overview](https://docs.pipecat.ai/server/utilities/smart-turn/smart-turn-overview)
- If the model says incomplete, the turn is not ended; if silence continues beyond `SmartTurnParams.stop_secs` (default 3.0 s) the turn is marked complete. Other defaults: `pre_speech_ms` 500, `max_duration_secs` 8. — [Pipecat docs: Smart Turn overview](https://docs.pipecat.ai/server/utilities/smart-turn/smart-turn-overview); [pipecat base_smart_turn.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/audio/turn/smart_turn/base_smart_turn.py)
- Smart Turn (`TurnAnalyzerUserTurnStopStrategy` with `LocalSmartTurnAnalyzerV3`) has been the default stop strategy since v0.0.102. — [Pipecat docs: Smart Turn overview](https://docs.pipecat.ai/server/utilities/smart-turn/smart-turn-overview)
- A watchdog, `user_turn_stop_timeout` (default 5.0 s), ends a user turn that the stop strategies did not end. — [pipecat user_turn_controller.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/turns/user_turn_controller.py)
- Optional second gate, `FilterIncompleteUserTurnStrategies`: the conversation LLM begins every response with a marker. `●` means complete and the reply is spoken. `◐` means cut off mid-sentence: suppress the reply and wait 5.0 s (`incomplete_short_timeout`). `○` means the user needs time to think: suppress and wait 10.0 s (`incomplete_long_timeout`). After the timeout the LLM is re-prompted and says something like "Go ahead, I'm listening." — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns)
- This gate is appended after the normal detector chain: Smart Turn decides the user stopped, the LLM inference runs, and the turn ends only if the LLM marks it complete. — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns)
- A third option, `ClassifierUserTurnStrategies`, uses a text classifier on the user's words plus the bot's last line: `short_timeout` 5.0 s, `long_timeout` 10.0 s, `classification_timeout` 1.0 s. It runs alongside Smart Turn and both must agree. — [pipecat user_turn_strategies.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/turns/user_turn_strategies.py)

#### LiveKit Agents
- Silero VAD plugin defaults: `min_speech_duration` 0.05 s, `min_silence_duration` 0.55 s, `prefix_padding_duration` 0.5 s, `activation_threshold` 0.5. — [livekit silero vad.py](https://github.com/livekit/agents/blob/main/livekit-plugins/livekit-plugins-silero/livekit/plugins/silero/vad.py)
- Endpointing defaults: `min_delay` 0.5 s and `max_delay` 3.0 s; with the multimodal detector 0.3 s and 2.5 s. `unlikely_threshold` is calibrated per language and model. A prediction that takes longer than about 1 second is abandoned and the turn is committed. — [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md)
- The logic: start from `min_delay`; if the end-of-turn probability is below `unlikely_threshold`, use `max_delay` instead. — [livekit audio_recognition.py](https://github.com/livekit/agents/blob/main/livekit-agents/livekit/agents/voice/audio_recognition.py)
- Endpointing mode is `"fixed"` by default; a `"dynamic"` mode (alpha 0.9) adapts the delay within the range. — [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md)

#### Kyutai Unmute
- The STT stream carries a pause score. Unmute smooths it with an exponential moving average (attack and release 0.01 s) and declares a pause when the value exceeds 0.6. — [unmute speech_to_text.py](https://github.com/kyutai-labs/unmute/blob/main/unmute/stt/speech_to_text.py); [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/main/unmute/unmute_handler.py)
- Interruption of the bot needs the pause score below 0.4 and more than 3 s of received audio (`UNINTERRUPTIBLE_BY_VAD_TIME_SEC = 3`). — [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/main/unmute/unmute_handler.py)
- After 7.0 s of user silence (`USER_SILENCE_TIMEOUT`) Unmute adds a silence marker to the chat so the LLM speaks. — [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/main/unmute/unmute_handler.py)
- "Flush trick": the STT has a 500 ms delay, so after end of speech Unmute asks the server to process the audio already sent as fast as it can. "The server runs at around 4x real time, so it can process this audio in around 125ms = 500ms/4." — [Kyutai STT](https://kyutai.org/stt)

#### TEN framework
- The TEN agent's turn-detection extension calls the model through an OpenAI-compatible endpoint (default `http://localhost:8000/v1`, temperature 0.1) and has `force_threshold_ms = 5000`, which forces a response after 5 s; 0 or less disables it. — [ten_turn_detection config.py](https://github.com/TEN-framework/ten-framework/blob/main/ai_agents/agents/ten_packages/extension/ten_turn_detection/config.py)
- The `wait` class exists so the agent stays silent when told to ("Shut up"); `unfinished` covers "the user has momentarily paused but intends to continue speaking". — [ten-turn-detection README](https://github.com/TEN-framework/ten-turn-detection)

#### NVIDIA NeMo Voice Agent
- With the EOU model, transcripts go out as interim frames and the turn-taking service promotes text to final when it sees the `EOU`/`EOB` suffix. If VAD reports the user stopped while ASR has not emitted EOU, the service logs `[EOU missing]` and resets the encoder cache. One shipped config sets `vad.stop_secs` to 1.2 s. — [NVIDIA NeMo Voice Agent docs: speech recognition](https://docs.nvidia.com/nemo/labs-voice-agent/about/core-concepts/speech-pipeline/speech-recognition)

#### Other reference points
- OpenAI Realtime `semantic_vad` has an `eagerness` setting; low, medium and high have maximum timeouts of 8 s, 4 s and 2 s. "auto" is the default and equals medium. — [OpenAI: Realtime VAD guide](https://developers.openai.com/api/docs/guides/realtime-vad)
- eot-bench models every deployed policy with three knobs: `threshold` (confidence needed to end the turn), `action_delay` (minimum silence before the system may act on the score) and `timeout` (maximum silence before ending the turn anyway). It re-scores during silence every 0.1 s by default. — [eot-bench README](https://github.com/livekit/eot-bench)
- Best Smart Turn v3.2 settings found by that sweep, all English: for a 5% false-cutoff budget, threshold 0.91, action delay 0.9 s, timeout 2.0 s (mean latency 1.384 s, "Detect" 56.0%); for 10%, threshold 0.13, action delay 0.8 s, timeout 2.0 s (0.956 s, Detect 87.0%). — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)

### Inferences
- The common pattern is "short silence triggers the model, model picks a short or long wait". talk-back's 2,000 ms segment silence is 4-10 times longer than the trigger other stacks use (200 ms Pipecat, 550 ms LiveKit).
- "The user paused but isn't done" is handled the same way everywhere: do nothing and wait for a longer timeout (3 s Pipecat and LiveKit, 5 s TEN, 5-10 s Pipecat LLM gate, 7 s Unmute, 8 s OpenAI low). talk-back's 6,000 ms is already at the patient end of this range, which suits a journal.
- For Smart Turn, the default 0.5 threshold is not what gives few interruptions. The eot-bench sweep needed a 0.91 threshold plus 0.9 s of silence to stay under 5% false cutoffs.
- At that strict setting Smart Turn's "Detect" value is 56.0%. I read this column as the share of true turn-ends where the model fired before the timeout, but the report excerpt I read does not define it. If so, a little under half of finished turns still fall through to the timeout, so the timeout value matters as much as the model.

### Gaps
- I did not find TEN documentation of the VAD silence duration it uses before calling TEN Turn Detection; the extension README is an empty template.
- LiveKit's per-language `unlikely_threshold` values were not extracted.
- Pipecat docs do not quantify the latency added by the LLM marker gate.
- The eot-bench per-cohort report gives operating-point settings (threshold, action delay, timeout) only for the pooled English set; I did not find them for the `general` cohort alone.

## Is there research or practitioner evidence on turn-taking for slow, reflective or hesitant speech? How do audio-prosody models compare with text-only models there?

### Takeaway
I found no study or benchmark of reflective, journal-style speech; all evidence is from task-oriented or casual dialogue, where pauses are shorter. That evidence shows silence alone needs about 1.6 s to keep false cutoffs to 5%, that models combining audio with language do best, and that small audio-only models such as Smart Turn sit between those and plain silence. Text and prosody each catch cases the other misses.

### Cited Findings
- eot-bench labels every pause of at least 100 ms inside a real user turn as `hold` (mid-turn hesitation) or `eot` (true end), and scores models at those pauses. Data: real human-to-agent turns "from a task-oriented conversation", 14 languages. — [eot-bench README](https://github.com/livekit/eot-bench)
- Silence-only baseline, English `general` cohort (400 turns): 55.6% false cutoffs if it answers after 300 ms, 21.7% after 600 ms; it needs 1,600 ms to get to 5% and 1,000 ms to get to 10%. On the pooled English set (2,288 turns): 79.3%, 33.4%, 1,600 ms, 1,130 ms. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- Same benchmark, `general` cohort, latency at a 5% false-cutoff budget: LiveKit v1.1 (audio plus agent text, cloud) 462 ms; p99lab turn-1 553 ms; LiveKit v1.1-mini (audio only) 812 ms; turn-1-mini (audio only) 849 ms; ultraVAD (audio plus context) 899 ms; Smart Turn v3.2 (audio only) 1,051 ms; VAP 1,131 ms; silence only 1,600 ms. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- Accented English is harder: Smart Turn v3.2 has 51.3% false cutoffs at 300 ms and 1,224 ms latency at 5%; LiveKit v1.1 has 12.4% and 700 ms. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- Short replies are hardest for everything: at a 5% budget Smart Turn v3.2 needs 1,761 ms and the silence baseline 2,060 ms; LiveKit v1.1 needs 1,096 ms. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- LiveKit on hesitant speakers: non-native speakers often pause mid-sentence to find a word, and both v1.1 models were trained on more such speech so they wait through these pauses. A short answer such as "Seven…" can precede a longer one, so v1.1 uses the agent's question to decide. — [LiveKit: Turn detector v1.1](https://livekit.com/blog/turn-detector-v1-1)
- LiveKit argues identical transcripts can need acoustic cues (intonation, pitch, rhythm) to tell finished from unfinished, and gives a "pizza" example. — [LiveKit: Solving end-of-turn detection](https://livekit.com/blog/solving-end-of-turn-detection)
- Pipecat's source makes the same point from the other side: "Smart turn hears from how the user sounds that more is coming after words that read complete, such as 'I want to go to Paris', which the classifier can't tell from the words." — [pipecat user_turn_strategies.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/turns/user_turn_strategies.py)
- Smart Turn is trained and tested on filler cases. Its README suggests trying "I can't seem to, um ..." against "I can't seem to, um, find the return label." On its own test sets it scores 87.14% on mid-utterance fillers (140 samples, FPR 7.14%) and 96.69% on end fillers (181 samples, FPR 0.00%). — [smart-turn README](https://github.com/pipecat-ai/smart-turn); [smart-turn-v3.2-cpu benchmark](https://huggingface.co/pipecat-ai/smart-turn-v3/blob/main/benchmarks/smart-turn-v3.2-cpu.md)
- TurnBench (about 30 hours of studio-recorded two-person English dialogue): the human median pause within one speaker's turn is 0.51 s, matching Switchboard. Its gold labels hold 8,197 end-of-turn points and 4,254 mid-turn pauses. In smooth handovers humans start speaking a median 151 ms before the other's turn ends. — [TurnBench](https://huggingface.co/papers/2608.25218)
- TurnBench finds acoustic-only endpointing (energy VAD, OpenAI server VAD) reaches high recall only at false-positive rates far above budget (0.632 and 0.525), while "linguistically informed" endpointers stay within budget. OpenAI's two modes differ only in endpointing logic, yet false-positive rates are 0.525 (server VAD) and 0.018 (semantic VAD); semantic VAD's recall is 0.303. "No system is simultaneously fast, selective, and high-recall." — [TurnBench](https://huggingface.co/papers/2608.25218)
- TurnBench does not analyze hesitations or fillers separately; fillers are folded into the Turn category. — [TurnBench](https://huggingface.co/papers/2608.25218)
- Fillers ("uh", "um"): a study using the VAP model finds they "can serve as a turn-holding cue for the listener", but the effect "is perhaps not as strong as could be expected", probably because other cues are redundant. A filler's prosody and position significantly change the turn-hold probability. There is no difference between "uh" and "um". (Jiang, Ekstedt, Skantze, ICPhS 2023.) — [arXiv 2305.02101](https://arxiv.org/abs/2305.02101)
- Practitioner report (OpenAI developer forum, 2025-11-24): with `semantic_vad` at eagerness `low`, "I'm finding it still interrupts users a bit too frequently during natural pauses in speech", notably during longer answers and while users are "formulating their next point". The poster asks for a `very_low` or `patient` setting. The thread shows no replies. — [OpenAI community thread](https://community.openai.com/t/semantic-vad-request-for-additional-eagerness-settings-below-low/1367398)
- Pipecat separates two kinds of unfinished turn: cut off mid-sentence (wait 5 s) and "needs time to think" (wait 10 s). — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns)
- Deepgram's evaluation write-up (2025-10-27) compared Flux, AssemblyAI, Smart Turn, Krisp and LiveKit's model on over 100 hours of real conversation, but publishes no per-model precision, recall or latency and does not analyze pauses or disfluencies. — [Deepgram: Evaluating end-of-turn detection models](https://deepgram.com/learn/evaluating-end-of-turn-detection-models)
- From search-result snippets only (pages not read in full): a 2026 Turkish study reports that a text-only model was close to chance at telling a finished turn from a mid-turn pause — [arXiv 2610.42010](https://arxiv.org/pdf/2610.42010); a 2022 SIGDIAL paper cites mean between-turn gaps of 0-200 ms — [SIGDIAL 2022](https://aclweb.org/anthology/2022.sigdial-1.20.pdf); a glossary describes fixed non-speech thresholds of 500-1,000 ms as common — [Arize: turn detection](https://arize.com/glossary/turn-detection/); AssemblyAI's streaming presets wait 640 ms, 1,280 ms and 2,560 ms — [AssemblyAI docs: turn detection](https://assemblyai.com/docs/streaming/turn-detection).

### Inferences
- Reflective speech is untested ground for every model here. Task-oriented callers pause a median of about half a second mid-turn; a person journaling pauses for several seconds. Any threshold taken from eot-bench will be too eager for talk-back and should be loosened and then tuned on real journal recordings.
- The ranking on eot-bench suggests the order of value is: audio plus language context, then audio-only, then silence-only. No pure text-only model appears on that leaderboard, so there is no like-for-like public comparison of text-only against audio-only on real pauses.
- Text and prosody are complementary, not rivals. Text catches syntactically unfinished endings ("because", "and then I", a trailing "um"). Prosody catches the opposite case: words that read as complete but sound unfinished. A journal needs both, because a reflective speaker often ends a pause-bounded chunk on a grammatically complete sentence and then carries on.
- talk-back's current text rule (question mark or request phrase means reply now) has a failure mode that journaling makes likely: rhetorical or self-directed questions ("why do I keep doing that?") followed by more speech. An audio model is the only cheap local signal that could veto that.
- eot-bench shows that for small audio models the gain over tuned silence is real but modest (Smart Turn 1,051 ms against 1,600 ms on general English at a 5% budget). The large gain available to talk-back comes from replacing a blanket 6 s wait, not from the model being highly accurate.

### Gaps
- No research, benchmark or practitioner write-up specific to journaling, therapy, coaching or other reflective voice apps was found. One targeted search returned only general material.
- No published measurement of how any of these models behave at pauses longer than about 2-3 s. eot-bench timeouts in the sweep top out around 3.5 s.
- I did not read the full text of the fillers paper, so I have no effect sizes or pause durations from it.
- No public head-to-head of a text-only model against an audio-only model on the same real-pause dataset.

## Is there a newer Silero VAD release (v6 or later) or a better VAD (TEN VAD, others) worth switching to, with measured benefits?

### Takeaway
talk-back already ships the newest Silero model: `models/silero_vad.onnx` is byte-identical to the v6.3 release of 2026-11-23, which specifically improved short-pause detection and end-of-speech delay. There is no measured reason to switch to TEN VAD, and its licence is more restrictive.

### Cited Findings
- Silero VAD release history: v5.1.2 (2024-10-09), v6.0 (2025-08-26), v6.2 (2025-11-06), v6.2.1 (2026-02-24), v6.2.2 (2026-09-17), v6.2.3 (2026-09-23), v6.3 (2026-11-23). The repo has 10,837 stars and was last pushed 2026-11-26. MIT licence. — [silero-vad releases](https://github.com/snakers4/silero-vad/releases)
- v6.0: "16% less errors on noisy real-life data", "11% less errors on multi-domain validation". Known remaining issues: music with voice-like instruments and very high-pitched voices. — [silero-vad v6.0](https://github.com/snakers4/silero-vad/releases/tag/v6.0)
- v6.2: reworked training; better on unusual, child, cartoon and muted voices and lower-quality phone calls. — [silero-vad v6.2](https://github.com/snakers4/silero-vad/releases/tag/v6.2)
- v6.3: new 16 kHz and 8 kHz models that are a drop-in replacement (same file names, inputs, outputs). "160-256 ms pauses inside speech are found 91% of the time instead of 82%, and 96-128 ms pauses 62% of the time instead of 38%." Median end-of-speech delay "drops from 64 ms to near zero". Fewer false positives on non-speech. "At the same threshold v6.3 is slightly stricter than v6.2. If you tuned the threshold for v6.2, re-check it." — [silero-vad v6.3](https://github.com/snakers4/silero-vad/releases/tag/v6.3)
- v6.3's `silero_vad.onnx` has a simpler graph: 163 nodes instead of 689 and 1 `If` node instead of 25. A 16 kHz-only file with no `If` nodes, `silero_vad_16k_op15.onnx`, is 1.25 MB. — [silero-vad v6.3](https://github.com/snakers4/silero-vad/releases/tag/v6.3)
- The file in talk-back (`/home/paul/Projects/talk-back/models/silero_vad.onnx`, 2,204,103 bytes) has git blob hash `f3aa68d990e039c19832edc9c04f79e473bf71b3`, the same as `silero_vad.onnx` at the v6.3 tag. Earlier tags (v5.1.2 to v6.2.1) are 2,327,524 bytes with different hashes. — [silero_vad.onnx at v6.3](https://github.com/snakers4/silero-vad/blob/v6.3/src/silero_vad/data/silero_vad.onnx)
- Silero's own quality table (31.25 ms chunks, 16 kHz): multi-domain ROC-AUC is 0.97 for Silero v6, 0.96 for v5, 0.93 for TEN VAD, 0.73 for WebRTC. Accuracy on noise-only clips: ESC-50 0.87 for Silero v6, 0.61 for v5, 0.42 for TEN VAD; private noise set 0.71, 0.44 and 0.47. This table predates v6.3. — [Silero quality metrics wiki](https://github.com/snakers4/silero-vad/wiki/Quality-Metrics)
- TEN VAD's own claims: better precision than Silero and WebRTC on its test set; lower compute and a smaller library (306 KB in the first row of its platform table, against 2.16-2.22 MB for Silero); and it "rapidly detects speech-to-non-speech transitions, whereas Silero VAD suffers from a delay of several hundred milliseconds". 16 kHz input, hop size 160 or 256 samples (10 or 16 ms). ONNX model released June 2025; integrated in sherpa-onnx July 2025. — [ten-vad README](https://github.com/TEN-framework/ten-vad)
- TEN VAD has 2,329 stars and was pushed 2026-12-07. Its licence is Apache-2.0 with added conditions, including not deploying it "in a way that competes with Agora's offerings". — [ten-vad](https://github.com/TEN-framework/ten-vad); [ten-vad LICENSE](https://github.com/TEN-framework/ten-vad/blob/main/LICENSE)
- Independent benchmark (arXiv 2610.14607, October 2026; LibriVAD-small, 2,214 noisy utterances, nine noise types, -5 to 20 dB SNR): TEN VAD reaches frame-level AUC 0.917 at a 16 ms hop and is "almost insensitive to frame length (AUC 0.916 to 0.919)". Silero matches TEN only near its native 32 ms input and drops to 0.63 at 20 ms, which the authors suspect is an artefact of their fixed-frame protocol and did not ablate. The Silero version is not stated. Babble noise at low SNR stays close to chance for TEN. — [arXiv 2610.14607](https://arxiv.org/abs/2610.14607)

### Inferences
- No VAD change is needed. talk-back runs Silero at its native 512-sample (32 ms) frame, which is where the one independent benchmark finds Silero and TEN VAD level.
- TEN VAD's "several hundred milliseconds" claim about Silero's end-of-speech delay was published in 2025 against an earlier Silero. Silero v6.3 reports a near-zero median delay, so that advantage is likely gone or much smaller. This has not been independently re-measured.
- v6.3's better detection of 100-250 ms pauses matters for the design proposed below: a 200-300 ms pause trigger depends on the VAD seeing short silences reliably.
- Because v6.3 is "slightly stricter" at the same threshold, talk-back's 0.5 threshold was presumably chosen with v6.3 already in place; no action unless speech onsets are being missed.

### Gaps
- No independent benchmark of Silero v6.3 against TEN VAD exists yet; v6.3 is two weeks old.
- The independent paper does not state which Silero version it tested.
- FireRed VAD appears in Silero's table (multi-domain ROC-AUC 0.94, streaming variant 0.93) but I did not research it further.
- No measurement of either VAD on a laptop microphone with quiet, trailing-off speech, which is the case that matters for a journal.

## Could Claude itself, or a tiny local LLM, judge "is the user done?" from the transcript fast enough, and how do text-based EOU models compare with audio models in published comparisons?

### Takeaway
Yes for Claude, with a caveat: Pipecat ships exactly this pattern (the conversation LLM starts its reply with a complete/incomplete marker), so it costs no extra call, but it only helps after a transcript exists and a separate fast-model call would add roughly 0.7-1.0 s. Small local text models are fast enough (19-160 ms on CPU) but the good one is licence-locked and the open ones are unproven; no published benchmark puts a text-only model beside audio models on the same real pauses.

### Cited Findings
- Pipecat's `FilterIncompleteUserTurnStrategies` makes the conversation LLM emit a marker as the first character of every response: `●` complete, `◐` cut off mid-sentence (wait 5.0 s), `○` needs time to think (wait 10.0 s). It works with any `LLMService`, including `AnthropicLLMService`. If the LLM omits the marker, the text is passed through with a warning. — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns)
- Pipecat advises picking a marker that is a single token in the model's tokenizer, and suggests a separate classifier "for an LLM that doesn't follow the turn-completion marker instructions well". — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns); [pipecat user_turn_strategies.py](https://github.com/pipecat-ai/pipecat/blob/main/src/pipecat/turns/user_turn_strategies.py)
- Pipecat maintains an eval suite for this protocol across every text LLM service (about 8,500 runs per full sweep). Most scenarios exist twice: as written and lowercased with punctuation stripped, "since that is what a bot's LLM sees from streaming STT and the punctuated examples in the prompt are the easy version". Example scenario: "I'd go to Japan because I love" must yield an incomplete marker. — [pipecat evals/turn-completion README](https://github.com/pipecat-ai/pipecat/blob/main/evals/turn-completion/README.md)
- Latency of a separate Claude call (from a search-result snippet of Artificial Analysis, not read in full): Claude 4.5 Haiku without reasoning has a median time to first token of about 0.66-1.02 s depending on provider, measured with 10,000 input tokens. — [Artificial Analysis: Claude 4.5 Haiku providers](https://artificialanalysis.ai/models/claude-4-5-haiku/providers)
- Small local text models and their CPU speed: LiveKit's text model (Qwen2.5-0.5B base, 396 MB) takes about 50-160 ms per turn and scores English true-positive 99.3%, true-negative 87.0%; it is deprecated and LiveKit-only by licence. — [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md); [LiveKit Model License](https://huggingface.co/livekit/turn-detector/blob/main/LICENSE)
- Namo English (DistilBERT, ~135 MB, ONNX, Apache-2.0) reports under 19 ms and 91.5% accuracy on its own data. — [NAMO-Turn-Detector-v1 README](https://github.com/videosdk-live/NAMO-Turn-Detector-v1)
- TEN Turn Detection is a 7B-parameter LLM served over an OpenAI-compatible endpoint. — [ten-turn-detection README](https://github.com/TEN-framework/ten-turn-detection); [ten_turn_detection config.py](https://github.com/TEN-framework/ten-framework/blob/main/ai_agents/agents/ten_packages/extension/ten_turn_detection/config.py)
- LiveKit moved away from text-only: its 2024 model used transcript semantics; v1 (June 2026) takes speech audio directly "with no transcription step" and fuses semantic and acoustic branches. The text model is now deprecated. — [LiveKit: Solving end-of-turn detection](https://livekit.com/blog/solving-end-of-turn-detection); [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md)
- Published comparisons that mix input types: on eot-bench the top two English entries both combine audio with the agent's text (LiveKit v1.1, p99lab turn-1); audio-only small models follow (v1.1-mini, turn-1-mini, Smart Turn v3.2). Streaming-STT services that endpoint from their own recognition (Deepgram Flux, AssemblyAI, Soniox) land between: Flux 1,409 ms and AssemblyAI 1,381 ms at a 5% budget, close to Smart Turn's 1,384 ms. — [eot-bench README](https://github.com/livekit/eot-bench)
- eot-bench feeds text to adapters with a default `--transcript-lag` of 0.5 s: a model only sees words that ended at least 0.5 s before the decision time. — [eot-bench README](https://github.com/livekit/eot-bench)
- TurnBench: OpenAI's semantic VAD is very selective (false-positive rate 0.018) but misses most turn ends within the scoring window (recall 0.303, median latency 793 ms). Gemini 3.1 Live is similar: false-positive rate 0.022, recall 0.657, median 1,234 ms. — [TurnBench](https://huggingface.co/papers/2608.25218)
- Deepgram reports that its accuracy findings "held for all-in-one solutions, text-based turned detectors and audio-only models" but gives no per-model numbers. — [Deepgram: Evaluating end-of-turn detection models](https://deepgram.com/learn/evaluating-end-of-turn-detection-models)

### Inferences
- In talk-back the transcript already goes to Claude, so letting Claude decide adds no privacy cost (text, not audio, leaves the machine, as it does today). The Pipecat marker pattern maps directly: Claude answers with a "still listening" marker instead of a reply when the transcript reads unfinished.
- The cost is time and noise, not privacy. Claude can only judge after STT has produced text, and a Claude Code turn takes longer than a local 10-100 ms model. So Claude is suited to being a last-line veto on whether to speak, not the thing that decides when to stop listening.
- A text judge cannot make the fast path faster than the transcript arrives. An audio model can run at the first 200-300 ms of silence, before or alongside STT. That ordering, more than accuracy, is why audio models suit the first decision and text suits the second.
- Parakeet output without reliable punctuation weakens any text judge (Pipecat tests unpunctuated variants for this reason). talk-back's existing rule relies on "?" so it depends on the STT model punctuating well.
- A dedicated tiny local text model is not worth adding now: LiveKit's is licence-blocked, Namo is unmaintained since October 2025 and unbenchmarked, and talk-back's hand-written text rule plus Claude already cover the text side.

### Gaps
- Pipecat does not publish per-model pass rates from its turn-completion evals, so I have no figure for how reliably Claude models follow the marker protocol.
- I have no measurement of Claude Code turn latency inside talk-back; the Haiku figure is an API time-to-first-token from a search snippet.
- No public benchmark scores a text-only end-of-turn model (LiveKit text, Namo, TEN) on eot-bench or TurnBench.
- Whether Parakeet as configured in talk-back emits punctuation was not checked here.

## Concretely, what would replace the current "2000 ms segment + text rule + 6000 ms fallback", and what latency saving is realistic?

### Takeaway
Keep Silero v6.3, cut the pause trigger from 2,000 ms to about 300 ms, run Smart Turn v3.2 at each pause, and use its score with the existing text rule to choose one of three waits: about 0.8 s when both agree the user is done, about 1.5 s when the audio model alone is confident, and 6 s (unchanged) when either signal says the user is mid-thought. A realistic saving is about 1.2 s on question and request turns (2 s to about 0.8 s) and about 4 s on plain statements the model recognises as finished (6 s to about 1.5-2 s); turns the model misses still wait 3-6 s.

### Cited Findings
These are the measured facts the recommendation rests on. The recommendation itself is under Inferences.
- Current talk-back values: `silenceMs: 2000`, `threshold: 0.5`, `minSpeechMs: 250`, `preRollMs: 300`, and `REPLY_AFTER_SILENCE_MS = 6000`. — `/home/paul/Projects/talk-back/helper/segmenter.ts` (local file, read 2026-12-08); upstream model identity: [silero_vad.onnx at v6.3](https://github.com/snakers4/silero-vad/blob/v6.3/src/silero_vad/data/silero_vad.onnx)
- Pipecat triggers Smart Turn after 0.2 s of VAD silence and falls back to 3.0 s of silence if the model says incomplete. — [Pipecat docs: Smart Turn overview](https://docs.pipecat.ai/server/utilities/smart-turn/smart-turn-overview)
- LiveKit waits 0.55 s of VAD silence, then 0.5 s minimum or 3.0 s maximum endpointing delay depending on the model's probability. — [livekit silero vad.py](https://github.com/livekit/agents/blob/main/livekit-plugins/livekit-plugins-silero/livekit/plugins/silero/vad.py); [LiveKit docs: Turn detector](https://docs.livekit.io/agents/logic/turns/turn-detector.md)
- Smart Turn v3.2 on eot-bench English, best policy for at most 5% false cutoffs: threshold 0.91, action delay 0.9 s, timeout 2.0 s, mean latency 1.384 s, Detect 56.0%. For at most 10%: threshold 0.13, action delay 0.8 s, timeout 2.0 s, mean latency 0.956 s, Detect 87.0%. If forced to answer within 300 ms it cuts off 46.8% of turns; within 600 ms, 22.9%. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- On the `general` English cohort, Smart Turn v3.2 reaches a 5% budget at 1,051 ms against 1,600 ms for silence alone, and a 10% budget at 739 ms against 1,000 ms. — [eot-bench English report](https://github.com/livekit/eot-bench/blob/main/output/livekit__eot-bench-data__validation__min_silence_100ms/en/comparison/report.md)
- Smart Turn runs in 12.6-94.8 ms on server CPUs and needs the whole current turn, truncated to the last 8 s and zero-padded at the front. Re-run it on the whole turn when the user resumes and pauses again. — [Daily: Smart Turn v3](https://www.daily.co/blog/announcing-smart-turn-v3-with-cpu-inference-in-just-12ms/); [smart-turn README](https://github.com/pipecat-ai/smart-turn)
- Recommended ONNX Runtime session options for Smart Turn: sequential execution, `inter_op_num_threads=1`, `ORT_ENABLE_ALL`, `CPUExecutionProvider`. — [Daily: Smart Turn v3](https://www.daily.co/blog/announcing-smart-turn-v3-with-cpu-inference-in-just-12ms/)
- Smart Turn's preprocessing is Whisper log-mel features over an 8 s window (`WhisperFeatureExtractor(chunk_length=8)`, `do_normalize=True`). — [smart-turn inference.py](https://github.com/pipecat-ai/smart-turn/blob/main/inference.py)
- Long-wait values used elsewhere when the user is judged unfinished: 3.0 s (Pipecat Smart Turn, LiveKit max delay), 5.0 s (Pipecat watchdog, TEN force threshold, Pipecat "cut off mid-sentence"), 7.0 s (Unmute), 8 s (OpenAI eagerness low), 10.0 s (Pipecat "needs time to think"). — [Pipecat docs: filter incomplete turns](https://docs.pipecat.ai/api-reference/server/utilities/turn-management/filter-incomplete-turns); [unmute_handler.py](https://github.com/kyutai-labs/unmute/blob/main/unmute/unmute_handler.py); [OpenAI: Realtime VAD guide](https://developers.openai.com/api/docs/guides/realtime-vad); [ten_turn_detection config.py](https://github.com/TEN-framework/ten-framework/blob/main/ai_agents/agents/ten_packages/extension/ten_turn_detection/config.py)
- Users of OpenAI's most patient setting (8 s maximum) still report being cut off while "formulating their next point". — [OpenAI community thread](https://community.openai.com/t/semantic-vad-request-for-additional-eagerness-settings-below-low/1367398)
- Unmute hides STT delay by processing already-received audio as soon as a pause is detected (about 125 ms instead of 500 ms). — [Kyutai STT](https://kyutai.org/stt)
- eot-bench's harness is Apache-2.0 and accepts any dataset in its schema (`id`, `language`, `audio`, `silence_spans` with optional `hold`/`eot` labels), with a local Smart Turn adapter. — [eot-bench README](https://github.com/livekit/eot-bench)

### Inferences

#### Recommended design
Everything in this subsection is my recommendation, built from the findings above. The thresholds are starting points to tune on real journal audio; none has been tested on reflective speech.

| Stage | Today | Proposed | Basis |
|---|---|---|---|
| VAD | Silero v6.3, threshold 0.5, 32 ms frames | Unchanged | Already the latest; v6.3 improved short-pause detection |
| Pause trigger | 2,000 ms silence ends a segment | 300 ms silence starts evaluation (do not reply yet) | Pipecat 200 ms, LiveKit 550 ms |
| On pause | Send segment to Parakeet | In parallel: run Smart Turn v3.2 (int8 ONNX, in the existing onnxruntime-node process) on the last 8 s of the turn, and start Parakeet on the audio so far | Smart Turn README; Unmute flush trick |
| Decision | Text rule, else wait 6,000 ms | Three waits, below | eot-bench policy knobs: threshold, action delay, timeout |
| Speech resumes | New segment | Cancel the pending reply, keep one growing turn, re-run Smart Turn on the whole turn at the next pause | Smart Turn README |

The three waits, counted as total silence since the user's last word:

1. **Fast, about 800 ms.** Smart Turn probability at least 0.9 **and** the existing text rule fires (ends with "?", contains a request phrase, or is an answer of three words or fewer to Claude's question). Two independent signals agree. 0.9 mirrors the 0.91 threshold eot-bench found for a 5% budget; 800 ms mirrors the 0.8-0.9 s action delays in the same sweep.
2. **Normal, about 1,500 ms.** Smart Turn probability at least 0.9 but the text rule is silent (a plain statement). The eot-bench setting is 0.9 s; I add about 0.6 s because that figure comes from task-oriented speech and a journal user pauses longer. If the text rule fires but Smart Turn is between 0.5 and 0.9, also use this wait.
3. **Hold, 6,000 ms (unchanged).** Smart Turn probability below 0.5, or the transcript ends in a filler or connective ("um", "uh", "and", "but", "so", "because", "like", "I"). A text ending like that should override a confident audio score. Everything else (probability 0.5 to 0.9, no text signal) waits about 3,000 ms, matching Pipecat's and LiveKit's fallback.

Keep 6,000 ms as the long wait. It sits between Pipecat's 5 s and 10 s gates and below OpenAI's 8 s, and the brief says being cut off is worse than waiting. If recordings show users resuming after more than 6 s, raise only the hold case to 8,000 ms.

Optional last check, at no extra model cost: let Claude decline to reply when the transcript reads unfinished, in the style of Pipecat's `●`/`◐`/`○` markers. This catches cases both local signals got wrong, at the price of an occasional wasted Claude turn.

#### Smallest useful first step
Lowering `silenceMs` alone, from 2,000 to about 800-1,000 ms, already speeds up the existing fast path by about 1 s with no new model, because a segment boundary is not a reply: only the text rule or the 6 s timer triggers one. The risk is a self-directed question mid-thought ("why do I keep doing that?") triggering a reply sooner than today. Smart Turn is what reduces that risk, so the two changes belong together.

#### Realistic saving
- **Questions, requests and short answers** (today about 2,000 ms plus STT): about 800 ms, with STT already running. Saving about 1.2 s, plus the STT time now overlapped with the wait.
- **Plain statements the audio model marks finished** (today 6,000 ms): about 1,500 ms. Saving about 4.5 s.
- **Finished turns the model scores 0.5 to 0.9**: about 3,000 ms. Saving about 3 s.
- **Finished turns the model scores under 0.5**: 6,000 ms, no saving. At the strict 0.91 setting Smart Turn fired on 56.0% of eot-bench English turn-ends (if "Detect" means what I take it to mean), so expect a large minority of statements to land in the 3 s or 6 s bucket.
- **Interruptions**: at the eot-bench operating point Smart Turn interrupted 4.8% of turns with a 0.9 s delay on task-oriented speech. With a 1.5 s delay, a text veto and reflective speakers, the true rate for talk-back is unknown. It must be measured.

#### Integration notes
- Smart Turn is one more ONNX session in the helper. The only new code of substance is the Whisper log-mel feature extraction (16 kHz, 8 s window, 80 mel bins), which the Python reference gets from `transformers`. In TypeScript this needs a mel implementation or a library that provides Whisper's feature extractor; I did not verify a specific one.
- The helper must keep a rolling buffer of the current turn (at least 8 s) across segment boundaries, since Smart Turn wants the whole turn, not the last segment.
- Tuning should use talk-back's own audio. Logging, for each pause, the Smart Turn probability, the silence length and whether the user resumed gives labelled `hold`/`eot` pauses for free; the eot-bench harness can then sweep threshold, delay and timeout on that data.

#### What I would not do
- Not Parakeet EOU: a second always-on recognizer for a signal with no published mid-pause accuracy.
- Not Kyutai, TEN Turn Detection, Vogent or ultraVAD: too heavy for a shared 8 GB GPU or not CPU-ready.
- Not LiveKit v1.1-mini: licence.
- Not turn-1-mini yet: promising, re-check once it has more than one maintainer and a track record.
- Not a VAD switch: already on Silero v6.3.

### Gaps
- No data exists on Smart Turn's behaviour on reflective, slow speech with multi-second pauses, so every threshold above is an extrapolation from task-oriented conversation.
- The saving estimates combine eot-bench figures with talk-back's current constants; they are reasoned estimates, not measurements.
- Smart Turn inference time on the target laptop CPU, while STT and TTS are also running, is unmeasured.
- I did not verify a TypeScript Whisper feature extractor that reproduces `WhisperFeatureExtractor(chunk_length=8, do_normalize=True)` exactly; a mismatch in features would silently degrade accuracy, so output should be checked against the Python reference on a few clips.
- How fast Parakeet returns in talk-back, and whether starting it speculatively at each pause is affordable on the shared GPU, is covered by the pipeline-latency research, not here.
- The meaning of eot-bench's "Detect" column was inferred, not confirmed from its documentation.
