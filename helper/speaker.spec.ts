import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { Speaker } from './speaker.ts'

let spoken: string[] // sentences sent to the TTS
let seeds: number[] // the seed sent with each
let players: { played: string[]; isEnded: boolean; isKilled: boolean }[]
let onFetch = (_: string) => {}

beforeEach(() => {
  spoken = []; seeds = []; players = []; onFetch = () => {}
  spyOn(globalThis, 'fetch').mockImplementation((async (_: string, init: RequestInit) => {
    const { input, seed } = JSON.parse(String(init.body))
    spoken.push(input)
    seeds.push(seed)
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

test('a reply is spoken in blocks of two sentences, then four, into one player', async () => {
  const s = new Speaker(config)
  s.add('Hello. Ho', () => {})
  s.add('w are **you**? Fi', () => {})
  expect(await s.end('ne. A. B. C. D. E.', () => {})).toBe('done')
  expect(spoken).toEqual(['Hello. How are you?', 'Fine. A. B. C.', 'D. E.'])
  expect(players.length).toBe(1)
  expect(players[0]!.played.join(' ')).toBe('Hello. How are you? Fine. A. B. C. D. E.')
  expect(players[0]!.isEnded).toBe(true)
})

test('every block of a reply shares one seed, and the next reply gets a new one', async () => {
  const s = new Speaker(config)
  await s.end('A. B.\n\nC. D. E. F.\n\nG.', () => {})
  await s.end('H. I.', () => {})
  expect(seeds.length).toBe(4)
  expect(new Set(seeds.slice(0, 3)).size).toBe(1)
  expect(seeds[3]).not.toBe(seeds[0])
})

test('the first block waits for two sentences, and a later block takes what is written, without waiting', async () => {
  const s = new Speaker(config)
  let ended: Promise<string> | undefined
  onFetch = input => { if (input === 'One. Two.') { s.add('Three. ', () => {}) } }
  s.add('One. ', () => {})
  await Bun.sleep(5)
  expect(spoken).toEqual([]) // one sentence: still waiting
  s.add('Two. ', () => {})
  await Bun.sleep(5)
  expect(spoken).toEqual(['One. Two.', 'Three.'])
  ended = s.end('Four.', () => {})
  expect(await ended).toBe('done')
  expect(spoken).toEqual(['One. Two.', 'Three.', 'Four.'])
})

test('a reply shorter than the first block is spoken when it ends', async () => {
  const s = new Speaker(config)
  s.add('Hi. ', () => {})
  expect(await s.end('Bye.', () => {})).toBe('done')
  expect(spoken).toEqual(['Hi. Bye.'])
})

test('stop drops what is queued and what still arrives, and the next reply speaks', async () => {
  const s = new Speaker(config)
  onFetch = input => { if (input === 'One. Two.') { s.add('Three. ', () => {}); s.stop() } }
  s.add('One. Two. ', () => {})
  await Bun.sleep(5) // stopped while saying the first block
  s.add('Five. ', () => {})
  expect(await s.end('Six.', () => {})).toBe('stopped')
  expect(spoken).toEqual(['One. Two.'])
  expect(players[0]!.isKilled).toBe(true)

  s.add('Five. ', () => {})
  expect(await s.end('', () => {})).toBe('done')
  expect(spoken).toEqual(['One. Two.', 'Five.'])
  expect(players.length).toBe(2)
})

test('a reply already said in full ends with no player', async () => {
  expect(await new Speaker(config).end('', () => {})).toBe('done')
  expect(players.length).toBe(0)
})

test('onAudio is told as each piece of audio arrives from the TTS', async () => {
  let pieces = 0
  const s = new Speaker(config, () => { pieces++ })
  let ended: Promise<string> | undefined
  onFetch = input => { if (input === 'One. Two.') ended = s.end('Three.', () => {}) }
  s.add('One. Two. ', () => {})
  await Bun.sleep(5)
  expect(await ended).toBe('done')
  expect(pieces).toBe(2)
})
