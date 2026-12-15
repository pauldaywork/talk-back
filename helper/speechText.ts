// Adapted from herdr-speak's strip_markdown, itself from privateer-speak's
// stripMarkdown (src/distill.ts, MIT, (c) 2026 Patrick (zahnno)).
// A safety net for what the system prompt's spoken format can't prevent; headings
// and lists are left to the prompt, since stripping them here lost paragraph breaks.
export function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`~]+/g, '')
    .split('\n').map(l => l.trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '') // a blank line still ends a paragraph
}

// A sentence ends at . ! or ?, and any closing quote or bracket after it.
export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?]["'”’)\]]*)\s+/).map(s => s.trim()).filter(Boolean)
}

// Splits the finished sentences, outside a code block, from the one Claude is
// still writing. A sentence is finished once the next one starts, so the space
// after it, and whether that is a blank line, comes with it.
export function finishedSentences(text: string): [string, string] {
  let cut = 0
  for (const m of text.matchAll(/[.!?]["'”’)\]]*\s+(?=\S)/g)) {
    if (text.slice(0, m.index).split('```').length % 2 === 1) cut = m.index + m[0].length
  }
  return [text.slice(0, cut), text.slice(cut)]
}

export type Sentence = { text: string; endsParagraph: boolean }

// The spoken sentences of finished text, each marked if a blank line follows
// it, or it is the last of the reply.
export function toSentences(text: string, endsReply: boolean): Sentence[] {
  const paragraphs = stripMarkdown(text).split(/\n\s*\n/)
  return paragraphs.flatMap((p, i) => splitSentences(p).map((t, j, all) => ({
    text: t, endsParagraph: j === all.length - 1 && (i < paragraphs.length - 1 || endsReply),
  })))
}

const STOP = /\bstop\b/i

// Ignores a "stop" the mic heard from Claude's own sentence on the speakers.
export function isStopCommand(heard: string, speaking: string): boolean {
  return STOP.test(heard) && !STOP.test(speaking)
}
