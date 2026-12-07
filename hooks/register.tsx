import type { Register } from 'claude-code'
import { encodeLine } from './lib/protocol.ts'

export const register: Register = on => {
  on('session.start', ($, e, next) => {
    $.ui.log(`talk-back loaded ${encodeLine({ type: 'listen' }).trim()}`, { to: 'debug' })
    return next(e)
  })
}
