# Parakeet VRAM growth: fix by config, or replace the server? (2026-12-08)

Scope: `ghcr.io/achetronic/parakeet:0.12.0-cuda` on an RTX 4070 Laptop (8 GB) grew to 6,544 MiB. Goal: a Parakeet server whose VRAM stays flat or returns to a baseline. Builds on `../Local voice latency and expression/streaming_stt.md`, which left the cause unconfirmed.

Lines marked **[local]** were measured on this machine on 2026-12-08 with `nvidia-smi --query-compute-apps=process_name,used_memory`, using looped JFK speech clips of 5–90 s. Lines marked **[source]** were read in a shallow clone of the repo at the linked tag. Star counts and dates are from the GitHub API on 2026-12-08.

## Answer

**A config change is enough.** No replacement server is needed.

- The growth is confirmed and it is ONNX Runtime's CUDA arena: it grows to fit the longest encoder pass and never shrinks. It is not a leak; an unload frees all of it.
- The server already sets the two arena options you would ask for (`kSameAsRequested`, `HEURISTIC`). It has no knob for `gpu_mem_limit` or arena shrinkage.
- Two existing flags fix it: idle unload returns VRAM to about 146 MiB, and long-audio chunking caps the peak while loaded.
- int8 on CUDA does **not** help: same growth, about 5x slower.

Recommended run line (replaces the one in `README.md` and `helper/services.ts`):

```bash
docker run -d --name parakeet --restart unless-stopped --gpus all \
  -p 127.0.0.1:5092:5092 \
  -e PARAKEET_WORKERS=1 \
  -e PARAKEET_MODEL_UNLOAD_AFTER_IDLE_DURATION=2m \
  -e PARAKEET_LONG_AUDIO=true \
  -e PARAKEET_CHUNK_SECONDS=30 \
  -e PARAKEET_CHUNK_OVERLAP_SECONDS=5 \
  ghcr.io/achetronic/parakeet:0.12.0-cuda
```

Result **[local]**: about 146 MiB when idle, 2.6 GB just after a load, at most about 3.7 GB while in use (against 6.5 GB today). Cost: the first request after an idle unload takes about 1.5 s longer.

Without recreating the container, `curl -X POST http://127.0.0.1:5092/v1/models/unload` frees the VRAM at once; the next request reloads the model.

## 1. What the current server does

### Cause, measured **[local]**

After `POST /v1/models/unload` and a reload, on the running container (fp32, 1 worker, default flags):

| Request sequence | Process VRAM after |
|---|---|
| unloaded | 146 MiB |
| first 5 s clip (includes load, 1,589 ms) | 2,728 MiB |
| 5 s x2, 11 s | 2,776 → 2,884 MiB |
| 20 s x2 | 3,076 → 3,266 MiB |
| 60 s x3 | 3,830 → 4,400 → 4,400 MiB |
| 7–58 s, eight different lengths | 4,400 MiB (no change) |
| 90 s, then 90 s again | 5,246 → 6,100 MiB |
| 5–58 s after that | 6,100 MiB (no change) |

- Growth follows the longest request seen. Shorter requests reuse what is held.
- The same length sent twice can grow twice (60 s and 90 s both did), so the plateau is above one request's need.
- Nothing is returned until the sessions are destroyed. Unload dropped 6,544 MiB to 146 MiB, so the memory is arena, not leaked.
- Warm latency was unchanged by the growth: 5 s clip about 80–100 ms, 20 s about 210 ms, 60 s about 615 ms, 90 s about 955 ms.

### What the source sets **[source]**

