export type JournalStatus =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'listening' }
  | { kind: 'thinking' }
  | { kind: 'speaking' }
  | { kind: 'error'; message: string }

declare module 'claude-code' {
  interface PluginState {
    'talk-back-journal': { status: JournalStatus }
  }
}
