import { expect, test } from 'bun:test'
import { Latency, logLatency } from './latency.ts'

const at = (t: number) => new Date(Date.UTC(2026, 11, 9, 10, 0, 0) + t)

test("a spoken turn is one line of ms since the last speech, with lengths, not words", () => {
  let now = 0
  const l = new Latency(() => at(now))
  now = 100; l.mark('speech') // an earlier stretch: the later one counts
  now = 900; l.mark('speech')
  now = 2900; l.mark('closed', 4.21)
  now = 3080; l.mark('text')
  now = 3085; l.mark('asked')
  now = 4500; l.mark('first', 7)
  now = 4600; l.mark('first', 20) // later pieces add to the length only
  now = 4620; l.mark('tts')
  now = 4900; l.mark('audio')
  now = 5000; l.mark('audio')
  now = 9900
  expect(l.done('spoke')).toBe(
    '2026-12-09T10:00:00.900Z closed=2000 text=2180 asked=2185 first=3600 tts=3720 audio=4000 done=9000 spoke speech=4.2s reply=27ch\n',
  )
  expect(l.done('spoke')).toBeUndefined() // the turn was logged: the next starts empty
})

test('a turn Claude started unasked (the greeting, a typed prompt) is not logged', () => {
  const l = new Latency(() => at(0))
  l.mark('speech')
  l.mark('first', 5)
  expect(l.done('spoke')).toBeUndefined()
})

test('listening again starts a new turn; speech while Claude replies is not this turn', () => {
  const l = new Latency(() => at(0))
  l.mark('speech'); l.mark('asked'); l.reset()
  expect(l.done('spoke')).toBeUndefined()
  l.mark('speech'); l.mark('asked'); l.mark('closed', 1)
  expect(l.done('interrupted')).toBe('2026-12-09T10:00:00.000Z asked=0 done=0 interrupted reply=0ch\n')
})

test('lines are appended to the log, and a failed write is dropped', async () => {
  const dir = `${process.env.TMPDIR ?? '/tmp'}/talk-back-latency-${process.pid}`
  logLatency('one\n', `${dir}/a/latency.log`)
  logLatency('two\n', `${dir}/a/latency.log`)
  logLatency('lost\n', '/proc/nope/latency.log') // never throws
  await Bun.sleep(50)
  expect(await Bun.file(`${dir}/a/latency.log`).text()).toBe('one\ntwo\n')
  await Bun.$`rm -rf ${dir}`
})

test('a log made with a mode is private; the default log is not changed', async () => {
  const dir = `${process.env.TMPDIR ?? '/tmp'}/talk-back-mode-${process.pid}`
  logLatency('x\n', `${dir}/pauses.log`, 0o600)
  logLatency('y\n', `${dir}/latency.log`)
  await Bun.sleep(50)
  const mode = async (f: string) => (await Bun.file(`${dir}/${f}`).stat()).mode & 0o777
  expect(await mode('pauses.log')).toBe(0o600)
  expect(await mode('latency.log')).not.toBe(0o600)
  await Bun.$`rm -rf ${dir}`
})
