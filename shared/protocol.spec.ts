import { expect, test } from 'bun:test'
import { encodeLine, parseHelperLine, parseModLine } from './protocol.ts'

test('a message round-trips as one line', () => {
  const line = encodeLine({ type: 'segment', text: 'Hello?' })
  expect(line.endsWith('\n')).toBe(true)
  expect(line.slice(0, -1).includes('\n')).toBe(false)
  expect(parseHelperLine(line)).toEqual({ type: 'segment', text: 'Hello?' })
  expect(parseHelperLine(encodeLine({ type: 'quiet' }))).toEqual({ type: 'quiet' })
})

test('junk and unknown types parse to null', () => {
  expect(parseHelperLine('not json')).toBeNull()
  expect(parseHelperLine('{"type":"nope"}')).toBeNull()
  expect(parseModLine('{"type":"speak"}')).toBeNull() // speak needs text
  expect(parseModLine('{"type":"listen"}')).toEqual({ type: 'listen' })
  expect(parseModLine('{"type":"pause"}')).toEqual({ type: 'pause' })
  expect(parseModLine('{"type":"say","text":"Hi. "}')).toEqual({ type: 'say', text: 'Hi. ' })
  expect(parseModLine('{"type":"say"}')).toBeNull()
})

test('only known fields come through, and each must be a string', () => {
  expect(parseHelperLine('{"type":"error","message":"boom","extra":1}')).toEqual({ type: 'error', message: 'boom' })
  expect(parseHelperLine('{"type":"error","message":3}')).toBeNull()
  expect(parseHelperLine('{"type":"status","text":"Starting…"}')).toEqual({ type: 'status', text: 'Starting…' })
  expect(parseModLine('{"type":"exit","text":"x"}')).toEqual({ type: 'exit' })
  expect(parseModLine('{"type":"toString"}')).toBeNull() // not an own key
  for (const junk of ['null', '"listen"', '[]', '{}', '{"type":3}']) expect(parseModLine(junk)).toBeNull()
})
