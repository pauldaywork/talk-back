# Qwen3-TTS 1.7B servers for talk-back (state on 2026-12-08)

Scope: an existing Docker server for Qwen3-TTS 1.7B that talk-back's helper can call as it calls Kokoro today: `POST /v1/audio/speech` with `{ model, voice, speed, input, response_format: "pcm", stream: true }`, body piped into `pw-play --raw --rate 24000 --channels 1 --format s16`. Budget about 4–5 GB VRAM on an RTX 4070 Laptop (8 GB) next to Parakeet. English, local only, and a style field such as `instructions`.

How this was gathered: GitHub REST API (stars, last push, releases, issues) on 2026-12-08; shallow clones of the candidate repos read at the commits linked below; GHCR registry metadata (tags, layer sizes, build dates) read without pulling; Hugging Face file-tree API for GGUF sizes. **Nothing was run on this machine**: the GPU was full (7647 of 8188 MiB in use, Parakeet holding 6544 MiB), so every VRAM and latency figure below is someone else's measurement, and figures marked "estimate" are my own arithmetic.

## Short answer

1. **`ServeurpersoCom/qwentts.cpp`** (`tts-server`, prebuilt `ghcr.io/serveurpersocom/qwentts.cpp:cuda13`) with the **1.7B CustomVoice Q8_0 GGUF**. It is the only server found that meets every point at once: prebuilt CUDA image, raw s16le 24 kHz mono PCM streamed frame by frame, reads OpenAI's `instructions` field and passes it to the model, and quantised weights that fit the budget. The helper changes are the voice name and one added field.
2. **`groxaxo/Qwen3-TTS-Openai-Fastapi`** is the fallback. The wire format is right, but the style field is `instruct` (an `instructions` field is silently dropped), `speed` is ignored when streaming, it runs bf16 only at about 4.4–4.5 GB, and there is no published image: the local build wants about 60 GB of disk and this machine has 77 GB free.
3. `nyosegawa/speech.cpp` has the best measured numbers on an 8 GB card (2.41 GB VRAM, 0.041 s to first audio on an RTX 2080) but ships no Docker image, runs on Vulkan and not CUDA, and rejects the `stream` and `speed` fields the helper sends.

## 1. The model family

| Checkpoint | What it does | Takes a style instruction | Source |
|---|---|---|---|
| 1.7B-CustomVoice | 9 preset speakers, plus an optional instruction on how to speak | yes | [official README table](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L73-L79) |
| 1.7B-VoiceDesign | Invents a voice from a description; no preset speaker | yes, but the instruction describes the voice itself | same table |
| 1.7B-Base | Voice cloning from a reference clip | no (table column empty) | same table |
| 0.6B-CustomVoice | 9 preset speakers | no | same table |
| 0.6B-Base | Voice cloning | no | same table |

