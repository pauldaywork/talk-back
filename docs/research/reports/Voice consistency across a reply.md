# Voice consistency across a reply

Date: 2026-12-15. Question: across one long spoken reply, which voice and
sampling settings keep Qwen3-TTS's pitch, loudness and pace most even from
phrase to phrase and block to block? Talk-back now speaks a reply in blocks
(two sentences, then whole paragraphs of at least four), each block one
request, all with the same seed.

## Answer

1. **Sampling settings don't make dylan more consistent.** `temperature` 0.7
   is a little worse on most measures and leaves longer gaps.
   `subtalker_temperature` 0.7 looks steadier from block to block, but within
   the noise between seeds, and it makes the reply 23 s longer. This agrees
   with [Flat voice settings](Flat%20voice%20settings.md), where `top_k` 10
   gave byte-identical audio on dylan and no sampling setting gave a
   reliable gain.
2. **The voice is the lever.** `sohee` is the most even in pitch on every
   pitch measure, and it held across all three seeds. `serena` is the most
   even in pace and loudness and has the shortest pauses, with pitch close
   to sohee's but much less dependable between seeds.
3. **Keep the sampling settings as they are**, and choose between dylan,
   sohee and serena by ear. Serena is not yet in `/talk-back voice`; adding it
   is one word in `shared/voices.ts`.

## Results

Five settings, each with seeds 101, 202 and 303 (the same three for every
setting; the capture log confirms every request carried its seed). All used
the default warm instruction. Each cell is the mean over the three seeds ±
their standard deviation. Lower is more even.

| Setting | Pitch, phrase to phrase (st) | Pitch, block to block (st) | Pitch within a block (st) | Loudness, phrase to phrase (dB) | Loudness, block to block (dB) | Speed, block to block (words/s) | Length (s) | Longest pause (s) |
|---|---|---|---|---|---|---|---|---|
| dylan (current) | 2.27 ± 0.46 | 1.65 ± 0.74 | 3.34 ± 0.20 | 1.57 ± 0.18 | 0.75 ± 0.16 | 0.46 ± 0.09 | 150 ± 4 | 1.81 ± 0.36 |
| dylan, `temperature` 0.7 | 2.35 ± 0.14 | 1.90 ± 0.70 | 3.39 ± 0.10 | 1.62 ± 0.22 | 0.90 ± 0.33 | 0.48 ± 0.09 | 158 ± 7 | 2.66 ± 0.95 |
| dylan, `subtalker_temperature` 0.7 | 2.21 ± 0.43 | 1.04 ± 0.35 | 3.23 ± 0.24 | 1.78 ± 0.18 | 1.01 ± 0.29 | 0.53 ± 0.09 | 173 ± 10 | 2.06 ± 0.34 |
| sohee | **1.63 ± 0.13** | **0.75 ± 0.10** | **2.35 ± 0.02** | 1.98 ± 0.28 | 1.12 ± 0.25 | 0.36 ± 0.09 | 166 ± 2 | 1.81 ± 0.34 |
| serena | **1.58 ± 0.65** | 1.06 ± 0.80 | 2.71 ± 0.09 | **1.41 ± 0.11** | 0.98 ± 0.11 | **0.18 ± 0.07** | 157 ± 5 | **1.37 ± 0.29** |

What each sohee and serena trade:

- **sohee:** the evenest pitch by a clear margin, and the only setting whose
  block-to-block pitch barely changed between seeds (0.75 ± 0.10). Its
  loudness varies most from phrase to phrase, and it is 16 s slower than
  dylan over the passage.
- **serena:** the evenest pace (speed barely changes between blocks) and
  loudness, and the shortest pauses. Its pitch evenness depends on the seed
  (1.58 ± 0.65 phrase to phrase).

## Method

- **Text:** the `long` sample of `/talk-back test` (`helper/voiceTest.ts`),
  five paragraphs, 26 sentences, about 2,100 characters.
- **Speech:** talk-back's own `Speaker` (`helper/speaker.ts`) at commit
  c71903c, against Qwen3-TTS 1.7B CustomVoice through qwentts.cpp on this
  laptop, with the player stubbed out so nothing played. The whole text was
  given at once, so every run split into the same 5 blocks: the first two
  sentences, then whole paragraphs until a block had at least four
  sentences. Fed word by word, the split depends on timing and would differ
  between runs.
- **Seed:** the speaker draws one seed per reply; the capture fixed that draw
  to 101, 202 or 303, so every block of a run carried the same seed.
- **Sampling overrides** were added to each request body; everything else
  kept the server defaults talk-back uses (`subtalker_top_k` 20).
- **Measures** use the flat-voice research's pitch tracker
  (`evalkit.pitch_track`: 40 ms autocorrelation frames, octave errors
  dropped). A phrase is a stretch of sound of at least 0.5 s between pauses
  of 250 ms or more (20 ms frames under −40 dB).
  - *Pitch, phrase to phrase:* standard deviation, in semitones, of each
    phrase's median pitch around the run's median.
  - *Pitch, block to block:* the same over each block's median pitch.
  - *Pitch within a block:* each block's pitch spread around its own
    median, averaged over blocks.
  - *Loudness:* mean level of frames above −40 dB, per phrase or block; its
    standard deviation.
  - *Speed:* words in the block over seconds of sound (pauses left out);
    its standard deviation across blocks.

## Related observations

From three earlier captures of the same passage, fed word by word as in a
conversation, all dylan with random seeds:

- **Sighs.** Two of three runs had a loud breath out (0.4–0.55 s, up to
  −31 dB, no words in it) at the same place: "you're the one who has [sigh]
  to stay late". Talk-back now silences breathy noise of 360 ms or more
  (`helper/sighGate.ts`); transcripts of all three runs were unchanged by it.
- **Drift.** One run slowed in its later blocks, with pauses up to 2.5 s
  between short phrases ("Belonging. … Anywhere. … tends to grow."); its
  third block ran 73 s against 52 and 56 s in the others.

## Limits

- Three seeds and one passage per setting: differences smaller than the ±
  values are noise.
- The pitch tracker is a simple autocorrelation one, checked on synthetic
  tones but not against a reference tracker such as Praat.
- Evenness is not quality: none of this measures how warm or natural a
  voice sounds, or how easy it is to understand. Word accuracy and sighs
  were not measured in these captures. Listen before choosing.
- The voices differ in more than consistency: sohee is a Korean-native
  voice and serena a Chinese-native one, so both may carry an accent.

## Reproducing

Scripts and raw results are in
[research_notes/Voice consistency across a reply](../research_notes/Voice%20consistency%20across%20a%20reply/):

- `capture.ts`: captures every setting and seed, one PCM file and one JSON
  file per request. Run it in a scratch directory.
- `analyze.py`: prints the table above and writes `results.json`.
- `wavs.py`: joins one seed's blocks, with talk-back's pauses, into a WAV
  per setting for listening.
- `capture-log.txt`, `results.json`: the run reported here. The audio itself
  (about 110 MB) is not kept.
