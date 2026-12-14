// The Qwen3-TTS speakers /talk-back voice offers; the first is the default.
export const VOICES = ['dylan', 'ryan', 'sohee', 'eric']

// TTS instructions only; Claude's words and prompts don't change. warm is the default.
export const PERSONAL_TONES: Record<string, string> = {
  warm: "Very calm, soft and low-pitched but don't speak slowly. Keep the pitch level throughout, and do not rise at the end of questions.",
  calm: 'Speak in a calm, relaxed, peaceful tone, slowly and evenly.',
  gentle: 'Speak gently and kindly, with tender, patient care.',
  quiet: 'Speak softly and slowly, in a hushed, soothing tone.',
  bright: 'Speak in a light, cheerful, friendly tone.',
  steady: 'Speak in a grounded, steady, reassuring tone.',
}
export const WORK_TONES: Record<string, string> = {
  brisk: 'Speak clearly and efficiently, at a brisk, confident pace.',
  focused: 'Speak in a calm, neutral, measured tone, with even pacing.',
  coach: 'Speak in an upbeat, encouraging, energetic tone.',
}
export const TONES = { ...PERSONAL_TONES, ...WORK_TONES }
