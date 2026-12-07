// Mirrors types/index.d.ts, which the engine needs self-contained.
export type JournalStatus =
  | { kind: 'idle' }
  | { kind: 'starting' }
  | { kind: 'listening' }
  | { kind: 'thinking' }
  | { kind: 'speaking' }
  | { kind: 'error'; message: string }