- **The variant talk-back wants is 1.7B-CustomVoice.** It keeps one fixed voice and accepts a per-request instruction such as "Very happy." — [official README, custom voice section](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L150-L181)
- VoiceDesign would create a new voice from each request's description, so the timbre is not held by a speaker name. The official README suggests designing a clip once and then cloning it with Base to reuse it — [official README](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L290)
- The 0.6B model drops instructions in code: `if self.model.tts_model_size in "0b6": # for 0b6 model, instruct is not supported` then `instruct = None` — [qwen3_tts_model.py L799](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/qwen_tts/inference/qwen3_tts_model.py#L799)
- Preset speakers: Vivian, Serena, Uncle_Fu, Dylan, Eric (Chinese), **Ryan** ("Dynamic male voice with strong rhythmic drive", English), **Aiden** ("Sunny American male voice with a clear midrange", English), Ono_Anna (Japanese), Sohee (Korean, "Warm Korean female voice with rich emotion"). Serena is "Warm, gentle young female voice" with Chinese as native language. "each speaker can speak any language supported by the model", but the native language is recommended — [official README speaker table](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L187-L199)
- So the only native-English presets are two male voices. A warm female voice means using Serena or Sohee outside their native language; how that sounds in English was not found measured anywhere.
- Licence: Apache-2.0 for the repo (GitHub API `license.spdx_id`) — [QwenLM/Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS); the GGUF conversion repo is tagged apache-2.0 too — [Serveurperso/Qwen3-TTS-GGUF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF)
- Official latency claim: "end-to-end synthesis latency as low as 97ms", hardware not stated — [official README](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L54)
- **The official package has no streaming output.** faster-qwen3-tts notes: "The official `Qwen3-TTS` repo does **not** currently support streaming" — [faster-qwen3-tts README](https://github.com/andimarafioti/faster-qwen3-tts/blob/b35fdc7d71eb3e4d19e63f4b4a330a1aef31d682/README.md#L301). Streaming comes from community runtimes.
- Official serving: a Gradio demo (`qwen-tts-demo`) and a pointer to vLLM-Omni; no HTTP API server and no Dockerfile — [official README, demo](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L377-L393), [vLLM usage](https://github.com/QwenLM/Qwen3-TTS/blob/022e286b98fbec7e1e916cb940cdf532cd9f488e/README.md#L432-L441). Last push 2026-03-17, no releases — [GitHub](https://github.com/QwenLM/Qwen3-TTS)
- Output is 24 kHz mono in every runtime read here — [qwentts.cpp README](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/README.md#L3-L6)

### VRAM for 1.7B, measured by others

| Runtime and precision | VRAM | Card | Source |
|---|---|---|---|
| PyTorch bf16 + CUDA graphs (1.7B-Base) | "~4.4 GB" | RTX 4080 SUPER, 4090, 5090 | [malaiwah README L223](https://github.com/malaiwah/qwen3-tts-server/blob/2cec3c5f9b5a2927633388e09404d7d000487f53/README.md#L223) |
| PyTorch bf16 | "~4.5GB" | not stated | [bigsk1 README L80](https://github.com/bigsk1/Qwen3-TTS-Openai-Fastapi/blob/f277102fcbf64e424d00ada387ca3549d401405c/README.md#L80) |
| ggml Q8_0 (speech.cpp, one 2.29 GB file) | 2.41 GB | RTX 2080, Vulkan | [speech.cpp qwen3-tts.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/models/qwen3-tts.md) |
| ggml Q6_K / Q5_K / Q4_K (speech.cpp) | 1.94 / 1.69 / 1.45 GB | RTX 2080, Vulkan | same |
| ggml Q4_K_M (qwentts.cpp) | weights 1.18 GB + codec 0.26 GB + "one slot costs about 0.9 GB" of KV cache | RTX PRO 6000 | [qwentts.cpp issue 27](https://github.com/ServeurpersoCom/qwentts.cpp/issues/27), [HF file sizes](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/tree/main) |
| vLLM-Omni, **0.6B** only | about 8.5 GiB | RTX 4070 Ti SUPER 16 GB | [vLLM-Omni recipe](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Qwen/Qwen3-TTS-RTX4070TiSUPER.md) |

- Looser README guidance, not measurements: "approximately 8 GB of VRAM recommended for the default 1.7B model" — [agrestisdavid README L34](https://github.com/agrestisdavid/faster-qwen3-tts-wyoming/blob/6b8ad2d18da73d52cea7dbad75438d40120ea902/README.md#L34); "1.7B CustomVoice ~8GB" — [cornball-ai README](https://github.com/cornball-ai/qwen3-tts-api/blob/36838758eac7f75e2e6b63fdcc585982640ae725/README.md#L252-L259)
- **Estimate for qwentts.cpp on this machine** (my arithmetic, not measured): Q8_0 talker 2.04 GB + Q8_0 codec 0.29 GB + 0.9 GB KV cache + about 0.26 GB of first-request and prompt growth ("The first request costs about 175 MiB", "86 MiB between a 12-token and a 694-token prompt") + a CUDA context ≈ **3.6–3.9 GB**; with Q4_K_M ≈ **2.7–3.0 GB** — sizes from [HF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/tree/main), growth figures from [PR 16 comment](https://github.com/ServeurpersoCom/qwentts.cpp/pull/16)
- Quantisation effect on quality, the only numbers found: speech.cpp's character error rate on 20 Japanese sentences for 1.7B was 5.5–6.3% (Q8_0), 4.2–4.3% (Q6_K), 4.5–9.3% (Q5_K), 6.1–6.5% (Q4_K), and "The CER of one type moves by a few points from seed to seed" — [speech.cpp qwen3-tts.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/models/qwen3-tts.md). No English figures found.
- The GGUF author labels Q8_0 "recommended default" and Q4_K_M "lowest VRAM" — [HF card](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/blob/main/README.md)

### Speed on consumer cards, measured by others

| Runtime | Card | First audio | Speed (× real time) | Source |
|---|---|---|---|---|
| faster-qwen3-tts (PyTorch, CUDA graphs), 1.7B | RTX 4060, Windows | 460 ms (chunk of 8 frames) | 1.83 | [faster-qwen3-tts README](https://github.com/andimarafioti/faster-qwen3-tts/blob/b35fdc7d71eb3e4d19e63f4b4a330a1aef31d682/README.md#L290-L299) |
| same, 1.7B | RTX 4090 | 174 ms | 4.22 | same |
| groxaxo server (wraps faster-qwen3-tts), 1.7B bf16 | RTX 3060 12 GB | 0.460 s median (samples 0.460, 1.491, 0.429) | 1.78 (RTF 0.563 wall/audio) | [groxaxo docs/cuda-graphs.md](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/docs/cuda-graphs.md) |
| speech.cpp (ggml, Vulkan), 1.7B Q8_0 | RTX 2080 | 0.041 s p50, 0.106 s p90 | 4.1 | [speech.cpp qwen3-tts.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/models/qwen3-tts.md) |
| qwentts.cpp (ggml, CUDA), 1.7B Q4_K_M | RTX PRO 6000 | not stated | 15.6–17 | [issue 27](https://github.com/ServeurpersoCom/qwentts.cpp/issues/27) |
| qwentts.cpp via Python wrapper, 1.7B CustomVoice BF16 | DGX Spark | 134 ms at chunk 4, 71.5 ms at chunk 2 | not stated | [PR 3](https://github.com/ServeurpersoCom/qwentts.cpp/pull/3) |
| malaiwah server (PyTorch), 1.7B-Base | RTX 4080 SUPER | 131 ms | about 3–3.4 | [malaiwah README](https://github.com/malaiwah/qwen3-tts-server/blob/2cec3c5f9b5a2927633388e09404d7d000487f53/README.md#L218) |

- No one has published qwentts.cpp numbers on an 8 GB NVIDIA laptop card. The nearest are the RTX 2080 (a different ggml port, on Vulkan) and the RTX 4060 (PyTorch).

## 2. Every serious server found

Searches run through the GitHub API: "qwen3-tts openai", "qwen3-tts fastapi", "qwen3-tts docker", "qwen3-tts server", "qwen3 tts streaming", "qwen3-tts api", "qwen3-tts gguf/onnx/rust/cpp/tensorrt", "faster qwen3 tts", and a name search for "qwen3 tts" (963 repositories). ComfyUI nodes, GUIs, Mac-only and fine-tuning repos were left out.

### Candidates that could serve this app

| Repo | Stars · last push · release | Docker | 1.7B variants | Streams real chunks as raw PCM | Style field | Quantisation | Source |
|---|---|---|---|---|---|---|---|
| **ServeurpersoCom/qwentts.cpp** | 220 · 2026-11-17 · no GitHub release, images tagged per commit | **Prebuilt** `ghcr.io/serveurpersocom/qwentts.cpp:cuda12` (2.59 GB compressed), `:cuda13` (1.85 GB), `:cpu`, `:vulkan`; built 2026-11-17 | CustomVoice, VoiceDesign, Base (and 0.6B) | Yes: s16le 24 kHz mono, chunked, one codec frame at a time | **`instructions`** | F32, BF16, Q8_0, Q4_K_M GGUF | [repo](https://github.com/ServeurpersoCom/qwentts.cpp), [DOCKER.md](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/docs/DOCKER.md) |
| groxaxo/Qwen3-TTS-Openai-Fastapi | 237 · 2026-11-19 · none | Dockerfile + compose, **build locally**; no published image (GHCR lookup denied; the publish PR was closed unmerged) | CustomVoice on the default backend; Base on the `official` backend; "this graph adapter does not implement VoiceDesign" | Yes on the default `cuda_graphs` backend: s16le 24 kHz, 8-frame (0.67 s) chunks | **`instruct`** (not `instructions`) | none; bf16 | [repo](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi), [PR 28](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/pull/28) |
| nyosegawa/speech.cpp | 662 · 2026-12-08 · v0.14.0 (2026-12-08) | **None**; installer script and release tarballs | CustomVoice only | Yes: s16le at `X-Sample-Rate` 24000, first chunk is one 0.08 s frame | `instructions` (1.7B only; refused on 0.6B) | Q8_0, Q6_K, Q5_K, Q4_K | [repo](https://github.com/nyosegawa/speech.cpp), [server.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/server.md) |
| 0xShug0/audio.cpp | 4,648 · 2026-12-08 · v0.9.7 (2026-11-30) | Prebuilt `ghcr.io/0xshug0/audio.cpp:full-cuda12` / `full-cuda13`, published daily | CustomVoice, VoiceDesign, Base | **No raw stream**: streaming is server-sent events carrying base64 PCM (`"stream_format": "sse"`) | `instructions` documented for VoiceDesign; CLI has `--instruct` for CustomVoice | BF16, Q8_0 GGUF | [repo](https://github.com/0xShug0/audio.cpp), [docker.md](https://github.com/0xShug0/audio.cpp/blob/e33f8a401553eafd18e2736e4ed3dfaf6978c20c/docs/docker.md), [server README](https://github.com/0xShug0/audio.cpp/blob/e33f8a401553eafd18e2736e4ed3dfaf6978c20c/examples/server/README.md) |
| CrispStrobe/CrispASR | 850 · 2026-12-08 · v0.8.57 (2026-12-07) | Docker Compose mentioned in README | CustomVoice, VoiceDesign, Base | `"stream": true` returns chunked `audio/pcm`, but Qwen3-TTS is treated as single-shot, so first audio is a whole sentence | `instructions` | GGUF | [repo](https://github.com/CrispStrobe/CrispASR), [server.md](https://github.com/CrispStrobe/CrispASR/blob/main/docs/server.md), [streaming.md](https://github.com/CrispStrobe/CrispASR/blob/main/docs/streaming.md) |
| malaiwah/qwen3-tts-server | 9 · 2026-07-05 · none | compose, image `ghcr.io/malaiwah/qwen3-tts-server:latest` | Base (with 9 preset voices) | Token-level PCM on a separate route `/v1/audio/speech/pcm-stream` | `instruct` | none; bf16 | [repo](https://github.com/malaiwah/qwen3-tts-server) |
| agrestisdavid/faster-qwen3-tts-wyoming | 9 · 2026-08-31 · v1.0.3 | Prebuilt `ghcr.io/agrestisdavid/faster-qwen3-tts-wyoming:1.0.3` | CustomVoice (1.7B and 0.6B compose files) | "Stream raw 24 kHz mono PCM16" with `"response_format":"pcm","stream":true` | `instruct` | none | [repo](https://github.com/agrestisdavid/faster-qwen3-tts-wyoming) |

### Checked and ruled out

| Repo | Stars · last push | Why not | Source |
|---|---|---|---|
| vllm-project/vllm-omni | 8,207 · 2026-12-08 · v0.34.0 | Supports `instructions` and raw PCM streaming (`stream=true`, `stream_format="audio"`, `response_format="pcm"`), but pre-allocates GPU memory per stage: the **0.6B** model alone took about 8.5 GiB on a 16 GB card, and "the 1.7B checkpoints were not measured here" | [recipe](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Qwen/Qwen3-TTS.md), [4070 Ti SUPER recipe](https://github.com/vllm-project/vllm-omni/blob/main/recipes/Qwen/Qwen3-TTS-RTX4070TiSUPER.md) |
| sgl-project/sglang-omni | 2,027 · 2026-12-08 | Supports `instructions` and s16le PCM with an `X-Sample-Rate` header, image `hongccc/sglang-omni:dev`. Every benchmark is on an H100 80 GB; memory is set by a static fraction; no consumer-GPU figure | [cookbook](https://github.com/sgl-project/sglang-omni/blob/main/docs/cookbook/qwen3_tts.md), [tuning](https://github.com/sgl-project/sglang-omni/blob/main/docs/cookbook/qwen3_tts/tuning.md), [TTS usage](https://github.com/sgl-project/sglang-omni/blob/main/docs/basic_usage/tts.md) |
| nari-labs/nari-qwen3-tts | 198 · 2026-08-19 | Accepts both `instruct` and `instructions`, prebuilt image, but "The container requires an NVIDIA H100" and rejects any `speed` other than 1.0 | [README L27](https://github.com/nari-labs/nari-qwen3-tts/blob/e8c5b2bf6d65a965037f161d713bfa3e8856feb3/README.md#L27), [schemas.py](https://github.com/nari-labs/nari-qwen3-tts/blob/e8c5b2bf6d65a965037f161d713bfa3e8856feb3/src/nari_qwen3_tts/api/schemas.py#L48-L75) |
| andimarafioti/faster-qwen3-tts | 1,453 · 2026-10-09 · v0.5.4 | A library, and the engine inside groxaxo's server. Its own `examples/openai_server.py` streams s16 PCM but only does voice cloning, has no instruction field, and has no server Dockerfile | [README](https://github.com/andimarafioti/faster-qwen3-tts/blob/b35fdc7d71eb3e4d19e63f4b4a330a1aef31d682/README.md#L254-L272) |
| mudler/LocalAI (`qwen-tts` backend) | 50,752 · 2026-12-08 · v5.2.0 | Forwards per-request `instructions`, bf16, but the backend defines only `TTS` (no streaming method found in `backend.py`) | [backend.py](https://github.com/mudler/LocalAI/blob/master/backend/python/qwen-tts/backend.py) |
| tsdocode/nano-qwen3tts-vllm | 139 · 2026-10-23 | Streams PCM, all three variants, but no Dockerfile and benchmarks only on H100 and L4 | [repo](https://github.com/tsdocode/nano-qwen3tts-vllm) |
| second-state/qwen3_audio_api | 91 · 2026-05-19 · v0.1.7 | Rust server with `instructions`; Dockerfiles only for its Python variant; no push since May | [repo](https://github.com/second-state/qwen3_audio_api) |
| fr820/tts-server | 53 · 2026-09-09 | `instructions` supported, streams PCM, but Qwen3 streaming is marked "emulated" and verified only on an A10 | [repo](https://github.com/fr820/tts-server) |
| bigsk1/Qwen3-TTS-Openai-Fastapi | 8 · 2026-09-16 | Older copy of groxaxo's server with VRAM auto-unload; `instruct` field | [repo](https://github.com/bigsk1/Qwen3-TTS-Openai-Fastapi) |
| linkary/qwen-tts-server, cornball-ai/qwen3-tts-api, ValyrianTech/Qwen3-TTS_server, neosun100/qwen3-tts | 9 · 9 · 36 · 16 | Thin wrappers over the official package (no real streaming); small and mostly stale | [linkary](https://github.com/linkary/qwen-tts-server), [cornball-ai](https://github.com/cornball-ai/qwen3-tts-api), [ValyrianTech](https://github.com/ValyrianTech/Qwen3-TTS_server), [neosun100](https://github.com/neosun100/qwen3-tts) |
| Imtoocompedidiv/qwen-tts-turbo | 9 · 2026-03-22 | WebSocket protocol, tuned for RTX 5090 and H100 | [repo](https://github.com/Imtoocompedidiv/qwen-tts-turbo) |
| predict-woo/qwen3-tts.cpp, HaujetZhao/Qwen3-TTS-GGUF, gabriele-mastrapasqua/qwen3-tts | 257 · 196 · 142 | C/C++ ports with a CLI; no OpenAI HTTP server found in their READMEs | [predict-woo](https://github.com/predict-woo/qwen3-tts.cpp), [HaujetZhao](https://github.com/HaujetZhao/Qwen3-TTS-GGUF), [gabriele-mastrapasqua](https://github.com/gabriele-mastrapasqua/qwen3-tts) |
| Ollama, llama.cpp server | — | No Qwen3-TTS speech endpoint found in the searches; llama.cpp appears only as the ggml base of the C++ ports | [search results basis: qwentts.cpp README](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/README.md#L42) |

## 3. The top two, read in code

### qwentts.cpp `tts-server` (recommended)

- Wire format, from the server header: "response_format \"pcm\" streams s16le 24 kHz mono chunked as it is generated (real time), \"wav\" returns a one-shot RIFF file. pcm is the default" — [src/tts-server.h L21-L23](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/tts-server.h#L21-L23); the response is sent with `set_chunked_content_provider("audio/pcm", …)` — [L374-L375](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/tts-server.h#L374-L375)
- Style: the parser reads OpenAI's field by name, `yyjson_obj_get(root, "instructions")` — [src/tts-server.h L195-L196](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/tts-server.h#L195-L196); the server passes it to the engine, `if (!req.instructions.empty()) { p.instruct = req.instructions.c_str(); }` — [tools/tts-server.cpp L280-L282](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/tools/tts-server.cpp#L280-L282); the prompt builder supports "custom_voice  text + speaker, optional instruct" — [src/prompt-builder.h L12-L14](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/prompt-builder.h#L12-L14)
- Voice: `voice` is lower-cased and used as the preset speaker name when the model has speakers — [tools/tts-server.cpp L274-L275](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/tools/tts-server.cpp#L274-L275). Speakers: "serena, vivian, uncle_fu, ryan, aiden, ono_anna, sohee, eric (sichuan dialect), dylan (beijing dialect)" — [README](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/README.md#L119-L120). An unknown name is rejected instead of falling back.
- Fields the helper sends that the server does not use: `speed` is "parsed then ignored (no time stretch in the ABI)" — [src/tts-server.h L52](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/tts-server.h#L52); `model` and `stream` are never read by the parser, which only looks up the keys it knows, so they are ignored without error — [parser, L176-L262](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/src/tts-server.h#L176-L262)
- Extra per-request fields: `language`, `seed`, `temperature`, `top_k`, `top_p`, `repetition_penalty`, `max_new_tokens` — [README](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/README.md#L131-L156). A fixed `seed` makes a request reproducible, which may help keep the voice steady from sentence to sentence.
- Streaming granularity: "the first audio callback fires one frame after the first Talker step and the output matches the offline full decode exactly" — [README](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/README.md#L16-L18)
- Images: tags `cuda12`, `cuda13`, `cpu`, `vulkan` and a `cuda13-<commit>` tag per commit, read from the GHCR tag list; `cuda13` is 1.85 GB compressed and was built 2026-11-17 — [package page](https://github.com/ServeurpersoCom/qwentts.cpp/pkgs/container/qwentts.cpp). `:cuda13` "covers Turing and newer only" — [DOCKER.md](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/docs/DOCKER.md). This machine's driver is 595.99.02 (from `nvidia-smi`), the same series malaiwah ran with "CUDA compat 13.2" — [malaiwah README](https://github.com/malaiwah/qwen3-tts-server/blob/2cec3c5f9b5a2927633388e09404d7d000487f53/README.md#L207-L210)
- Popularity signal beyond stars: the GGUF repo shows 1,898,363 downloads last month (HF API, 2026-12-08) — [Serveurperso/Qwen3-TTS-GGUF](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF). faster-qwen3-tts uses qwentts.cpp as its GGML backend — [ggml-backend.md](https://github.com/andimarafioti/faster-qwen3-tts/blob/b35fdc7d71eb3e4d19e63f4b4a330a1aef31d682/docs/ggml-backend.md)
- Open bugs worth knowing:
  - "early EOS": some chunks are cut short on every quantisation; opened 2026-12-05, no reply yet — [issue 51](https://github.com/ServeurpersoCom/qwentts.cpp/issues/51)
  - VRAM grows once and stays: "`ggml_backend_sched` grows its compute buffer to fit the largest graph it has ever built and never shrinks it back" — [DOCKER.md](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/docs/DOCKER.md). The author measured the growth as small (86 MiB by prompt length, about 175 MiB on the first request) — [PR 16](https://github.com/ServeurpersoCom/qwentts.cpp/pull/16)
  - CUDA crash on Jetson Orin Nano and a Vulkan crash on a GTX 1060; neither is this hardware — [issue 40](https://github.com/ServeurpersoCom/qwentts.cpp/issues/40), [issue 47](https://github.com/ServeurpersoCom/qwentts.cpp/issues/47)
  - No auth and no default-voice flag yet (open PRs) — [PR 48](https://github.com/ServeurpersoCom/qwentts.cpp/pull/48), [PR 50](https://github.com/ServeurpersoCom/qwentts.cpp/pull/50)
  - Fixed: a failed PCM request used to return HTTP 200 with an empty stream — [issue 28](https://github.com/ServeurpersoCom/qwentts.cpp/issues/28)
- One user's view of instruction control, about cloned voices and not the presets: "instruct is extremely fickle outside of existing custom voices" — [issue 10](https://github.com/ServeurpersoCom/qwentts.cpp/issues/10)

### groxaxo/Qwen3-TTS-Openai-Fastapi (fallback)

- **`instructions` is not forwarded.** The request schema has only `instruct: Optional[str]` — [schemas.py L78-L81](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/api/structures/schemas.py#L78-L81). The model declares no `extra` setting, so by Pydantic's default an `instructions` key is ignored without error.
- `instruct` does reach the model: the streaming route passes `instruct=request.instruct` — [openai_compatible.py L747](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/api/routers/openai_compatible.py#L747); the backend posts it to the worker — [cuda_graphs.py L51-L58](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/api/backends/cuda_graphs.py#L51-L58); the worker calls `generate_custom_voice_streaming(... instruct=p.instruct ...)` — [qwen_graph_worker.py L65-L80](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/scripts/qwen_graph_worker.py#L65-L80)
- `speed` is not applied when streaming: the streaming call has no speed argument, while the non-streaming path time-stretches with librosa — [openai_compatible.py L743-L749](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/api/routers/openai_compatible.py#L743-L749), [cuda_graphs.py L38-L49](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/api/backends/cuda_graphs.py#L38-L49)
- Precision is fixed: `dtype=torch.bfloat16, attn_implementation="sdpa", max_seq_len=4096` — [qwen_graph_worker.py L40-L43](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/scripts/qwen_graph_worker.py#L40-L43). No quantised option on the CUDA path. The repo states no VRAM figure; "Tested with an RTX 3060 12 GB".
- Streaming is real on the default backend, in 8-frame chunks, and "Public PCM is mono signed 16-bit little-endian at 24 kHz" — [README](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/README.md)
- Docker: build only. "allow 60 GB or more for Docker build caches and image layers"; two Conda environments inside the image; first start downloads weights and captures graphs, with a 900-second health grace — [docs/cuda-graphs.md](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/blob/e17c1c9c913a96c257b25d710226abd2c6f0e797/docs/cuda-graphs.md). This machine has 77 GB free on `/home` (`df`, 2026-12-08).
- It is a fork of `QwenLM/Qwen3-TTS` with **issues disabled**, so there is no public bug list; one open PR fixes "initial noise in streaming playback" — [PR 27](https://github.com/groxaxo/Qwen3-TTS-Openai-Fastapi/pull/27)

### speech.cpp (third)

- A request member it does not know "is refused rather than ignored"; the speech members are `input`, `model`, `voice`, `response_format`, `stream_format`, `speed`, `instructions` and the model options, so the helper's `stream: true` would get a 400 — [server.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/server.md)
- "The model has no control of its rate or length, so `speed`, `duration_scale` and `seconds` are refused" — [qwen3-tts.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/models/qwen3-tts.md)
- No Docker; Linux builds are Vulkan or CPU, and CUDA "builds, but is not checked or released" — [install.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/install.md)
- Useful finding about the model: "The 0.6B model often begins its speech with silence, so the voice is heard later… The 1.7B model begins with 0.10 s" — [qwen3-tts.md](https://github.com/nyosegawa/speech.cpp/blob/2e6c46c129378b1f65edfd461548a0168885ff5a/docs/models/qwen3-tts.md)

## 4. Recommended setup

Not yet run here. Start it only after Parakeet's VRAM is cut, since the GPU had 541 MiB free when this was written.

Fetch the two model files (2.33 GB in total):

```bash
mkdir -p ~/models/qwen3-tts
hf download Serveurperso/Qwen3-TTS-GGUF \
  qwen-talker-1.7b-customvoice-Q8_0.gguf qwen-tokenizer-12hz-Q8_0.gguf \
  --local-dir ~/models/qwen3-tts
```

Run the server, bound to localhost on port 8881 (8880 is Kokoro's), pinned to the commit that was read:

```bash
docker run -d --name qwen3-tts --restart unless-stopped --gpus all \
  -p 127.0.0.1:8881:8080 \
  -v ~/models/qwen3-tts:/models:ro \
  -e MODEL_PATH=/models/qwen-talker-1.7b-customvoice-Q8_0.gguf \
  -e CODEC_PATH=/models/qwen-tokenizer-12hz-Q8_0.gguf \
  -e TTS_LANG=English \
  -e MODEL_ALIAS=qwen3-tts \
  ghcr.io/serveurpersocom/qwentts.cpp:cuda13-2edb35f87b709a070b2d5379f77e5c52a1daa585
```

- Environment variables and defaults are from [DOCKER.md](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/docs/DOCKER.md) and [entrypoint.sh](https://github.com/ServeurpersoCom/qwentts.cpp/blob/2edb35f87b709a070b2d5379f77e5c52a1daa585/docker/entrypoint.sh). The pinned tag exists in the registry (HTTP 200 on its manifest, 2026-12-08). Use `:cuda12-…` if `:cuda13` fails to start.
- If VRAM is tight, swap both files for `…-Q4_K_M.gguf` (1.18 GB + 0.26 GB) — [HF files](https://huggingface.co/Serveurperso/Qwen3-TTS-GGUF/tree/main)
- `WARMUP_VOICE` is documented for registered (cloned) voices; whether it accepts a preset speaker name was not checked, so it is left out. The helper can send one throwaway sentence at start-up instead.

Request body for the helper:

```json
{
  "model": "qwen3-tts",
  "voice": "ryan",
  "input": "One sentence of the reply.",
  "response_format": "pcm",
  "stream": true,
  "speed": 1.0,
  "language": "English",
  "instructions": "Speak in a warm, gentle, unhurried tone."
}
```

What the helper must change:

- Base URL to `http://127.0.0.1:8881`.
- `voice` to a Qwen speaker: `ryan` or `aiden` for native English, `serena` or `sohee` to try a warm female voice.
- Add `instructions` (leave it out when there is no style to ask for).
- Nothing about audio: `pw-play --raw --rate 24000 --channels 1 --format s16` already matches.
- `speed` has no effect on this server. If the app relies on a speed other than 1.0, that is lost; asking for pace in `instructions` ("speak slowly") is the model's own way.

If groxaxo's server is used instead, the smallest adapter is one key: send `instruct` in place of `instructions`. Everything else on the wire matches, except that `speed` is also ignored when streaming.

## 5. What is still unknown

- Real VRAM and first-audio latency of qwentts.cpp on the RTX 4070 Laptop; the 3.6–3.9 GB figure is an estimate.
- Whether the 1.7B model runs comfortably faster than real time on this card through ggml CUDA; the published points are 4.1× on an RTX 2080 (another port) and 1.83× on an RTX 4060 (PyTorch).
- How well English instructions such as "warm, gentle" are followed by the preset voices, and how the voice behaves when the instruction changes between sentences. No measurement was found.
- How Serena or Sohee sound in English.
- How often the open "early EOS" issue shows up on single short English sentences.
- Whether `WARMUP_VOICE` works with preset speakers.
