import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'talk-back',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 9 }, view: {},
  },
} as const

const TYPED = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

test('/talk-back is registered, and the tool guard is off while idle', async ($, on) => {
  const commands: string[] = []
  on('command.register', (_, e) => { commands.push(e.name); return { value: { command: e.name } } })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect(commands).toContain('talk-back')

  const ran = await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(ran.deny).toBeUndefined()
})

test('the band is empty while idle', async ($, on) => {
  on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

test('the band shows a stored status', async ($, on) => {
  on('state.get', () => ({ value: { value: { kind: 'listening' }, version: 1 } }))
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /Listening/ }))?.text).toContain('Listening')
    await ui.unmount()
  }
})

test('the band shows a ramble', async ($, on) => {
  on('state.get', () => ({ value: { value: { kind: 'listening', isRambling: true }, version: 1 } }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Rambling/ }))?.text).toContain('say "I\'m done" for a reply')
  await ui.unmount()
})

test("the band shows the helper's set-up progress while starting", async ($, on) => {
  on('state.get', () => ({ value: { value: { kind: 'starting', text: 'Downloading model.gguf…' }, version: 1 } }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Downloading/ }))?.text).toContain('Downloading model.gguf…')
  await ui.unmount()
})

test('the band shows the plain starting label before any progress', async ($, on) => {
  on('state.get', () => ({ value: { value: { kind: 'starting' }, version: 1 } }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Starting/ }))?.text).toContain('Starting voice services…')
  await ui.unmount()
})

test('while a session runs, Claude may only read ./.conversations', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {})) // the helper says nothing
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: '' })).text).toContain('/home/paul/Projects/.conversations')

  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toContain('.conversations')
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/.ssh/id_ed25519' })).deny).toBeDefined()
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/Journal/a.md' })).deny).toBeDefined() // the old folder is no longer read
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/Projects/.conversations/a.md' })).deny).toBeUndefined()
  expect((await $.tool.call({ tool: 'Grep', pattern: 'move' })).deny).toBeDefined() // no path means the parent folder
  expect((await $.tool.call({ tool: 'Grep', pattern: 'move', path: '.conversations' })).deny).toBeUndefined()
})

test('a symlinked .conversations stops the session before anything is written', async ($, on) => {
  const ran: string[][] = []
  const writes: string[] = []
  let opened = false
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: true }))
  on('fs.write', (_, e) => { writes.push(e.path); return { value: undefined } })
  on('process.run', (_, e) => {
    ran.push([...e.argv])
    return { value: { exitCode: e.argv[0] === 'test' ? 1 : 0, stdout: '', stderr: '' } }
  })
  on('process.open', () => { opened = true; return { value: {} } })
  on('process.read', () => new Promise<never>(() => {}))
  on('state.set', (_, e, next) => next(e))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: '' })).text).toContain('is a symlink')
  await new Promise(r => setTimeout(r, 50)) // the status write is not awaited
  expect(opened).toBe(false)
  expect(ran.some(a => a[0] === 'mkdir')).toBe(false)
  expect(writes).toEqual([])
})

test('when the helper stream fails, the session ends and the guard lifts', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let fail = (_: Error) => {}
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>((_, reject) => { fail = reject }))
  on('tool.call', () => ({ result: {} }))
  let ended = () => {}
  const isEnded = new Promise<void>(resolve => { ended = resolve })
  on('state.set', (_, e, next) => {
    if (JSON.stringify(e).includes('helper stopped')) ended() // onHelperExit's status
    return next(e)
  })

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toBeDefined()

  fail(new Error('stream lost'))
  await isEnded
  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toBeUndefined()
})

