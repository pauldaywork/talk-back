# Plan: evaluating settings for a flatter Qwen3-TTS voice

Question: which voice, instruction and sampling settings give talk-back's
replies the least pitch variation, without making them harder to understand?

## Why a plan

Early rounds showed how easy it is to fool ourselves. Seeds that looked
steady on three sentences were no better than chance on four new ones. With
about 8 clips per setting, differences under about 0.4 semitones are noise.
Picking the best of 30 settings on the same clips that ranked them inflates
the winner (the winner's curse). So: screen on one set of sentences, then
confirm the leaders on sentences they were never ranked on.

## Stages

1. **Screening** (done or running): every setting on 4 sentences x 2 seeds
   = 8 clips, on sohee and dylan. Seeds are 11+i and 22+i for sentence i, so
   every setting hears the same sentence with the same seed (a paired
   design). Rounds: voices, instruction wording, sampling settings alone,
   sampling settings with the level wording, long instructions.
2. **Confirmation**: the leading settings, plus the current setting and
   no instruction as references, on 6 *new* sentences x 3 seeds = 18 clips
   per voice. The new sentences mix questions and statements, short and
   long, like Claude's replies.
3. **Ranking**: by mean pitch spread in the confirmation set, with its
   standard error, and the paired difference from the current setting.
   A setting is excluded if its transcript error rate is clearly worse
   than the current setting's, or if any clip runs on.
4. **Samples**: the top three in confirmation, plus the current setting
   for comparison, each as a WAV with a JSON of the exact request.

## Measures

- **Pitch spread (main measure):** standard deviation of pitch in
  semitones around the clip's median pitch, over voiced frames.
- **5-95% range:** the spread between the 5th and 95th percentile pitch,
  in semitones; less swayed by a few odd frames.
- **Question-end rise:** for sentences ending in "?", the median pitch of
  the last 0.4 s of voiced speech minus the clip's median, in semitones.
  This is the rise the user hears at the end of questions.
- **Word error rate:** each clip transcribed by the local Parakeet;
  word-level edit distance to the input text over its word count, after
  lowercasing and dropping punctuation. This guards against a setting that
  flattens pitch by mumbling or garbling.
- **Failed clips:** a clip longer than 30 s (the model did not stop), or one
  with under 0.2 s of voiced speech (whispered, silent or broken).
- **Speech rate:** words per second, to see whether a setting just slows
  everything down.

## Checks on the tool itself

- The pitch tracker must read a pure tone at its frequency with near-zero
  spread, and a tone gliding with a known spread at close to that spread.
- The server is deterministic for a fixed seed: a repeat request must give
  identical audio, so screening and confirmation numbers can be compared.
