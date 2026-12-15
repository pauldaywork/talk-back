import { appendFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'

// When a turn reaches each stage, in the order they happen.
const STAGES = ['speech', 'closed', 'text', 'asked', 'first', 'tts', 'audio'] as const
type Stage = (typeof STAGES)[number]
const HEARD = ['speech', 'closed', 'text'] // the latest counts, until Claude is asked

// One line per spoken turn: ms from the user's last speech frame to each stage.
export class Latency {
  private at: Partial<Record<Stage, Date>> = {}
  private speechS: number | undefined // the last segment's length
  private replyChars = 0

  constructor(private now = () => new Date()) {}

  // `closed` takes the segment's seconds, `first` each reply piece's characters.
  mark(stage: Stage, n = 0): void {
    if (stage === 'first') this.replyChars += n
    if (HEARD.includes(stage) ? this.at.asked : this.at[stage]) return
    this.at[stage] = this.now()
    if (stage === 'closed') this.speechS = n
  }

  reset(): void {
    this.at = {}
    this.speechS = undefined
    this.replyChars = 0
  }

  // The reply has played (or was stopped): the turn's line, if the user's words asked for it.
  done(how: 'spoke' | 'interrupted'): string | undefined {
    const end = this.now()
    const { at, speechS, replyChars } = this
    this.reset()
    const { speech, asked } = at
    if (!speech || !asked) return
    const ms = (d: Date) => d.getTime() - speech.getTime()
    const stages = STAGES.slice(1).filter(s => at[s]).map(s => `${s}=${ms(at[s]!)}`)
    return [
      speech.toISOString(), ...stages, `done=${ms(end)}`, how,
      ...(speechS === undefined ? [] : [`speech=${speechS.toFixed(1)}s`]), `reply=${replyChars}ch`,
    ].join(' ') + '\n'
  }
}

export const CACHE_DIR = `${process.env.XDG_CACHE_HOME || `${homedir()}/.cache`}/talk-back`
export const LATENCY_LOG = `${CACHE_DIR}/latency.log`

let writing = Promise.resolve() // one write at a time, so lines stay in order

// Measuring never breaks or slows a session: a failed write is dropped.
// `mode` applies when the file is created (pauses.log holds journal text).
export function logLatency(line: string | undefined, path = LATENCY_LOG, mode?: number): void {
  if (!line) return
  writing = writing
    .then(() => mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true }))
    .then(() => appendFile(path, line, { mode }))
    .catch(() => {})
}