for (const listed of ['end_conversation_session', 'mcp__talk-back__end_conversation_session']) {
  test(`the end tool saves at tool.call, with no permission check, listed as ${listed}`, async ($, on) => {
    const files = new Map<string, string>()
    let checks = 0
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('tool.register', () => ({ value: { tool: listed } }))
    on('env.get', () => ({ value: '/home/paul' }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('process.open', () => ({ value: {} }))
    on('fs.exists', () => ({ value: true }))
    on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
    on('process.read', () => new Promise<never>(() => {}))
    on('fs.stat', (_, e) => files.has(e.path)
      ? { value: { kind: 'file', size: 0, mtimeMs: 0, isLink: false } }
      : { deny: `fs.stat failed: ENOENT` })
    on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
    on('fs.rename', (_, e) => { files.set(e.to, files.get(e.from)!); files.delete(e.from); return { value: undefined } })
    on('tool.check', () => { checks++; return { decision: 'deny' } })
    on('tool.call', () => ({ result: 'core ran it' }))

    await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
    await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
    // The types spell only the mcp__ name; the engine may list it bare.
    const ran = await $.tool.call({ tool: listed as `mcp__talk-back__${string}`, title: 'Calm', summary: 'You talked.', tags: ['mood/calm'] })
    expect(checks).toBe(0) // answered ahead of the permission check
    const path = [...files.keys()][0]!
    expect(path).toMatch(/^\/home\/paul\/Projects\/\.conversations\/\d{4}-\d\d-\d\d \d{4} Calm\.md$/)
    expect(files.get(path)).toContain('# Calm')
    expect(files.get(path)).toContain('tags: [mood/calm, prompt/reflective]')
    expect(ran.result).toBe(`Saved to ${path}. Now say a one-sentence goodbye.`)
  })
}

test('start_new saves this entry and the next words go to their own file', async ($, on) => {
  const files = new Map<string, string>()
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {}))
  on('fs.stat', (_, e) => files.has(e.path)
    ? { value: { kind: 'file', size: 0, mtimeMs: 0, isLink: false } }
    : { deny: `fs.stat failed: ENOENT` })
  on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
  on('fs.rename', (_, e) => { files.set(e.to, files.get(e.from)!); files.delete(e.from); return { value: undefined } })
  on('prompt.submit', () => ({ text: '' }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  const typed = { wait: false, origin: { kind: 'composer' } } as const
  await $.prompt.submit({ ...typed, text: 'I felt calm today.' })
  const ran = await $.tool.call({
    tool: 'mcp__talk-back__end_conversation_session',
    title: 'Calm', summary: 'You talked.', tags: ['mood/calm'], start_new: true,
  })
  const first = [...files.keys()].find(p => p.endsWith(' Calm.md'))!
  expect(ran.result).toBe(`Saved to ${first}. Now say one short line inviting the new topic, such as "Saved. What's next?"`)
  await $.prompt.submit({ ...typed, text: 'About work now.' })
  const second = [...files.keys()].find(p => p !== first)!
  expect(files.get(second)).toContain('About work now.')
  expect(files.get(first)).not.toContain('About work now.')
})

test('start_new with nothing said saves nothing and says so', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {}))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  const ran = await $.tool.call({
    tool: 'mcp__talk-back__end_conversation_session',
    title: 'Empty', summary: '', tags: [], start_new: true,
  })
  expect(ran.result).toBe(`Nothing to save yet. Now say one short line inviting the new topic, such as "Saved. What's next?"`)
})

test('a slash command is not written into the entry', async ($, on) => {
  const files = new Map<string, string>()
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('process.read', () => new Promise<never>(() => {}))
  on('fs.stat', () => ({ deny: 'fs.stat failed: ENOENT' }))
  on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
  on('prompt.submit', () => ({ text: '' }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  const typed = { wait: false, origin: { kind: 'composer' } } as const
  await $.prompt.submit({ ...typed, text: '/talk-back end', command: { name: 'talk-back', args: 'end' } })
  await $.prompt.submit({ ...typed, text: 'Typed words.' })
  expect([...files.values()].join()).toContain('Typed words.')
  expect([...files.values()].join()).not.toContain('/talk-back end')
})

const PW_DUMP = JSON.stringify([
  { id: 118, info: { props: { 'media.class': 'Audio/Source', 'node.name': 'mic.jack', 'node.nick': 'Stereo Microphone' } } },
  { id: 112, info: { props: { 'media.class': 'Audio/Source', 'node.name': 'mic.built-in', 'node.nick': 'Digital Microphone' } } },
])

// A session-start harness with a store and a pw-dump to answer from.
const runs: { argv?: string[]; init?: { env?: Record<string, string> } }[] = []
function micHarness(on: Parameters<Parameters<typeof test>[1]>[1], store: Map<string, unknown>, pwDumpFails = false) {
  const opened: { env?: Record<string, string> }[] = []
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => { store.set(e.key, e.value); return { value: undefined } })
  on('store.delete', (_, e) => { store.delete(e.key); return { value: undefined } })
  on('process.run', (_, e) => {
    const run = e as { argv?: string[]; init?: { env?: Record<string, string> } }
    runs.push(run)
    if (pwDumpFails && run.argv?.[0] === 'pw-dump') throw new Error('no pipewire')
    const mic = run.argv?.[0] === 'bun' ? '{"peakDb":-35,"rmsDb":-48,"verdict":"quiet"}\n' : PW_DUMP
    return { value: { exitCode: 0, stdout: mic, stderr: '' } }
  })
  on('process.open', (_, e) => { opened.push(e as { env?: Record<string, string> }); return { value: {} } })
  on('fs.exists', () => ({ value: true }))
  on('process.read', () => new Promise<never>(() => {}))
  return opened
}

test('/talk-back mic lists the mics, and a pick is kept and used', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  const list = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'mic' })).text
  expect(list).toContain('1. Stereo Microphone')
  expect(list).toContain('0. Follow the system default ✓')

  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'mic 1' })).text).toContain('Stereo Microphone')
  expect(store.get('mic')).toBe('mic.jack')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'mic 9' })).text).toContain('There is no mic 9')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_MIC_TARGET: 'mic.jack' })
})

