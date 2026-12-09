import { levels, verdict } from './level.ts'
import { PCM_16K, recordArgv } from './mic.ts'

// Records 4 s from the mic a session would use, plays it back, prints one JSON line of levels.
const rec = Bun.spawn(recordArgv(), { stdout: 'pipe', stderr: 'ignore' })
setTimeout(() => rec.kill(), 4000)
const pcm = new Uint8Array(await new Response(rec.stdout).arrayBuffer())
const play = Bun.spawn(['pw-play', ...PCM_16K, '-'], { stdin: pcm, stdout: 'ignore', stderr: 'ignore' })
await play.exited
const l = levels(pcm)
console.log(JSON.stringify({ ...l, verdict: verdict(l.peakDb) }))
