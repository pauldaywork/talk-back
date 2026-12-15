import { loadConfig } from './config.ts'
import { Speaker } from './speaker.ts'

// Replies from past conversations, made general.
const RAISE_EARLY = "That's a real insight, and it connects a lot of things. When you avoid a disagreement, you end up carrying it alone, and that's exactly what feeds the worry. Raising it early, while it's still small, might actually be the kinder way of caring. It doesn't need to be a big debate either. Something like \"I've got a worry about this, can we find twenty minutes this week?\" lets the other person choose the time. And you don't need to win, just get it out of your head and into a shared space."
const WRITE_IT_DOWN = "Writing it down in the moment can help too, so you're not carrying the feeling all day. Then at the end of the day you can sort through it. Some things will fade on their own, and some will turn into something clear enough to bring up. You can practise this now, with small things, before anything big comes along. What makes those conversations hardest for you, the moment of raising it, or what happens once you're in it?"

export const SAMPLES: Record<string, string> = {
  short: "That makes complete sense. You're waiting until you have an airtight case, and by then the frustration has built up. But you're allowed to raise something while it's still just a hunch. Framing it as a question helps a lot, like \"something's bugging me about this, can I think out loud with you?\" That invites the other person to help you work it out, instead of you having to defend a position. Jotting the feeling down first, even messily, can make it a bit clearer before you bring it up. Does raising it as a question rather than an argument feel doable to you?",
  medium: [RAISE_EARLY, WRITE_IT_DOWN].join('\n\n'),
  long: [
    "That makes a lot of sense. It sounds like underneath the worry is a feeling that the outcome rests on you. If someone steers things the wrong way, you're the one who has to stay late to rescue it. That's a heavy load to carry, and of course it turns into watching everyone closely. When others don't share your excitement, it isn't just annoying, it drains your energy and leaves you feeling alone with it.",
    "I don't think the answer is caring less. Maybe there are two parts here. One is where you put your energy, finding places and people whose purpose lines up with yours, so you're not always pushing against the current. The other is how you hold it, caring deeply without being the lone guardian of every decision. Even in a good place, people will make choices you disagree with, and that's okay.",
    RAISE_EARLY,
    WRITE_IT_DOWN,
    "And none of this has to be worked out all at once. Talking it through out loud is part of the process. The useful bits come out of it, they just don't arrive first. Belonging, anywhere, tends to grow from showing up to the same small thing again and again, more than from finding the perfect place. When you picture a place where all this feels easier, who's there with you, and what are you doing together?",
  ].join('\n\n'),
}

// Speaks a sample (short, medium or long; argv[2]) with the session's voice and
// tone, as a reply arrives: a few words at a time, about as fast as Claude writes.
if (import.meta.main) {
  const speaker = new Speaker(loadConfig())
  const words = SAMPLES[process.argv[2] ?? 'short']!.split(/(?<=\s)/)
  for (let i = 0; i < words.length; i += 4) {
    speaker.add(words.slice(i, i + 4).join(''), () => {})
    await Bun.sleep(80)
  }
  await speaker.end('', () => {})
}
