import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { type Deps, type Service, ensureService, warmUp } from './services.ts'

const svc: Service = {
  name: 'parakeet', healthUrl: 'http://h/health',
  isHealthy: b => (b as { status?: string }).status === 'ok',
  runArgs: ['--gpus', 'all', 'img'],
}

function deps(healthyAfter: number, inspectCode: number) {
  const calls: string[][] = []
  let probes = 0
  const d: Deps = {
    fetch: (async () => {
      probes++
      if (probes <= healthyAfter) throw new Error('down')
      return Response.json({ status: 'ok' })
    }) as unknown as typeof fetch,
    exec: async argv => { calls.push(argv); return { code: argv[1] === 'container' ? inspectCode : 0, stderr: '' } },
    sleep: async () => {},
    status: () => {},
  }
  return { d, calls }
}

test('a healthy server is left alone', async () => {
  const { d, calls } = deps(0, 0)
  await ensureService(svc, d)
  expect(calls).toEqual([])
})

test('an existing container is started', async () => {
  const { d, calls } = deps(2, 0)
  await ensureService(svc, d)
  expect(calls.at(-1)).toEqual(['docker', 'start', 'parakeet'])
})

test('a missing container is created', async () => {
  const { d, calls } = deps(2, 1)
  await ensureService(svc, d)
  expect(calls.at(-1)).toEqual(['docker', 'run', '-d', '--name', 'parakeet', '--restart', 'unless-stopped', '--gpus', 'all', 'img'])
})

test('missing model files are downloaded before the container starts', async () => {
  const { d, calls } = deps(2, 0)
  d.exec = async argv => { calls.push(argv); return { code: argv[0] === 'test' && argv[2] === '/m/a' ? 1 : 0, stderr: '' } }
  await ensureService({ ...svc, files: [{ path: '/m/a', url: 'http://hf/a' }, { path: '/m/b', url: 'http://hf/b' }] }, d)
  expect(calls.slice(0, 4)).toEqual([
    ['test', '-s', '/m/a'],
    ['curl', '-fsSL', '--create-dirs', '-o', '/m/a.part', 'http://hf/a'],
    ['mv', '/m/a.part', '/m/a'],
    ['test', '-s', '/m/b'],
  ])
  expect(calls.at(-1)).toEqual(['docker', 'start', 'parakeet'])
})

test('a failed download stops the start-up', async () => {
  const { d } = deps(2, 0)
  d.exec = async argv => ({ code: argv[0] === 'docker' ? 0 : 1, stderr: 'boom' })
  await expect(ensureService({ ...svc, files: [{ path: '/m/a', url: 'http://hf/a' }] }, d)).rejects.toThrow(/Downloading http:\/\/hf\/a failed: boom/)
})

test('it gives up after the timeout', async () => {
  const { d } = deps(1e9, 0)
  await expect(ensureService(svc, d, 3000)).rejects.toThrow(/parakeet didn't become healthy/)
})

afterEach(() => mock.restore())

const config = { ttsUrl: 'http://k/v1', model: 'm', voice: 'v', instructions: 'i', parakeetUrl: 'http://p' }

test('warming up sends one tiny transcription and one tiny speech request', async () => {
  const urls: string[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: string) => {
    urls.push(url)
    return url.includes('transcriptions') ? Response.json({ text: '' }) : new Response('pcm')
  }) as typeof fetch)
  await warmUp(config)
  expect(urls.sort()).toEqual(['http://k/v1/audio/speech', 'http://p/v1/audio/transcriptions'])
})

test('a failed warm-up is ignored', async () => {
  spyOn(globalThis, 'fetch').mockImplementation((async () => { throw new Error('down') }) as unknown as typeof fetch)
  await warmUp(config) // resolves
})
