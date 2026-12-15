import { expect, test } from 'bun:test'
import { stat } from 'node:fs/promises'
import { Recorder } from './recorder.ts'

test('frames go to raw s16le and messages to JSON lines tagged with their frame, private to the user', async () => {
  const dir = `${process.env.TMPDIR ?? '/tmp'}/talk-back-rec-${process.pid}`
  const r = new Recorder(dir, new Date(Date.UTC(2026, 11, 15, 9, 30)))
  r.event({ from: 'mod', type: 'listen' })
  r.frame(Float32Array.from([0, 0.5, -1]))
  r.frame(Float32Array.from([0.25, 0, 0]))
  r.event({ from: 'helper', type: 'segment', text: 'Hi.' })
  const stem = `${dir}/2026-12-15T09-30-00-000Z`
  expect([...new Int16Array(await Bun.file(`${stem}.pcm`).arrayBuffer())]).toEqual([0, 16384, -32768, 8192, 0, 0])
  expect(await Bun.file(`${stem}.events.jsonl`).text()).toBe(
    '{"frame":0,"from":"mod","type":"listen"}\n{"frame":2,"from":"helper","type":"segment","text":"Hi."}\n',
  )
  expect((await stat(`${stem}.pcm`)).mode & 0o777).toBe(0o600)
  await Bun.$`rm -rf ${dir}`
})

test('a failed write is dropped, never thrown', () => {
  const r = new Recorder('/proc/nope')
  expect(() => { r.frame(new Float32Array(4)); r.event({ type: 'x' }) }).not.toThrow()
})
