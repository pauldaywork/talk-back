// Mirrors types/index.d.ts, which the engine needs self-contained.
export type ConversationStatus =
  | { kind: 'idle' }
  | { kind: 'starting'; text?: string } // text: the helper's progress, once it has some
  | { kind: 'listening' }
  | { kind: 'thinking' }
  | { kind: 'speaking' }
  | { kind: 'error'; message: string }
