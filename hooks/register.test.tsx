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

test('/journal is registered, and the tool guard is off while idle', async ($, on) => {
  const commands: string[] = []
  on('command.register', (_, e) => { commands.push(e.name); return { value: { command: e.name } } })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/home/paul/Journal', surface: 'terminal', isInteractive: true })
  expect(commands).toContain('journal')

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

test('while a session runs, Claude may only read ~/Journal', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('process.read', () => new Promise<never>(() => {})) // the helper says nothing
  on('tool.call', () => ({ result: {} }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  expect((await $.command.run({ command: 'journal', ...TYPED, args: '' })).text).toContain('/home/paul/Journal')

  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toContain('~/Journal')
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/.ssh/id_ed25519' })).deny).toBeDefined()
  expect((await $.tool.call({ tool: 'Read', file_path: '/home/paul/Journal/a.md' })).deny).toBeUndefined()
})

test('when the helper stream fails, the session ends and the guard lifts', async ($, on) => {
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  let fail = (_: Error) => {}
  on('process.open', () => ({ value: {} }))
  on('process.read', () => new Promise<never>((_, reject) => { fail = reject }))
  on('tool.call', () => ({ result: {} }))
  let ended = () => {}
  const isEnded = new Promise<void>(resolve => { ended = resolve })
  on('state.set', (_, e, next) => {
    if (JSON.stringify(e).includes('helper stopped')) ended() // onHelperExit's status
    return next(e)
  })

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'journal', ...TYPED, args: '' })
  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toBeDefined()

  fail(new Error('stream lost'))
  await isEnded
  expect((await $.tool.call({ tool: 'Bash', command: 'ls' })).deny).toBeUndefined()
})

for (const listed of ['end_journal_session', 'mcp__talk-back__end_journal_session']) {
  test(`the end tool saves at tool.call, with no permission check, listed as ${listed}`, async ($, on) => {
    const files = new Map<string, string>()
    let checks = 0
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('tool.register', () => ({ value: { tool: listed } }))
    on('env.get', () => ({ value: '/home/paul' }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('process.open', () => ({ value: {} }))
    on('process.read', () => new Promise<never>(() => {}))
    on('fs.stat', (_, e) => files.has(e.path)
      ? { value: { kind: 'file', size: 0, mtimeMs: 0, isLink: false } }
      : { deny: `fs.stat failed: ENOENT` })
    on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
    on('fs.rename', (_, e) => { files.set(e.to, files.get(e.from)!); files.delete(e.from); return { value: undefined } })
    on('tool.check', () => { checks++; return { decision: 'deny' } })
    on('tool.call', () => ({ result: 'core ran it' }))

    await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
    await $.command.run({ command: 'journal', ...TYPED, args: '' })
    // The types spell only the mcp__ name; the engine may list it bare.
    const ran = await $.tool.call({ tool: listed as `mcp__talk-back__${string}`, title: 'Calm', summary: 'You talked.', tags: ['mood/calm'] })
    expect(checks).toBe(0) // answered ahead of the permission check
    const path = [...files.keys()][0]!
    expect(path).toMatch(/^\/home\/paul\/Journal\/\d{4}-\d\d-\d\d \d{4} Calm\.md$/)
    expect(files.get(path)).toContain('# Calm')
    expect(ran.result).toBe(`Saved to ${path}. Now say a one-sentence goodbye.`)
  })
}

test('a slash command is not written into the entry', async ($, on) => {
  const files = new Map<string, string>()
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__talk-back__${e.name}` } }))
  on('env.get', () => ({ value: '/home/paul' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.open', () => ({ value: {} }))
  on('process.read', () => new Promise<never>(() => {}))
  on('fs.stat', () => ({ deny: 'fs.stat failed: ENOENT' }))
  on('fs.write', (_, e) => { files.set(e.path, e.text); return { value: undefined } })
  on('prompt.submit', () => ({ text: '' }))

  await $.session.start({ cwd: '/home/paul/Projects', surface: 'terminal', isInteractive: true })
  await $.command.run({ command: 'journal', ...TYPED, args: '' })
  const typed = { wait: false, origin: { kind: 'composer' } } as const
  await $.prompt.submit({ ...typed, text: '/journal end', command: { name: 'journal', args: 'end' } })
  await $.prompt.submit({ ...typed, text: 'Typed words.' })
  expect([...files.values()].join()).toContain('Typed words.')
  expect([...files.values()].join()).not.toContain('/journal end')
})