test('/talk-back voice lists the voices, and a pick is kept and used', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'voice' })).text).toContain('dylan ✓, ryan, sohee, eric')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'voice Sohee' })).text).toContain('speak as sohee')
  expect(store.get('voice')).toBe('sohee')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'voice bella' })).text).toContain('There is no voice bella')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_VOICE: 'sohee' })
})

test('/talk-back tone lists the tones, and a pick is kept and used', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  const list = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone' })).text
  expect(list).toContain('Personal: warm ✓, calm, gentle, quiet, bright, steady')
  expect(list).toContain('Work: brisk, focused, coach')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone Quiet' })).text).toContain('speak in the quiet tone')
  expect(store.get('tone')).toBe('quiet')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone' })).text).toContain('quiet ✓')
  const unknown = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'tone shouty' })).text
  expect(unknown).toContain('There is no tone shouty')
  expect(unknown).toContain('Work: brisk')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_INSTRUCTIONS: 'Speak softly and slowly, in a hushed, soothing tone.' })
})

test('/talk-back prompt lists the prompts, and a pick holds for the whole session', async ($, on) => {
  const store = new Map<string, unknown>()
  micHarness(on, store)
  on('prompt.compose', (_, e) => ({ sections: e.sections }))
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'prompt' })).text).toContain('Prompts: reflective ✓, original')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'prompt Original' })).text).toContain('use the original prompt')
  expect(store.get('prompt')).toBe('original')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'prompt loud' })).text).toContain('There is no prompt loud')

  const composed = async () => (await $.prompt.compose({ sections: [], promptModel: 'claude-opus-5-5', outputStyle: null, tools: [], traits: [], surfaces: [] })).sections.map(s => s.text).join()
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(await composed()).toContain('keep the\n  conversation going')
  await $.command.run({ command: 'talk-back', ...TYPED, args: 'prompt reflective' })
  expect(await composed()).toContain('keep the\n  conversation going') // a switch waits for the next session
})

test('/talk-back ramble shows and sets ramble mode', async ($, on) => {
  const store = new Map<string, unknown>()
  micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'ramble' })).text).toContain('Ramble mode is on.')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'ramble OFF' })).text).toContain('Ramble mode is off.')
  expect(store.get('ramble')).toBe('off')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'ramble' })).text).toContain('Ramble mode is off.')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'ramble maybe' })).text).toContain('There is no ramble setting maybe')
})

test('/talk-back record shows and sets recording, and the helper gets it', async ($, on) => {
  const store = new Map<string, unknown>()
  const opened = micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record' })).text).toContain('Recording is off')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record on' })).text).toContain('Recording is on.')
  expect(store.get('record')).toBe('on')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'record maybe' })).text).toContain('There is no record setting maybe')
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_RECORD: 'true' })
})

for (const setting of ['on', 'off']) {
  test(`with ramble mode ${setting}, the band ${setting === 'on' ? 'shows' : "doesn't show"} a ramble`, async ($, on) => {
    const store = new Map<string, unknown>()
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
    on('env.get', () => ({ value: '/home/paul' }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('store.get', (_, e) => ({ value: store.get(e.key) }))
    on('store.set', (_, e) => { store.set(e.key, e.value); return { value: undefined } })
    on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
    on('process.open', () => ({ value: {} }))
    on('fs.exists', () => ({ value: true }))
    const lines = ['{"type":"ready"}', '{"type":"interrupted"}', '{"type":"segment","text":"I\'m going to ramble."}']
    let fed = () => {}
    const isFed = new Promise<void>(resolve => { fed = resolve })
    on('process.read', () => lines.length
      ? { value: { stream: 'stdout', text: `${lines.shift()}\n` } }
      : (fed(), new Promise<never>(() => {})))
    on('process.send', () => ({ value: undefined }))
    on('prompt.submit', () => ({ text: '' }))
    on('fs.stat', () => ({ deny: 'fs.stat failed: ENOENT' }))
    on('fs.write', () => ({ value: undefined }))
    const statuses: string[] = []
    on('state.set', (_, e, next) => { statuses.push(JSON.stringify(e)); return next(e) })

    await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
    await $.command.run({ command: 'talk-back', ...TYPED, args: `ramble ${setting}` })
    await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
    await isFed
    await new Promise(r => setTimeout(r, 50)) // the last line's handling settles
    expect(statuses.some(st => st.includes('isRambling'))).toBe(setting === 'on')
  })
}

test('an unplugged mic falls back to the system default, with a toast', async ($, on) => {
  const store = new Map<string, unknown>([['mic', 'usb.headset']])
  const opened = micHarness(on, store)
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(String((e as { text?: string }).text ?? JSON.stringify(e))); return { value: undefined } })
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({})
  expect(toasts.join()).toContain("isn't plugged in")
})

