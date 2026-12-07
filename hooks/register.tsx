import { atom, read, update } from 'claude-code'
import type { Child, EngineInterface, Register } from 'claude-code'

import type { JournalStatus } from '../types'
import { END_TOOL, isAllowedTool } from './lib/journalGuard.ts'
import { HEADER_SYSTEM_PROMPT, JOURNAL_SYSTEM_PROMPT, parseHeader } from './lib/prompts.ts'
import { encodeLine, parseHelperLine } from './lib/protocol.ts'
import { JournalSession } from './lib/session.ts'

const status = atom({ plugin: 'talk-back', key: 'status' } as const, { kind: 'idle' } as JournalStatus)

const LABEL: Record<JournalStatus['kind'], string> = {
  idle: '', starting: 'Starting voice services…', listening: '🎙 Listening',
  thinking: 'Thinking…', speaking: '🔊 Speaking', error: '⚠',
}

let session: JournalSession | undefined
let token: Child | undefined // the helper, held open on both pipes
let journalDir = ''
let cwd = ''

// The controller writes the entry on most calls: run them one at a time, in
// order, so a late write can't recreate a file saveHeader just renamed.
let queue: Promise<unknown> = Promise.resolve()
function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const done = queue.then(work)
  queue = done.catch(() => undefined)
  return done
}

async function startSession($: EngineInterface) {
  const s = new JournalSession({
    send: msg => { if (token) void $.process.send({ token, text: encodeLine(msg) }) },
    // asUser: the words are Paul's, not a message framed as the plugin's.
    submit: text => { void $.prompt.submit({ text, asUser: true }) },
    write: (path, content) => $.fs.write(path, content),
    rename: (from, to) => $.fs.rename(from, to),
    setStatus: st => { void update($, status, () => st) },
    now: () => new Date(),
  }, journalDir)
  session = s
  s.start()
  let opened: { token: Child }
  try {
    opened = await $.process.open({ argv: ['bun', `${$.plugin.root}/helper/main.ts`], cwd: $.plugin.root })
  } catch (err) {
    await inOrder(async () => {
      await s.onHelper({ type: 'error', message: `The voice helper did not start: ${String(err)}.` })
      await s.onHelperExit()
    })
    return
  }
  token = opened.token
  void (async () => {
    let rest = ''
    for (;;) {
      const piece = await $.process.read({ token: opened.token })
      if ('exit' in piece) { token = undefined; await inOrder(() => s.onHelperExit()); return }
      if (!('text' in piece)) continue
      if (piece.stream !== 'stdout') { $.ui.log(piece.text, { to: 'debug' }); continue }
      rest += piece.text
      const lines = rest.split('\n')
      rest = lines.pop()!
      for (const line of lines) {
        const msg = parseHelperLine(line)
        if (msg) await inOrder(() => s.onHelper(msg))
      }
    }
  })()
}

async function endNow($: EngineInterface) {
  const s = session
  if (!s?.isActive) return
  const reply = await $.model
    .complete({ model: 'haiku', system: HEADER_SYSTEM_PROMPT, prompt: s.transcriptText() })
    .catch(() => undefined)
  await inOrder(() => s.finish(parseHeader(reply?.isAnswered ? reply.text : '')))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    cwd = e.cwd
    journalDir = `${await $.env.get('HOME')}/Journal`
    await $.command.register({
      name: 'journal', description: 'Start a spoken journal session (/journal end saves and stops)',
      argumentHint: '[end]',
    })
    await $.tool.register({
      name: END_TOOL,
      description: 'Save and end the voice journal session. Call only after Paul agrees to save.',
      isDeferred: false,
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Under eight words.' },
          summary: { type: 'string', description: 'Two or three sentences, second person.' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Three to six; one mood/<word>.' },
        },
        required: ['title', 'summary', 'tags'],
      },
    })
    return started
  })

  on('command.run', { command: 'journal' }, async ($, e) => {
    if (e.args.trim() === 'end') {
      if (!session?.isActive) return { text: 'No journal session is running.' }
      await endNow($)
      return { text: 'Journal saved.' }
    }
    if (session?.isActive) return { text: 'A journal session is already running.' }
    await startSession($)
    return { text: `Journal session started. Entries go to ${journalDir}.` }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!session?.isActive) return composed
    return {
      sections: [...composed.sections, { id: 'talk-back:journal', text: JOURNAL_SYSTEM_PROMPT, scope: 'session' }],
    }
  })

  on('prompt.submit', async ($, e, next) => {
    const s = session
    if (s) await inOrder(() => s.onPrompt(e.text))
    return next(e)
  })

  on('tool.call', ($, e, next) => {
    if (!session?.isActive || isAllowedTool(e.tool, e, journalDir, cwd)) return next(e)
    return { deny: 'During a journal session Claude can only read ~/Journal.' }
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'talk-back: its guard failed.' }))

  on('tool.run', { tool: `mcp__talk-back__${END_TOOL}` }, async ($, e) => {
    const s = session
    if (!s?.isActive) return { deny: 'No journal session is running.' }
    const path = await inOrder(() => s.saveHeader(parseHeader(JSON.stringify(e))))
    return { result: { path }, content: [{ type: 'text', text: `Saved to ${path}. Now say a one-sentence goodbye.` }] }
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    const s = session
    if (s && !e.agentId && !e.isAborted) await inOrder(() => s.onAnswer(e.answer))
    return done
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const st = await read($, status)
    if (st.kind === 'idle') return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box>
        <Text>{st.kind === 'error' ? `⚠ ${st.message}` : LABEL[st.kind]} </Text>
        {st.kind === 'speaking' && (
          <Button key="stop" label="Stop" onPress={() => session?.stop()} />
        )}
        {session?.isActive && (
          <Button key="end" label="End & save" onPress={() => endNow($)} />
        )}
      </Box>
    )
  })
}
