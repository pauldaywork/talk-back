# Flat voice settings for Qwen3-TTS

Date: 2026-12-11. Question: which voice, style instruction and sampling
settings give talk-back's spoken replies the least pitch variation, without
making them harder to understand? Only `sohee` and `dylan` were compared in
the final stages, at the user's request.

## Answer

1. **The voice matters most.** `sohee` varies about 1 semitone less than
   `dylan` under every setting tested (confirmation: 2.4–3.1 against
   3.7–4.1 semitones).
2. **The instruction comes second.** Naming the behaviour, keeping pitch
   level and not rising at questions, beats describing a mood. The current
   instruction is no flatter than no instruction at all.
3. **The sampling settings give no reliable gain.** `temperature`, `top_k`,
   `top_p`, `repetition_penalty` and `subtalker_top_k` changed nothing
   beyond noise. `subtalker_temperature` 0.7 helped one combination and hurt
   another. `temperature` 0 makes the model fail to stop.
4. **Nothing cost clarity.** Every confirmed setting transcribed with a
   word error rate of 1.1% or less, and no clip failed.

Top three in confirmation, all on `sohee`. Their gaps from each other are
within noise; their gap from the current setting is not:

| # | Voice | Instruction | Sampling | Spread (st) | vs current, paired (st) |
| --- | --- | --- | --- | --- | --- |
| 1 | sohee | detailed warm (below) | `subtalker_temperature` 0.7 | 2.44 ± 0.17 | −0.66 ± 0.23 |
| 2 | sohee | level (below) | defaults | 2.60 ± 0.22 | −0.49 ± 0.26 |
| 3 | sohee | detailed warm (below) | defaults | 2.62 ± 0.19 | −0.47 ± 0.32 |
| ref | sohee | current | defaults | 3.10 ± 0.21 | — |
| ref | dylan | current | defaults | 4.13 ± 0.18 | +1.03 vs sohee current |

**Suggested setting:** `sohee` with the *detailed warm* instruction at
default sampling (rank 3). It is within noise of rank 1, keeps the warmth
the user asked for, and needs no sampling override: the
`subtalker_temperature` gain did not repeat on `dylan` or with the level
instruction, so it is likely chance. If warmth matters less, the *level*
instruction (rank 2) is shorter and as flat.

## The instructions

- **current:** "Speak in a warm, kind, and friendly tone with very calm
  energy, using minimal pitch variation and a flat, even delivery."
- **level:** "Very calm, soft and low-pitched. Keep the pitch level
  throughout, and do not rise at the end of questions."
- **detailed warm:** "A calm, warm and kind voice, like a friend listening
  late at night. The pitch stays low and level from start to end of every
  sentence, with almost no rise or fall. Questions end on the same low pitch
  as statements. Even, unhurried pace, soft volume, gentle but not
  emotional."

Every other instruction tried is listed in its screening table below.

## Samples

Each sample is three sentences, each its own request as talk-back sends
them, joined with 0.3 s of silence: "That sounds like a really long day."
(seed 7), "What part of it is still on your mind?" (seed 8), "Take your
time, there's no rush." (seed 9). These sentences are in neither test set.

Every request: `model` qwen3-tts, `language` English, `response_format`
pcm, plus the voice, instruction and any sampling field in the table. Every
sampling field not listed is at the server default: `temperature` 0.9,
`top_k` 50, `top_p` 1.0, `repetition_penalty` 1.05,
`subtalker_temperature` 0.9, `subtalker_top_k` 50, `subtalker_top_p` 1.0.
Model: `qwen-talker-1.7b-customvoice-Q8_0.gguf` on qwentts.cpp at commit
2edb35f. The JSON beside each WAV holds the three exact request bodies.