test('/talk-back mic test records through the chosen mic and toasts the verdict', async ($, on) => {
  const store = new Map<string, unknown>([['mic', 'mic.jack']])
  micHarness(on, store)
  const toasts: string[] = []
  on('ui.toast', (_, e) => { toasts.push(String((e as { text?: string }).text ?? JSON.stringify(e))); return { value: undefined } })
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  const reply = (await $.command.run({ command: 'talk-back', ...TYPED, args: 'mic test' })).text
  expect(reply).toContain('Recording for 4 seconds')
  await new Promise(r => setTimeout(r, 50))
  const test = runs.find(r => r.argv?.[0] === 'bun')
  expect(test?.init?.env).toEqual({ TALKBACK_MIC_TARGET: 'mic.jack' })
  expect(toasts.join()).toContain('peak -35 dBFS')
  expect(toasts.join()).toContain('wpctl set-volume')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'mic test' })).text).toContain('holding the mic')
})

test('/talk-back test speaks a sample of the size asked with the chosen voice and tone', async ($, on) => {
  const store = new Map<string, unknown>([['voice', 'sohee'], ['tone', 'quiet']])
  micHarness(on, store)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })

  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'test long' })).text).toContain('long sample')
  await new Promise(r => setTimeout(r, 50))
  const test = runs.find(r => r.argv?.[1]?.endsWith('helper/voiceTest.ts'))
  expect(test?.argv?.[2]).toBe('long')
  expect(test?.init?.env).toEqual({ TALKBACK_VOICE: 'sohee', TALKBACK_INSTRUCTIONS: 'Speak softly and slowly, in a hushed, soothing tone.' })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'test' })).text).toContain('short sample')
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'test huge' })).text).toContain('no huge test')

  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: 'test' })).text).toContain('conversation is running')
})

test('the first /talk-back installs the helper packages and makes ./.conversations', async ($, on) => {
  const ran: string[][] = []
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('fs.exists', () => ({ value: ran.some(a => a[1] === 'install') }))
  on('process.run', (_, e) => { ran.push([...e.argv]); return { value: { exitCode: 0, stdout: '', stderr: '' } } })
  let opened = false
  on('process.open', () => { opened = true; return { value: {} } })
  on('process.read', () => new Promise<never>(() => {}))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'talk-back', ...TYPED, args: '' })).text).toContain('first run')
  for (let i = 0; i < 50 && !opened; i++) await new Promise(r => setTimeout(r, 10))
  expect(ran).toContainEqual(['mkdir', '-p', '/home/paul/Projects/.conversations'])
  expect(ran).toContainEqual(['bun', 'install', '--frozen-lockfile'])
  expect(opened).toBe(true)
})

test("during a session the main loop's text is said as it streams, unchanged", async ($, on) => {
  const said: string[] = []
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('fs.exists', () => ({ value: true }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('process.read', () => new Promise<never>(() => {}))
  on('process.send', (_, e) => { said.push(e.text); return { value: undefined } })
  const CHUNKS = [
    { kind: 'thinking', index: 0, text: 'Hmm. ' },
    { kind: 'text', index: 1, text: 'Hello. ' },
    { kind: 'text', index: 1, text: 'How are' },
  ] as const
  on('turn.step', async function* (_, e) {
    yield* CHUNKS
    return { turnId: e.turnId, index: e.index, answer: 'Hello. How are', toolUses: [] } as never
  })
  const step = async (agentId?: string) => {
    const got: unknown[] = []
    const stream = $.turn.step({ turnId: 't1', index: 0, model: 'opus', messageCount: 1, agentId })
    let r
    while (!(r = await stream.next()).done) got.push(r.value)
    expect(got).toEqual([...CHUNKS])
    expect(r.value).toEqual({ turnId: 't1', index: 0, answer: 'Hello. How are', toolUses: [] }) // the step's result
  }

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await step() // no session: nothing said
  expect(said).toEqual([])
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  await step()
  await step('a1') // a subagent's step is not said
  expect(said.map(l => JSON.parse(l))).toEqual([
    { type: 'say', text: 'Hello. ' }, { type: 'say', text: 'How are' },
  ])
})

test("when the mics can't be listed, the chosen mic is still tried", async ($, on) => {
  const opened = micHarness(on, new Map<string, unknown>([['mic', 'usb.headset']]), true)
  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'talk-back', ...TYPED, args: '' })
  expect(opened.at(-1)?.env).toEqual({ TALKBACK_MIC_TARGET: 'usb.headset' })
})
