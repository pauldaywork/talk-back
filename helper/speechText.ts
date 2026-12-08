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

// Splits the finished sentences, outside a code block, from the one Claude is still writing.
export function finishedSentences(text: string): [string, string] {
  let cut = 0
  for (const m of text.matchAll(/[.!?](?=\s)/g)) {
    if (text.slice(0, m.index).split('```').length % 2 === 1) cut = m.index + 1
  }
  return [text.slice(0, cut), text.slice(cut)]
}

const STOP = /\bstop\b/i

// Ignores a "stop" the mic heard from Claude's own sentence on the speakers.
export function isStopCommand(heard: string, speaking: string): boolean {
  return STOP.test(heard) && !STOP.test(speaking)
}