| Sample | voice | instructions | Sampling overrides | Spread per sentence (st) |
| --- | --- | --- | --- | --- |
| [#1](Flat%20voice%20settings/sohee-detailed-warm+subtalker_temperature-0.7.wav) ([json](Flat%20voice%20settings/sohee-detailed-warm+subtalker_temperature-0.7.json)) | sohee | detailed warm | `subtalker_temperature` 0.7 | 1.27, 2.12, 1.95 |
| [#2](Flat%20voice%20settings/sohee-level.wav) ([json](Flat%20voice%20settings/sohee-level.json)) | sohee | level | none | 1.14, 2.41, 1.26 |
| [#3](Flat%20voice%20settings/sohee-detailed-warm.wav) ([json](Flat%20voice%20settings/sohee-detailed-warm.json)) | sohee | detailed warm | none | 2.27, 2.60, 1.92 |
| [dylan best](Flat%20voice%20settings/dylan-level.wav) ([json](Flat%20voice%20settings/dylan-level.json)) | dylan | level | none | 2.19, 4.38, 3.55 |
| [sohee current](Flat%20voice%20settings/sohee-current.wav) ([json](Flat%20voice%20settings/sohee-current.json)) | sohee | current | none | 1.70, 1.19, 2.27 |
| [dylan current](Flat%20voice%20settings/dylan-current.wav) ([json](Flat%20voice%20settings/dylan-current.json)) | dylan | current | none | 4.70, 2.58, 2.36 |

A sample is one draw per sentence, so it shows what a setting sounds like,
not how flat it is on average: on this draw `sohee current` happens to come
out as flat as the winners. The ranking rests on the 18-clip confirmation
below.

## Method

The plan is in
[research_notes/Flat voice settings/plan.md](../research_notes/Flat%20voice%20settings/plan.md).
Early rounds showed that settings picked as best on a handful of clips
often fall back on new ones (see the seed rounds), so the work ran in two
stages:

1. **Screening.** Each setting on 4 sentences × 2 seeds = 8 clips. Seeds
   are 11 + i and 22 + i for sentence i, so every setting hears the same
   sentence with the same seed (a paired design).
2. **Confirmation.** The leaders, plus the current instruction and no
   instruction as references, on 6 new sentences × 3 seeds = 18 clips per
   setting and voice, 216 clips in all. Seeds 101 + i, 202 + i and 303 + i.

The server returns identical audio for a fixed seed (checked), so every
number here can be reproduced exactly.

### Measures and formulas

The pitch tracker
([evalkit.py](../research_notes/Flat%20voice%20settings/evalkit.py),
`pitch_track`) works on 24 kHz audio in 40 ms frames every 10 ms:

- A frame is **silent** and skipped if its RMS level is under 0.01 (about
  −40 dBFS).
- Its normalised autocorrelation is r(k) = Σ x[n]·x[n+k] / Σ x[n]², with the
  frame's mean removed first.
- Over lags for 60–400 Hz, a frame is **voiced** if max r(k) ≥ 0.6. Its
  pitch is f = 24000 / k, where k is the first local peak with
  r(k) > 0.85 · max r. Taking the first strong peak, not the highest,
  keeps a subharmonic from reading an octave low.
- Frames more than 10 semitones from the clip's median pitch are dropped as
  octave errors.

For a clip with voiced pitches f₁…fₙ, each frame's pitch in semitones from
the clip's median is

  sᵢ = 12 · log₂(fᵢ / median(f))

Then:

- **Pitch spread** (the main measure) = standard deviation of s₁…sₙ.
  1 semitone is one piano key; 12 is an octave.
- **5–95% range** = P95(s) − P5(s): the spread of the middle 90% of
  frames, less swayed by a few odd ones.
- **Question-end rise**, for sentences ending in "?" = median of sᵢ over
  the last 0.4 s of voiced speech. Positive means the sentence ends above
  its usual pitch.
- **Word error rate** = (substitutions + deletions + insertions) /
  reference word count. It is the word-level edit distance between the
  input text and Parakeet's transcript of the clip, both lowercased with
  punctuation removed. The audio is resampled to 16 kHz first, as
  talk-back sends it.
- **Speech rate** = input words / clip duration in seconds.
- **Failed clip** = over 30 s long (the model did not stop), or under
  0.2 s of voiced speech (whispered, silent or broken).

Across clips of one setting:

- **Mean ± standard error**: x̄ ± s / √n, where s is the sample standard
  deviation and n the number of clips that did not fail.
- **Paired difference vs current**: for each sentence and seed, the
  setting's spread minus the current instruction's spread on the same
  voice, then the mean ± standard error of those differences. Pairing
  removes how hard each sentence is, so it is more sensitive than
  comparing two means. A difference about two standard errors from zero
  is unlikely to be chance.

### Checks on the tools

[evalkit.py](../research_notes/Flat%20voice%20settings/evalkit.py) runs these
checks when it starts, and all passed:

- A steady 150 Hz tone reads 150 Hz with a spread under 0.2.
- A tone swinging ±4 semitones (sine, true spread 4/√2 = 2.83) reads
  within 0.3.
- A tone stepping up 3 semitones for its last 0.4 s reads a question-end
  rise within 0.5 of +3.
- Word error rate is right on known pairs.
- The server returns byte-identical audio for a repeated request.
- A test clip transcribes correctly.

## Results

### Confirmation (6 new sentences × 3 seeds = 18 clips each)

| Rank | Voice | Setting | Spread (st) | 5–95% range (st) | Question-end rise (st) | vs current (st, paired) | WER | Words/s | Failed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | sohee | detailed warm + subtalker_temperature 0.7 | 2.44 ± 0.17 | 8.02 ± 0.59 | -1.07 ± 0.64 | -0.66 ± 0.23 | 0.4% | 2.99 | 0/18 |
| 2 | sohee | level | 2.60 ± 0.22 | 8.72 ± 0.78 | -0.42 ± 0.87 | -0.49 ± 0.26 | 0.0% | 3.31 | 0/18 |
| 3 | sohee | detailed warm | 2.62 ± 0.19 | 8.47 ± 0.61 | 0.41 ± 1.23 | -0.47 ± 0.32 | 0.4% | 3.19 | 0/18 |
| 4 | sohee | level + subtalker_temperature 0.7 | 2.81 ± 0.22 | 9.12 ± 0.67 | -0.46 ± 0.98 | -0.29 ± 0.30 | 0.0% | 2.99 | 0/18 |
| 5 | sohee | no instruction | 3.05 ± 0.14 | 10.00 ± 0.50 | -1.17 ± 0.72 | -0.05 ± 0.19 | 0.3% | 3.04 | 0/18 |
| 6 | sohee | current | 3.10 ± 0.21 | 9.94 ± 0.59 | 0.38 ± 0.67 | — | 0.0% | 3.48 | 0/18 |
| 7 | dylan | level | 3.65 ± 0.28 | 11.49 ± 0.78 | 0.57 ± 0.47 | -0.47 ± 0.30 | 0.4% | 3.46 | 0/18 |
| 8 | dylan | level + subtalker_temperature 0.7 | 3.71 ± 0.24 | 12.01 ± 0.70 | 0.15 ± 1.42 | -0.42 ± 0.25 | 0.4% | 3.44 | 0/18 |
| 9 | dylan | detailed warm | 3.82 ± 0.23 | 12.31 ± 0.81 | -0.74 ± 0.84 | -0.31 ± 0.26 | 1.1% | 3.53 | 0/18 |
| 10 | dylan | no instruction | 3.96 ± 0.17 | 12.54 ± 0.56 | -3.75 ± 0.91 | -0.16 ± 0.26 | 0.0% | 3.62 | 0/18 |
| 11 | dylan | detailed warm + subtalker_temperature 0.7 | 4.01 ± 0.17 | 12.60 ± 0.60 | -2.32 ± 1.21 | -0.12 ± 0.20 | 0.0% | 3.40 | 0/18 |
| 12 | dylan | current | 4.13 ± 0.18 | 13.29 ± 0.56 | -2.82 ± 1.19 | — | 0.0% | 3.62 | 0/18 |

What this shows:

- **Voice:** every `sohee` setting beats every `dylan` setting.
- **Instruction:** the level and detailed-warm instructions are 0.3–0.5
  semitones flatter than the current one on both voices (paired), about
  1.5–2 standard errors each, and they agree with the screening.
- **`subtalker_temperature` 0.7:** its effect flips sign with the
  instruction and the voice. Against the same instruction without it:
  sohee detailed warm −0.18, sohee level +0.21, dylan level +0.06, dylan
  detailed warm +0.19. Treat it as noise.
- **Question-end rise:** small and noisy everywhere, with only 9 question
  clips per setting. Questions mostly end *at or below* the clip's usual
  pitch, so the swings heard come from within sentences, not from a rise
  at the end.
- **Clarity:** no setting was harder to transcribe. The worst single clip
  had a 20% error rate (dylan, detailed warm, sentence 1, seed 102).
- **Pace:** the flatter `sohee` settings speak a little slower, about 3.0
  against 3.5 words per second.

### Screening (8 clips each unless noted)

Every round used the same tracker and formula as confirmation; only the
guard for clips with no voice came later. Round 1 used one three-sentence
passage and 5 seeds. Spread is the mean over the clips.

**0. Fixed seed** (dylan, current instruction). Seeds 1–12 averaged 2.90
to 4.68 on three sentences. On four new sentences the steadiest seeds (4,
5, 6) scored 3.62–4.05 and the worst (7) 4.09: the ranking did not hold.
A fixed seed is not a lever.

**1. Wording on dylan** (one 3-sentence passage, seeds 1–5):

| Instruction | Spread |
| --- | --- |
| current | 3.22 |
| "Monotone. Low, steady pitch. Speak slowly and quietly." (1 of 5 ran on) | 3.29 |
| "Speak in a flat, monotone voice with a low, steady pitch and no intonation, as if reading quietly to yourself." | 3.45 |
| level | 3.26 |
| "Sleepy, relaxed, slow and quiet." | 3.75 |
| 用平稳、低沉、语调平淡的声音说话，音高变化很小，语气温和友好，非常平静。 | 3.67 |
| none | 3.74 |
| current, `temperature` 0.5 / 0.3 | 3.46 / 3.77 |
| current, `temperature` 0.3 + `subtalker_temperature` 0.3 | a clip ran on for 112 s; dropped |
| current, `language` English | byte-identical audio (already the default) |

**2. Voices** (current instruction):

| Voice | Spread (min–max) |
| --- | --- |
| serena | 2.99 (2.53–3.88) |
| sohee | 3.19 (1.74–4.95) |
| vivian | 3.44 (2.11–4.67) |
| eric | 3.58 (2.47–5.22) |
| ono_anna | 3.67 (2.59–4.88) |
| uncle_fu | 3.98 (2.36–5.19) |
| ryan | 4.00 (2.52–6.26) |
| aiden | 4.09 (3.10–4.83) |
| dylan | 4.41 (3.51–5.27) |

**3. Wording and sampling, alone:**

| Setting | sohee | dylan | serena |
| --- | --- | --- | --- |
| current | 3.19 | 4.41 | 2.99 |
| none | 2.64 | 3.76 | 2.89 |
| `temperature` 0.6 | 3.40 | 3.97 | 3.04 |
| `temperature` 0.3 | 3.01 | 4.53 | 3.16 |
| level | **2.50** | **3.38** | **2.60** |
| monotone | 2.60 | 3.40 | 2.88 |
| current + "Keep the pitch level, even at the end of questions." | 3.11 | 4.18 | |
| `top_k` 10 | 3.07 | 4.41 (identical audio) | |
| `top_p` 0.7 | 3.13 | 3.96 | |
| level + `top_k` 10 | 2.81 | 3.33 | |

**4. Sampling with the level instruction:**

| Setting | sohee | dylan |
| --- | --- | --- |
| level alone | 2.50 | 3.38 |
| `temperature` 0.7 / 0.5 / 0.3 | 2.65 / 2.61 / 2.62 | 3.84 / 3.30 / 3.67 |
| `temperature` 0 | 2.04, **6 of 8 ran on** | 3.72, **2 of 8 ran on** |
| `top_p` 0.8 | 2.31 | 3.83 |
| `repetition_penalty` 1.0 / 1.15 | 2.60 / 2.77 | 3.47 / 3.57 |
| `subtalker_temperature` 0.7 / 0.5 | **1.89** / 2.30 | 3.63 / 3.78 |
| `subtalker_top_k` 20 | 2.51 | 3.23 |

**5. Longer instructions** (full text in
[tune3.py](../research_notes/Flat%20voice%20settings/screening/tune3.py)):

| Instruction | Words | sohee | dylan |
| --- | --- | --- | --- |
| detailed warm | 50 | **2.09** | 3.54 |
| detailed plain ("…like quietly reading notes aloud") | 46 | 2.48 | 3.85 |
| detailed warm, in Chinese | — | 2.64 | 3.38 |
| long warm (scene, pitch within sentence, on key words, at questions) | 98 | 2.39, **1 clip had no voice** | 3.67 |
| long with negatives (no rise, no sing-song, warmth from softness) | 126 | 2.96 | 4.23 |

Length past about 50 words did not help, and the 98-word instruction once
produced 8 s of unvoiced audio.

## Limits

- The tracker is a simple autocorrelation one, checked on synthetic tones
  but not against a reference tracker such as Praat on speech.
- Pitch spread measures variation, not how natural or warm a voice sounds.
  Listen to the samples before choosing.
- The sentences are short, written replies. Long replies were not tested.
- Only English text. `sohee` is a Korean-native voice and `dylan` a
  Beijing-dialect one, so both may carry an accent.
- Talk-back sends a random seed per sentence. The confirmation covers that
  with several seeds, but one reply can still land on a lively draw.

## Reproducing

All scripts and raw outputs are in
[research_notes/Flat voice settings](../research_notes/Flat%20voice%20settings/):

- `plan.md`: the evaluation plan.
- `evalkit.py`: the measures, with self-checks on start.
- `confirm.py`: the confirmation runs; `configs.json` holds the exact
  settings and `confirmation.jsonl` one line per clip, with its request.
- `analyze.py`: builds the confirmation table.
- `samples.py`: makes the samples.
- `screening/`: every screening script and output.

They need the qwen3-tts container on port 8881 and Parakeet on 5092, both
as talk-back starts them.
