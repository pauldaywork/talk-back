// Adapted from herdr-speak's strip_markdown, itself from privateer-speak's
// stripMarkdown (src/distill.ts, MIT, (c) 2026 Patrick (zahnno)).
// A safety net: the system prompt already asks for plain speech.
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*([-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`~]+/g, '')
    .split('\n').map(l => l.trim()).filter(Boolean).join('\n')
}

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean)
}

const STOP = /\bstop\b/i

// Ignores a "stop" the mic heard from Claude's own sentence on the speakers.
export function isStopCommand(heard: string, speaking: string): boolean {
  return STOP.test(heard) && !STOP.test(speaking)
}
