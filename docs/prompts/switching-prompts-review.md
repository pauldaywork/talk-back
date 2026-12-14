# Review: a `/talk-back prompt` command to switch system prompts

> Built on 2026-12-14 with the "next conversation only" choice: the prompt
> is fixed when `/talk-back` starts. The prompts are `reflective` (the
> default) and `original`, in `CONVERSATION_PROMPTS`.

**Verdict: easy.** About 20 lines of code plus one test. The command
can copy the pattern `/talk-back tone` already uses.

## What exists today

- `CONVERSATION_SYSTEM_PROMPT` (`hooks/lib/prompts.ts`) is one constant.
- The `prompt.compose` handler in `hooks/register.tsx` adds it as a section
  while a conversation is running. It checks `session?.isActive` on every
  compose, so it runs on every turn, not once per session.
- `/talk-back voice`, `tone` and `ramble` are handled by `chooseVoice`,
  `chooseTone` and `chooseRamble` in `hooks/settings.ts`. Each one lists
  the choices with a ✓ on the current one, or saves the pick with
  `$.store.set`, which keeps it across sessions.

## Recommended design: named prompts in code

1. **`hooks/lib/prompts.ts`**: replace the single constant with a record,
   `CONVERSATION_PROMPTS = { current: …, v1: … }`, and move the v1 text out
   of `docs/prompts/` into it. The names are up to you, for example
   `reflective` and `friend`.
2. **`hooks/settings.ts`**: add `choosePrompt($, pick)`, a near copy of
   `chooseTone`, using store key `prompt` and defaulting to `current`. Add
   `conversationPrompt($)`, which returns the chosen text and falls back to
   the default when the stored name no longer exists.
3. **`hooks/register.tsx`**: add `if (verb === 'prompt') …` next to `tone`,
   use `text: await conversationPrompt($)` in `prompt.compose`, and add
   `prompt [name]` to the command's description and `argumentHint`.
4. **`hooks/register.test.tsx`**: add one test modelled on the tone test:
   list, pick, ✓ on the pick, unknown name, and a check that the composed
   section holds the picked text.

## Open choice: when a switch takes effect

Voice and tone are passed to the helper when it starts, so they say "takes
effect at the next /talk-back". A prompt is read on every compose, so a
switch could apply **on the next turn of a running conversation**.

- **Mid-conversation (simplest; recommended for quick testing).** You can
  say the same thing twice under two prompts. The catch: the earlier replies
  in the history still carry the old prompt's style, and the model tends to
  copy them, so differences show more weakly. The first turn after a switch
  is also slower, because the prompt cache has to be rebuilt.
- **Next conversation only (fairer comparison).** This needs the prompt
  captured when the session starts. It's a few more lines, and it matches
  how voice and tone behave.

## Worth adding for testing: record which prompt was used

When you compare prompts later, you'll want to know which prompt each saved
conversation ran under. The cheapest way is a `prompt/<name>` tag added to
the entry's tags when it is saved. That's a few lines in the save path in
`hooks/lib/session.ts` or `transcript.ts`. Without it, A/B results live
only in your memory.

## Alternative: prompts as files

The command could load `*.md` files from a folder, such as
`.conversations/prompts/`, so you could edit a prompt and try it without
touching code. That's better for heavy iteration on the wording, but it
costs file reading, error handling for missing or empty files, and a rule
for which folders it may read from. Start with prompts in code, and switch
to files only if you find yourself editing prompt text often.

## Not verified

- What `scope: 'session'` on a compose section means to the engine: whether
  a changed section is picked up at once or held for the session. I couldn't
  find its type docs locally. Check this with a quick manual test before
  relying on mid-conversation switching.
