import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { Speaker } from './speaker.ts'

let spoken: string[] // sentences sent to the TTS
let players: { played: string[]; isEnded: boolean; isKilled: boolean }[]
let onFetch = (_: string) => {}

beforeEach(() => {
  spoken = []; players = []; onFetch = () => {}
  spyOn(globalThis, 'fetch').mockImplementation((async (_: string, init: RequestInit) => {
    const { input } = JSON.parse(String(init.body))
    spoken.push(input)
    onFetch(input)
    await Bun.sleep(1)
    init.signal?.throwIfAborted()
    return new Response(input)
  }) as typeof fetch)
  spyOn(Bun, 'spawn').mockImplementation(((_: string[], opts: { signal: AbortSignal }) => {
    const p = { played: [] as string[], isEnded: false, isKilled: false }
    players.push(p)
    const { promise: exited, resolve } = Promise.withResolvers<number>()
    opts.signal.addEventListener('abort', () => { p.isKilled = true; resolve(1) })
    return {
      stdin: { write: async (c: Uint8Array) => { p.played.push(new TextDecoder().decode(c)) }, end: () => { p.isEnded = true; resolve(0) } },
      exited,
      kill: () => { p.isKilled = true; resolve(1) },
    }
  }) as never)
})

afterEach(() => mock.restore())

const config = { ttsUrl: 'http://k', model: 'm', voice: 'v', instructions: 'i' } as never

test('pieces are spoken sentence by sentence, in order, into one player', async () => {
  const s = new Speaker(config)
  s.add('Hello. Ho', () => {})
  s.add('w are **you**? Fi', () => {})
  expect(await s.end('ne.', () => {})).toBe('done')
  expect(spoken).toEqual(['Hello.', 'How are you?', 'Fine.'])
  expect(players.length).toBe(1)
  expect(players[0]!.played.join(' ')).toBe('Hello. How are you? Fine.')
  expect(players[0]!.isEnded).toBe(true)
})

test('stop drops what is queued and what still arrives, and the next reply speaks', async () => {
  const s = new Speaker(config)
  onFetch = input => { if (input === 'One.') s.stop() }
  s.add('One. Two. ', () => {})
  await Bun.sleep(5) // stopped while saying One.
  s.add('Three. ', () => {})
  expect(await s.end('Four.', () => {})).toBe('stopped')
  expect(spoken).toEqual(['One.'])
  expect(players[0]!.isKilled).toBe(true)

  s.add('Five. ', () => {})
  expect(await s.end('', () => {})).toBe('done')
  expect(spoken).toEqual(['One.', 'Five.'])
  expect(players.length).toBe(2)
})

test('a reply already said in full ends with no player', async () => {
  expect(await new Speaker(config).end('', () => {})).toBe('done')
  expect(players.length).toBe(0)
})

test('onAudio is told as each piece of audio arrives from the TTS', async () => {
  let pieces = 0
  const s = new Speaker(config, () => { pieces++ })
  s.add('One. ', () => {})
  expect(await s.end('Two.', () => {})).toBe('done')
  expect(pieces).toBe(2)
})