`buildSessionOptionsForDevice` in [`internal/asr/transcriber.go` (v0.12.0)](https://github.com/achetronic/parakeet/blob/v0.12.0/internal/asr/transcriber.go) passes exactly three CUDA provider options:

```go
"device_id": strconv.Itoa(deviceID),
"cudnn_conv_algo_search": "HEURISTIC",
"arena_extend_strategy": "kSameAsRequested",
```

| Option asked about | Status in v0.12.0 |
|---|---|
| `arena_extend_strategy=kSameAsRequested` | Already hard-coded |
| `cudnn_conv_algo_search` | Already hard-coded to `HEURISTIC` |
| `gpu_mem_limit` | Not set, no flag or env var |
| `enable_cuda_graph` | Not set, no flag or env var |
| `memory.enable_memory_arena_shrinkage` (run option) | Not used; `Run` is called without run options |
| Env vars for ORT options | None. Every CLI flag maps to `PARAKEET_<FLAG>` ([`main.go`](https://github.com/achetronic/parakeet/blob/v0.12.0/main.go)), and no flag covers ORT |

- ONNX Runtime itself reads no environment variables for these; they are provider or run options only — [CUDA EP docs](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html), [run option keys](https://github.com/microsoft/onnxruntime/blob/main/include/onnxruntime/core/session/onnxruntime_run_options_config_keys.h).
- The shrinkage key is `memory.enable_memory_arena_shrinkage`, value `gpu:0`, off by default — same header.
- The Go binding the server uses (`yalue/onnxruntime_go` v1.30.1) has `RunOptions.AddRunConfigEntry`, so upstream could add per-request shrinkage in a few lines — [binding source](https://github.com/yalue/onnxruntime_go/blob/master/onnxruntime_go.go).

### Issues and PRs

- No issue reports VRAM growth or a memory leak (all 55 issues and PRs listed) — [issues](https://github.com/achetronic/parakeet/issues?q=is%3Aissue).
- [#35 "add onnx configuration options"](https://github.com/achetronic/parakeet/issues/35) is open (2026-11-06). It asks for thread options only; the maintainer replied he will "prepare a release with more configurable params". This is the place to ask for `gpu_mem_limit` and arena shrinkage.
- [#53](https://github.com/achetronic/parakeet/issues/53) / [#54](https://github.com/achetronic/parakeet/pull/54) added idle unload and `POST /v1/models/unload` and `/load` in v0.12.0 — [release notes](https://github.com/achetronic/parakeet/releases/tag/v0.12.0).
- README on memory: "Files of an hour or more can exceed the card"; each worker is "~670 MB (int8) or ~2.5 GB (fp32)" — [README, GPU inference](https://github.com/achetronic/parakeet#gpu-inference-cuda). It does not mention growth.

### Fix A: idle unload **[local]**

`PARAKEET_MODEL_UNLOAD_AFTER_IDLE_DURATION=20s` on a temporary second container from the same image:

- After 45 s idle the process was at 144 MiB. Log: `model unloaded reason="idle timeout" duration=336ms`.
- The next 5 s clip took 1,640 ms (about 100 ms warm), so a reload costs about 1.5 s. `POST /v1/models/load` took 1,494 ms.
- `/health` still returns `{"status":"ok"}` while unloaded, so the helper's health check is unaffected.
- Optional later: the helper can call `POST /v1/models/load` when recording starts, which hides the 1.5 s.

### Fix B: cap the encoder window **[local]**

- With `-long-audio` off (the default), any audio up to 400 s goes through the encoder in one pass, so the arena can grow far past 60 s sizes — [README, Long Audio](https://github.com/achetronic/parakeet#long-audio).
- With `PARAKEET_LONG_AUDIO=true`, audio longer than `PARAKEET_CHUNK_SECONDS` (default 60) is split into overlapping windows and stitched; shorter files still run in one pass.
- Measured with `CHUNK_SECONDS=30`, `CHUNK_OVERLAP_SECONDS=5`: VRAM rose to 3,744 MiB by the 45 s clip and stayed there through 60 s x3, 90 s x3 and others (8 further requests).
- Cost: 60 s took about 690 ms (615 ms unchunked), 90 s about 1,000 ms (955 ms). The 90 s transcript read correctly with punctuation.
- With the default 60 s window the cap would sit near the 4,400 MiB seen above. Not measured: windows under 30 s.

### int8 on CUDA: rejected **[local]**

The CUDA image ships fp32 only. To try int8, pull the model image and mount it:

```bash
docker pull ghcr.io/achetronic/parakeet-models-asr-int8:latest   # ~670 MB
c=$(docker create ghcr.io/achetronic/parakeet-models-asr-int8:latest x)
docker cp $c:/models/. ./int8/ && docker rm $c
docker run ... -e PARAKEET_MODEL_PRECISION=int8 -v $PWD/int8:/models/asr/int8:ro \
  ghcr.io/achetronic/parakeet:0.12.0-cuda
```

| | fp32 on CUDA | int8 on CUDA |
|---|---|---|
| VRAM after load | 2,592 MiB | 242 MiB |
| After 60 s x2 | 4,400 MiB | 1,938 MiB |
| After 90 s x2 | 6,100 MiB | 3,634 MiB |
| 5 s clip | ~90 ms | 410–510 ms |
| 20 s clip | ~210 ms | ~1,225 ms |
| 60 s clip | ~615 ms | ~3,050 ms |

- int8 lowers the starting point by about 2.3 GB but grows by the same amount per step, so it does not cap memory.
- It is about 5x slower and used about 3 GiB of host RAM, which suggests the quantized layers run on the CPU. That cause is an inference; the timings are measured.
- Model layout the server expects: `models/asr/int8/{config.json,vocab.txt,encoder-local.int8.onnx,decoder_joint-model.int8.onnx}` — [README, Model Files](https://github.com/achetronic/parakeet#model-files).

## 2. Alternatives, ranked

None was run here; VRAM behaviour below is from each project's code or its own reported numbers. Use these only if the config fix proves insufficient.

| Rank | Server | Stars / last push | Docker image | API fit | VRAM behaviour |
|---|---|---|---|---|---|
| 0 | **achetronic/parakeet + config above** | 402 / 2026-11-17 | Published, already in use | Exact (current server) | Measured: 146 MiB idle, ≤3.7 GB active |
| 1 | [groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai) | 222 / 2026-10-05 | Build locally (`docker compose up parakeet-gpu -d`) | `/v1/audio/transcriptions` on port 5092; `/health` returns `"healthy"`, `/healthz` returns `{"status":"ok"}` | Bounded by design: TensorRT encoder, chunks ≤15 s; reports 1.93 GiB peak |
| 2 | [NVIDIA/NeMo-Speech.cpp](https://github.com/NVIDIA/NeMo-Speech.cpp) | 289 / 2026-12-08, v0.3.1 | Build locally from `docker/Dockerfile`; no published image | `/v1/audio/transcriptions`, `/health`; port 8080 | Not bounded in v0.3.x; open PR caps it at ~1.6 GiB |
| 3 | [speaches-ai/speaches](https://github.com/speaches-ai/speaches) | 3,804 / 2026-12-07 | `ghcr.io/speaches-ai/speaches:latest-cuda-12.6.3` | OpenAI-compatible; model must be named per request | ORT arena as today, plus idle unload (default 300 s) and passthrough ORT provider options |
| 4 | [mudler/parakeet.cpp](https://github.com/mudler/parakeet.cpp) server | 911 / 2026-11-25 | `ghcr.io/mudler/parakeet.cpp-server:latest-cuda` | `/v1/audio/transcriptions`, WAV only | Unknown; README calls the server "an example" |
| 5 | [Shadowfita/parakeet-tdt-0.6b-v2-fastapi](https://github.com/Shadowfita/parakeet-tdt-0.6b-v2-fastapi) | 187 / 2026-08-27 | Build locally | `/v1/audio/transcriptions`, `/healthz`; port 8000 | PyTorch cache grows; `empty_cache()` only at start and shutdown |
| 6 | [jianchang512/parakeet-api](https://github.com/jianchang512/parakeet-api) | 34 / 2026-11-06 | None | `/v1/audio/transcriptions` | Flat, because it loads and deletes the model on every request |

Details and evidence:

- **groxaxo** **[source]**. Uses `onnx-asr` 0.12.0 with parakeet-tdt-0.6b-v3 (punctuation and capitals) — [README](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai#readme).
  - Default GPU backend is a TensorRT FP16 encoder with a fixed chunk limit: "Chunk overrides above 15 seconds are rejected in TensorRT mode to prevent unbounded engine rebuilding".
  - Its own trial on an RTX 3060: CUDA FP32 3.06 GiB peak, TensorRT 1.93 GiB peak, identical transcripts on 50 clips — [docs/tensorrt-trial.md](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai/blob/main/docs/tensorrt-trial.md).
  - Exposes the options achetronic lacks: `PARAKEET_GPU_MEMORY_LIMIT_MB` (maps to `gpu_mem_limit`, "CUDA arena limit only"), `PARAKEET_GPU_ARENA_EXTEND_STRATEGY`, `PARAKEET_GPU_CUDNN_ALGO_SEARCH` — [`parakeet_service/model.py`](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai/blob/main/parakeet_service/model.py), [OPTIMIZATION.md](https://github.com/groxaxo/parakeet-tdt-0.6b-v3-fastapi-openai/blob/main/OPTIMIZATION.md).
  - Against it: no published image, no releases, no licence file, single squashed commit in the clone, first start builds an engine for "several minutes". The helper's health check needs `/healthz` or a changed predicate. Every 60 s segment is cut into 15 s chunks.
- **NeMo-Speech.cpp**. Official NVIDIA ggml runtime; serves `parakeet-tdt-0.6b-v3.q8_0` GGUF.
  - Stock v0.3.0 is worse than today on long audio: a single pass up to 400 s took "8.5–12+ GB VRAM" for the Q8 model — [PR #106](https://github.com/NVIDIA/NeMo-Speech.cpp/pull/106) (open, 2026-11-12).
  - That PR caps segments at 90 s (`NEMO_SPEECH_MAX_OFFLINE_SEC`) and reports a 1.60 GiB model delta on an RTX 3060. Until it merges, behaviour for 1–60 s segments on this GPU is unmeasured.
  - Docker: `docker build -f docker/Dockerfile --target runtime -t nemo-speech-runtime:x86_64 .` then `docker run --gpus all -p 8080:8080 -v "$PWD/models:/models:ro" nemo-speech-runtime:x86_64 serve --host 0.0.0.0 --asr-model /models/<model>.gguf` — [docs/build.md](https://github.com/NVIDIA/NeMo-Speech.cpp/blob/main/docs/build.md). Release tarballs exist (x86_64 CUDA, 671 MiB) — [v0.3.1](https://github.com/NVIDIA/NeMo-Speech.cpp/releases/tag/v0.3.1).
- **speaches** **[source]**. Parakeet runs through `onnx_asr.load_model(model_id, providers=...)`, i.e. the same ORT CUDA arena — [`executors/parakeet.py`](https://github.com/speaches-ai/speaches/blob/master/src/speaches/executors/parakeet.py).
  - `STT_MODEL_TTL` (default 300 s, `-1` never) unloads after idle; `UNSTABLE_ORT_OPTS__PROVIDER_OPTS` passes provider options such as `gpu_mem_limit` — [`config.py`](https://github.com/speaches-ai/speaches/blob/master/src/speaches/config.py).
  - Gives nothing the achetronic config does not, with a 5 GB+ image and a last tagged release of 2025-12-27 (v0.9.0-rc.3).
- **Shadowfita** **[source]**. NeMo/PyTorch, v2 model (English, punctuation). `torch.cuda.empty_cache()` appears only after model load and at shutdown in [`parakeet_service/model.py`](https://github.com/Shadowfita/parakeet-tdt-0.6b-v2-fastapi/blob/main/parakeet_service/model.py), so the PyTorch cache also grows to the largest request. Last commit 2026-01-09; GPL-3.0.
- **jianchang512** **[source]**. `app.py` calls `ASRModel.from_pretrained` inside the request handler, then `torch.cuda.empty_cache()` and `del asr_model` — [`app.py`](https://github.com/jianchang512/parakeet-api/blob/main/app.py). Flat, but pays a full NeMo model load per request. No Dockerfile.
- **Not servers, or no gain**: [istupakov/onnx-asr](https://github.com/istupakov/onnx-asr) (395 stars, library only), [altunenes/parakeet-rs](https://github.com/altunenes/parakeet-rs) (424, library), [basnijholt/agent-cli](https://github.com/basnijholt/agent-cli) (242; NeMo backend with idle TTL, but Wyoming-first and its docs advise `--ttl 0` because "NeMo model loading is expensive"), [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (16.5k; ORT underneath, no OpenAI-compatible HTTP server found in this pass).

## 3. The trade-off

- Both ORT's arena and PyTorch's caching allocator keep freed GPU memory so the next request does not pay for allocation. Flat-at-baseline and zero re-allocation cost cannot both hold.
- Measured here **[local]**: holding the arena costs up to about 4 GB extra and saves nothing visible between sizes; dropping everything (unload) costs about 1.5 s on the next request and 336 ms to unload.
- ORT arena shrinkage, reported: an ONNX Runtime CUDA memory-pool change benchmarked shrinking between runs at about 77 ms average against 66 ms with the default arena on one model — [onnxruntime commit e6023b0](https://app.semanticdiff.com/gh/microsoft/onnxruntime/commit/e6023b0c6067470b60789478680c501128cf2a8b) (figure from a search summary of the PR, not re-read in full).
- `torch.cuda.empty_cache()`, reported: no rigorous per-call benchmark found. Forum reports range from a "~20% slowdown" with four calls per forward pass to "3-5s per call" under a full GPU — [PyTorch forum 146385](https://discuss.pytorch.org/t/torch-cuda-empty-cache-memory-segmentation-and-runtime/146385), [PyTorch forum 187756](https://discuss.pytorch.org/t/pytorch-taking-too-much-time-to-clear-cuda-cache/187756). Treat as anecdotes.
- Capping the input (chunking) is the only approach that bounds memory with no reload: measured cost here was about 50–75 ms on 60–90 s segments.

## Gaps

- The 3.7 GB cap was held over 8 requests, not hours. Because a repeated length can grow the arena once more, check `nvidia-smi` again after a day of real use.
- Transcript quality at 30 s windows with 5 s overlap was checked on one looped clip only; the server's default overlap is 15 s. If seams drop or repeat words, use `PARAKEET_CHUNK_OVERLAP_SECONDS=15` or the default 60 s window (cap near 4.4 GB).
- No alternative server was run on this machine. groxaxo's 1.93 GiB and NeMo-Speech.cpp's 1.60 GiB are their authors' numbers on an RTX 3060.
- Whether `gpu_mem_limit` would make ORT fail or fall back on a 60 s segment was not tested; no server here was run with it.
- The main `parakeet` container was unloaded and reloaded during testing (not stopped or recreated); it now sits at 2,604 MiB. The temporary `parakeet-vramtest` container was removed. The int8 model image (`ghcr.io/achetronic/parakeet-models-asr-int8:latest`, ~670 MB) remains in the local Docker cache.
