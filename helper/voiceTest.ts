import { loadConfig } from './config.ts'
import { FIRST_BLOCK_SENTENCES, Speaker } from './speaker.ts'
import { splitSentences } from './speechText.ts'

// A reply from a past conversation, made general: seven sentences, ending on a question.
const SAMPLE = "That makes complete sense. You're waiting until you have an airtight case, and by then the frustration has built up. But you're allowed to raise something while it's still just a hunch. Framing it as a question helps a lot, like \"something's bugging me about this, can I think out loud with you?\" That invites the other person to help you work it out, instead of you having to defend a position. Jotting the feeling down first, even messily, can make it a bit clearer before you bring it up. Does raising it as a question rather than an argument feel doable to you?"

// Speaks SAMPLE with the session's voice and tone, as a reply arrives: the
// first block, then the rest written while it plays.
const speaker = new Speaker(loadConfig())
const sentences = splitSentences(SAMPLE)
speaker.add(`${sentences.slice(0, FIRST_BLOCK_SENTENCES).join(' ')} `, () => {})
await Bun.sleep(100)
await speaker.end(sentences.slice(FIRST_BLOCK_SENTENCES).join(' '), () => {})
