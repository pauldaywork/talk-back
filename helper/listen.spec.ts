import { expect, test } from 'bun:test'
import { parseHelperLine } from '../hooks/lib/protocol.ts'
import { OPENING_PROMPT } from '../hooks/lib/prompts.ts'
import { JournalSession } from '../hooks/lib/session.ts'
import { tmpdir } from 'node:os'
import { loadConfig } from './config.ts'

const live = process.env.TALKBACK_LIVE === '1'

// Kokoro's 24 kHz PCM for a sentence, resampled to the mic's 16 kHz.
async function say(text: string): Promise<Int16Array> {
  const config = await loadConfig()
  const r = await fetch(`${config.kokoroUrl}/audio/speech`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: config.model, voice: config.voice, input: text, response_format: 'pcm', stream: false }),
  })
  expect(r.ok).toBe(true)
  const pcm24 = new Int16Array(await r.arrayBuffer())
  return Int16Array.from({ length: Math.floor(pcm24.length * 2 / 3) }, (_, i) => pcm24[Math.floor(i * 1.5)])
}
const silence = (seconds: number) => new Int16Array(16000 * seconds)

// The listening path end to end, with a file standing in for the mic: the
// real helper (Silero, the 2 s pause, Parakeet) feeding the real session.
// Claude's replies are scripted and not played, so the helper goes straight
// back to listening after each one.
test.if(live)('statements wait for a question or a long silence; a short answer to Claude is sent', async () => {
  const pcm = [
    silence(1), await say('Today was a long day.'), // after Claude's greeting question: still waits
    silence(2.5), await say('What do you think?'), // Paul's question: sent with the statement
    silence(3), await say('Yes.'), // after "Shall I save this?": sent
    silence(3), await say('I suppose that is everything for now.'), // no question...
    silence(7), // ...but 6 s of silence after it: sent
  ]
  const seconds = pcm.reduce((n, p) => n + p.length, 0) / 16000
  const file = `${tmpdir()}/talkback-mic-${process.pid}.pcm`
  await Bun.write(file, new Uint8Array(Int16Array.from(pcm.flatMap(p => [...p])).buffer))

  const submitted: string[] = []
  const segments: string[] = []
  const p = Bun.spawn(['bun', `${import.meta.dir}/main.ts`], {
    stdin: 'pipe', stdout: 'pipe', env: { ...process.env, TALKBACK_MIC_PCM: file },
  })
  const replies = ['Hi Paul. What is on your mind tonight?', 'That sounds tiring. Shall I save this?', 'Saved.']
  const session: JournalSession = new JournalSession({
    // A scripted reply is "spoken" at once instead of played.
    send: msg => {
      if (msg.type === 'speak') setTimeout(() => void session.onHelper({ type: 'spoke' }), 0)
      else p.stdin.write(JSON.stringify(msg) + '\n')
    },
    submit: text => {
      submitted.push(text)
      const reply = replies.shift()
      if (reply) setTimeout(() => void session.onAnswer(reply), 0)
    },
    write: async () => {}, rename: async () => {}, exists: async () => false,
    notice: () => {}, setStatus: () => {}, now: () => new Date(),
  }, '/tmp/talkback-test')
  const deadline = setTimeout(() => p.kill(), (seconds + 15) * 1000) // a missed submit fails, not hangs

  try {
    session.start()
    let rest = ''
    for await (const chunk of p.stdout) {
      rest += new TextDecoder().decode(chunk)
      const lines = rest.split('\n'); rest = lines.pop()!
      for (const line of lines) {
        const msg = parseHelperLine(line)
        if (!msg) continue
        if (msg.type === 'segment') segments.push(msg.text)
        await session.onHelper(msg)
      }
      if (submitted.length === 4) break
    }
  } finally {
    clearTimeout(deadline)
    p.stdin.write('{"type":"exit"}\n')
    await p.exited
    await Bun.file(file).delete()
  }

  expect(segments.map(s => s.toLowerCase())).toEqual([
    'today was a long day.', 'what do you think?', 'yes.', 'i suppose that is everything for now.',
  ])
  expect(submitted).toEqual([OPENING_PROMPT, `${segments[0]} ${segments[1]}`, segments[2], segments[3]])
}, 120_000)
