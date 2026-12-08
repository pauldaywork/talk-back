import { levels, verdict } from './level.ts'

// Records 4 s from the mic a session would use, plays it back, prints one JSON line of levels.
const target = process.env.TALKBACK_MIC_TARGET ? ['--target', process.env.TALKBACK_MIC_TARGET] : []
const fmt = ['--raw', '--rate', '16000', '--channels', '1', '--format', 's16']
const rec = Bun.spawn(['pw-record', ...fmt, ...target, '-'], { stdout: 'pipe', stderr: 'ignore' })
setTimeout(() => rec.kill(), 4000)
const pcm = new Uint8Array(await new Response(rec.stdout).arrayBuffer())
const play = Bun.spawn(['pw-play', ...fmt, '-'], { stdin: pcm, stdout: 'ignore', stderr: 'ignore' })
await play.exited
const l = levels(pcm)
console.log(JSON.stringify({ ...l, verdict: verdict(l.peakDb) }))
