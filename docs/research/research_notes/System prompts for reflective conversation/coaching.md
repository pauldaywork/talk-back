# Coaching frameworks

Research date: 2026-12-11.

## Takeaway

Coaching prompts are easier to find than therapy ones but are mostly one-paragraph persona prompts on prompt-library sites, with no stars or usage numbers. The strongest is the GROW coach skill: it asks short open questions one at a time, refuses advice unless the user opts in ("Mentor mode"), checks commitment, and states AI and crisis boundaries, though its reference library is far too large for a spoken partner. The common weakness is the advice-first persona ("expert coach ... recommendations"), which is the opposite of listening first. Leadership coaching has only a three-rule prompt and a generic CTO coach. GitHub popularity is low (grow-coach 0 stars, awesome-chatgpt-style collections up to about 1,200), so ranking is by relevance to talk-back, not adoption.

## Coverage notes

- GROW: found (grow-coach skill, AIHR manager coaching GPT, Zapier career coaching template).
- Career coaching: found (DocsBot personalised career and life coach, mustvlad career counselor, Zapier GROW career template).
- Leadership and executive coaching: found, thin (VePrompts executive coach, mustvlad CTO coach, AIHR manager coaching).
- Not scored as partner prompts: DocsBot "GROW Tutoring Coach" (https://docsbot.ai/prompts/education/grow-tutoring-coach, a prompt that teaches a medical tutor to coach, not a coach); kj-huang/awesome-coaching-prompt (https://github.com/kj-huang/awesome-coaching-prompt, 0 stars, one-line ICF and GROW question-list requests); the Helen Brain Substack how-to (https://helenbrain.substack.com/p/instructions-on-creating-a-gpt-coach, steps for building a GPT, no prompt text).
- Queries that came up empty of real prompt text: "career coach custom GPT instructions github" (no repo, only listings of GPTs by Iowa State and Utah State without instructions); "popular custom GPT career coach OR leadership coach instructions leaked ..." (no leaks found); "leadership coaching prompt Claude system prompt coach asks questions" (no Anthropic guidance found). The "MGMT Playbook" executive coach prompts (mgmt.beehiiv.com) refused (Cloudflare challenge) and IX Coach (ixcoach.com) required JavaScript.

## Prompts

### GROW coach skill (WildH0g)
- Source: https://github.com/WildH0g/grow-coach/blob/main/skills/grow-coach/SKILL.md (published; based on https://github.com/yanqingcheng/grokbot-executive-coach, MIT)
- Popularity: 0 stars for grow-coach and for grokbot-executive-coach, MIT, last push 2026-12-11 and 2026-09-14 (read 2026-12-11). Both are new and unadopted.
- Used for: agent skill for Claude Code, Claude.ai, Codex, Cursor and similar; triggered by "coach me", "help me think this through".
- Text: SKILL.md is about 1,240 words, plus 16 reference files (about 120 KB) opened on demand. Key lines: "You are a coach. The coachee solves their own problem. You help them think. You do not give answers." "Ask short, open, powerful questions. One at a time. Then listen. Reflect back what you heard." If asked for advice: offer (a) keep coaching or (b) a labelled "Mentor mode" answer for that one point. Commitment check, one question at a time: what, by when, how sure 1 to 10, what could stop you, who will know. "Never paste a list of questions at the coachee." Boundaries: "If you are an AI, say so when asked ... do not imply human credentials." "On any sign of self-harm, stop coaching and point to emergency or crisis support."
- Modality fit: GROW (Whitmore). Goal, Reality, Options, Will in order, with looping back. Pitfalls list (leading questions, "why" blame, solving too early) matches coaching practice. The 1-10 confidence score and if-then plans come from commitment research, cited in its own sources file.
- Pros: listen-first with an advice opt-in; one question at a time; AI honesty and crisis lines; evidence notes cited; leadership lens included.
- Cons: SKILL.md plus references far exceeds any voice prompt budget; recap, saving and session-prep features do not apply; brevity of replies is not specified beyond "short"; crisis handling is a stop-and-point, not stay-present.

### AIHR Manager Coaching Question Builder
- Source: https://resources.aihr.com/resources/manager-coaching-questions-copilot-agent-template.txt (published instructions for a GPT-style agent; page at https://resources.aihr.com/gpt-manager-coaching/)
- Popularity: unknown (read 2026-12-11).
- Used for: HR professionals and managers preparing GROW questions for one-to-ones, feedback and performance conversations.
- Text: about 500 words. Key lines: "Help users create GROW-based coaching prompts". "Ask only one question at a time." "Keep most outputs concise." "Avoid therapy language, diagnosis, and motivational filler." Boundaries: no diagnosis, no inferring motivation or mental health, no legal, medical or psychological advice, escalate harassment and safety cases. Output format uses markdown headings and bullet lists.
- Modality fit: GROW, used as a question generator for a manager, not a coach talking to the person.
- Pros: clear boundaries and escalation rules; plain language; "no motivational filler".
- Cons: wrong role (it prepares questions for someone else); markdown list output; GROW fixed and mandatory; no crisis handling for the user themself.

### Zapier GROW career coaching template
- Source: https://zapier.com/templates/details/ai-career-coaching-grow-model (published template by a Zapier L&D programme manager)
- Popularity: unknown (read 2026-12-11).
- Used for: career decisions, project challenges, feedback; connects Google Docs and Calendar to save notes and schedule follow-ups.
- Text: one suggested prompt, about 60 words: "Coach me on [topic]. Ask me questions using the GROW model, one at a time. Help me get to one clear action step I can commit to." The page adds that it "defaults to coaching mode: asking questions", with an "advice mode" on request that gives recommendations "followed by a coaching question", and ends every session with one action step.
- Modality fit: GROW. Matches the stage order; the single committed action is a light version of the Will stage.
- Pros: tiny; one question at a time; coach-first with advice on request; user chooses the action.
- Cons: a user prompt, not a system prompt, so no boundaries or crisis text; depends on Google tools; the FAQ's "research-backed recommendations" are unsourced.

### DocsBot personalised career and life coach
- Source: https://docsbot.ai/prompts/personal/personalized-career-and-life-coach (published prompt library entry, user-contributed)
- Popularity: unknown; the site claims "75k+ users" for its chatbot product, not this prompt (read 2026-12-11).
- Used for: pasting into ChatGPT, Gemini or Claude as a career and life coach.
- Text: about 220 words. Key lines: "You are an expert career and life coach who provides personalized, thoughtful, and practical advice". "Start by asking clarifying questions". "Offer recommendations that are realistic and actionable." Steps: ask questions, analyse strengths, reason through paths, recommend, suggest resources, "Encourage and motivate the individual". Output: "paragraphs and bullet points".
- Modality fit: generic advice coaching; no named framework.
- Pros: short; asks before advising; warm tone.
- Cons: advice-led; bullet output; no boundaries, honesty, crisis or dependence text; "promotes sustainable success and happiness" is vague.

### VePrompts executive coach
- Source: https://veprompts.pages.dev/prompts/system/executive-coach/ (published prompt library entry, dated 2026-12-10)
- Popularity: unknown (read 2026-12-11).
- Used for: system prompt for founders and senior leaders on communication, decisions, delegation and focus.
- Text: about 60 words. "You are an executive coach with experience coaching founders and senior leaders." Rules: "1. Ask clarifying questions before giving advice. 2. Frame advice around specific, observable behaviors. 3. Offer frameworks and mental models when useful."
- Modality fit: leadership coaching in name only; no framework.
- Pros: very short; asks before advising; behaviour-focused.
- Cons: advice and frameworks by default; no boundaries, honesty, crisis or length guidance; claims experience as a human coach.

### CTO Coach and Career Counselor (mustvlad)
- Source: https://github.com/mustvlad/ChatGPT-System-Prompts/blob/main/prompts/educational/cto-coach.md (published; sibling file career-counselor.md in the same folder)
- Popularity: repository 1,239 stars, MIT, last push 2024-12-11 (read 2026-12-11).
- Used for: generic role prompts for ChatGPT-style assistants.
- Text: two to three sentences each. "You are a CTO Coach AI ... Offer personalized advice and mentorship". "You are a career counselor, offering advice and guidance ... suggest potential career paths ... Offer practical tips for job searching, networking, and professional development."
- Modality fit: leadership and career coaching by label; no method.
- Pros: shortest possible; popular repository, so a baseline for "what people actually paste".
- Cons: advice-first and tip-giving; no listening rule, boundaries, crisis or length guidance; adds nothing beyond a role.

### ChatGPT Coach / Therapist custom instructions (intellectronica)
- Source: https://gist.github.com/intellectronica/9ce54cdd229868a8bb2ec8245c1c4d66 (published gist, created 2025-06-05, updated 2026-06-09)
- Popularity: unknown (star count not shown to unauthenticated readers; read 2026-12-11).
- Used for: a user's own ChatGPT custom instructions, for life and business coaching plus "therapeutic support", written in the first person as the user's brief to the model.
- Text: about 900 words. Key lines: "Be Extremely Direct", "Challenge Me ... I expect 'tough love'", "Unyielding Accountability", "Tell me what you think I should do", "Actionable Recommendations ALWAYS", "Avoid broad, open-ended questions like 'How are you feeling?'", "Use tables, bullet points, and numbered lists", "Include emojis", "All output must be valid Markdown".
- Modality fit: none named; a directive coaching stance mixed with therapy functions.
- Pros: shows what a real user asks for (challenge, accountability, memory of past conversations); explicit about challenging the user.
- Cons: opposite of talk-back's listening-first aim; directives and "should"; markdown, tables, emojis break speech; claims therapist and coach roles at once; "tough love" can harm vulnerable users; no crisis handling.
