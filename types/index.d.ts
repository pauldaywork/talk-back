export type ConversationStatus =
  | { kind: 'idle' }
  | { kind: 'starting'; text?: string } // text: the helper's progress, once it has some
  | { kind: 'listening'; isRambling?: boolean } // isRambling: no reply until "I'm done"
  | { kind: 'thinking' }
  | { kind: 'speaking' }
  | { kind: 'error'; message: string }

declare module 'claude-code' {
  interface PluginState {
    'talk-back': { status: ConversationStatus }
  }
}
