// Phrases that ask for a reply without a question mark.
const REQUESTS = [
  /\bwhat do you think\b/i,
  /\bwhat would you do\b/i,
  /\bany (thoughts|ideas|advice)\b/i,
  /\btell me\b/i,
  /\bhelp me\b/i,
  /\bgive me\b/i,
  /\b(can|could|would) you\b/i,
  /\bi('d| would) like your\b/i,
]

// "Yes.", "No thanks.", "Go ahead.": a reply to Claude's question, not the
// start of a long thought, which still waits for the user's own question.
const SHORT_ANSWER_WORDS = 3

// shortcut: words and "?" only, no tone of voice; try a smart-turn model if
// rhetorical questions trigger replies too often.
export function shouldReply(heard: string, isAnsweringClaude = false): boolean {
  const sentences = heard.trim().split(/(?<=[.!?])\s+/).filter(Boolean)
  const last = sentences.at(-1)
  if (!last) return false
  if (isAnsweringClaude && heard.trim().split(/\s+/).length <= SHORT_ANSWER_WORDS) return true
  return last.endsWith('?') || REQUESTS.some(r => r.test(last))
}

// Whether Claude's reply ends by asking something.
export const asksQuestion = (text: string): boolean => /\?["'”’)]*\s*$/.test(text)
