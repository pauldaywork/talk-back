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

// shortcut: words and "?" only, no tone of voice; try a smart-turn model if
// rhetorical questions trigger replies too often.
export function shouldReply(heard: string): boolean {
  const sentences = heard.trim().split(/(?<=[.!?])\s+/).filter(Boolean)
  const last = sentences.at(-1)
  if (!last) return false
  return last.endsWith('?') || REQUESTS.some(r => r.test(last))
}
