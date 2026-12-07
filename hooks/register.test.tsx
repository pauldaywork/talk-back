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
