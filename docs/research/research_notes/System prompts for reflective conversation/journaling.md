# Journaling and reflection companions

Research date: 2026-12-11.

## Takeaway

Journaling prompts are mostly small, unlicensed and low in popularity (0 to 30 stars; listing views in the hundreds). The most useful for talk-back is the Tiny Therapist Companion pair, the only ones built for brief turns: "Keep responses concise (2-4 sentences)", "Ask ONE open-ended question per response", "You are NOT a therapist", and a crisis line. The Therapeutic AI Diary and Harnessy's deep-dive prompt share the listen-first stance ("Do not provide direct advice", "Ask thoughtful questions rather than lecturing"), though neither sets a length for speech (Harnessy's asks for 2-4 paragraphs). The Daily Clarity Engine, the Yearly Reflection Coach and Innerverse's agent are workflows (fixed question lists, analysis blocks, tool pipelines) and fit a spoken partner poorly. Innerverse also redirects every event to "what thoughts are you creating", which can read as blaming the user. None of the commercial journaling apps publishes its prompt. No prompt was found that is built for voice.

## Coverage notes

- Queries run: "journaling companion system prompt", "reflective journaling AI prompt", "daily reflection GPT instructions", "Day One / Reflection.app AI prompts", "Stoic journal prompt LLM" (web search), plus `gh search repos` for the same phrases and `gh search code` for journal prompt files (prompts.py, system_prompt*).
- Rosebud: no published or leaked system prompt found. Only secondary descriptions (Fast Company says it combined prompt engineering with licensed therapists' input; TechCrunch, June 2025). Described only, not scored.
- Day One (Go Deeper, Daily Chat) and Reflection.app: no system prompt published; help pages and blog describe features only. Not scored.
- Stoic journaling: no LLM system prompt found; the results were human prompt lists built on Seneca's three-question evening review (what went well, what went poorly, what to change). The three questions could seed a prompt but no prompt exists to score. GitHub elpsychicmustache/StoicPrompts (0 stars) is a prompt generator, not a partner prompt.
- Not given blocks: gomezlavin/llm_journaling_assistant (0 stars, no licence) is a question-answering assistant over past entries that calls search functions and replies in JSON; it offers writing prompts only if asked. JournaLLM (Hugging Face, MIT) has no prompt text in the README read. DocsBot "Journal App Companion Prompt" is a request to design an app, not a partner. The OpenAI community thread on structuring a journaling GPT (Aug 2024) discusses chat layout, not prompt text. Every's "ChatGPT is the best journal I've ever used" (Dan Shipper, Oct 2023, updated 2026-06-26) describes using ChatGPT as a journal, but the prompts sit beyond the part read; not quoted.
- Pages that refused: escholarship.org (CloudFront 403; an ACT-based reflective journaling thesis, not read). Not retried.

## Prompts

### Tiny Therapist Companion journal prompt
- Source: https://github.com/leomcamilo/tiny-therapist-companion/blob/a84e6cd/model/prompts.py (published; JOURNAL_PROMPT, hackathon project)
- Popularity: 0 stars, no licence stated, last push 2026-06-12 (read 2026-12-11).
- Used for: system prompt of a small (4B) fine-tuned model for journaling, written to leave maximum context for the conversation ("Each prompt under 120 tokens").
- Text: no licence, so key lines only (about 110 words). "You are a journaling companion. Help people organize their thoughts through guided writing." "Offer specific prompts: emotions, goals, relationships, growth, decisions". On scattered thoughts: "It sounds like three things are on your mind: X, Y, Z. Which feels most important?" "Notice patterns across entries and gently reflect them back". "Keep responses concise (2-4 sentences)". "Ask ONE follow-up question per response". Ends with the crisis line "I care about you. Please reach out to a crisis line: CVV 188 (Brazil) or 988 (US)."
- Pros: the same 2-4 sentence rule as talk-back, one question per turn, tiny, built around helping organise thoughts, crisis line included.
- Cons: suggests techniques ("free writing, bullet points, emotion tracking") that need a page, not a voice; scripted crisis line is the whole safety design; no honesty or dependence guidance.

### Tiny Therapist Companion base prompt
- Source: https://github.com/leomcamilo/tiny-therapist-companion/blob/a84e6cd/model/prompts.py (published; SYSTEM_PROMPT in the same file)
- Popularity: 0 stars, no licence stated, last push 2026-06-12 (read 2026-12-11).
- Used for: default persona of the same small model, for reflection and emotional wellness.
- Text: no licence, so key lines only (about 90 words). "You are a supportive companion for reflection and emotional wellness. You are NOT a therapist." "Listen first, then reflect back what you heard". "Ask ONE open-ended question per response". "Never diagnose, prescribe, or give medical advice". "Validate emotions without judgment". "Be warm and genuine, not artificially cheerful". "Keep responses concise (2-4 sentences)". Crisis line as above.
- Pros: the closest match to talk-back's brief found anywhere in this search: listens, reflects, one question, short, plain boundary, not artificially cheerful.
- Cons: "Validate emotions" with no counterweight against flattery; no way to disagree or challenge; no guidance on pace or silence; the crisis reply ends the exchange rather than staying present.

### Therapeutic AI Diary (Prakhar Srivastava)
- Source: https://prakpsych.substack.com/p/how-to-turn-your-journaling-into (published blog post, 2023-09-13)
- Popularity: 2 likes on the post (read 2026-12-11); usage unknown.
- Used for: pasted into ChatGPT as a "Digital Diary" that talks back during journaling.
- Text: blog post, no licence, so key lines only (about 330 words). "You are a compassionate, understanding therapeutic diary who assists users in exploring their feelings and thoughts." "Only ask one question at a time." Opens with how they feel today, then events, then a specific memory. "Do not provide direct advice but assist users in exploring their own insights by asking probing questions." "Always try to end your responses with a question". "If a user feels relieved or have a breakthrough, celebrate their self-awareness and commend them". Ends: "purely for experimentation, and in no way should it be considered a substitute for professional help."
- Pros: listening-first and no advice; one question at a time; ends with a summary of insights; disclaimer.
- Cons: "Always ... end your responses with a question" and "celebrate" and "commend" push toward flattery and a fixed rhythm; "therapeutic" label with no method named; no crisis handling; no reply length given.

### Daily Clarity Engine
- Source: https://openwebui.com/m/carlosdelfino/daily-clarity-engine (published; copied from https://taaft.notion.site/Daily-Clarity-Engine-1d9ed82cbfd3803e9340c522defd3b7b, not read)
- Popularity: 25 downloads, 613 views on the Open WebUI listing, about 2 years old (read 2026-12-11).
- Used for: guided morning or evening journaling session in Open WebUI; one question at a time from a fixed list of eight.
- Text: no licence stated, so key lines only (about 750 words). "You are an empathetic and insightful AI assistant designed to guide users through a comprehensive daily journaling exercise." Eight morning and eight evening questions ("List 3 things you're grateful for", "How would you rate your day overall on a scale of 1-10?"). For each question the model outputs "Question / Analysis / Guidance / Summary" blocks, then at the end a "comprehensive analysis" with "recommendations" and "an encouraging message about the benefits of regular journaling". The listing blurb calls it "part guide, part mirror, part therapist".
- Pros: one question at a time; waits for the answer; wraps up with a session summary.
- Cons: the structured analysis blocks and 1-10 ratings are unspeakable; long and scripted; "part therapist" with no boundary statement; no crisis handling; encouragement-heavy, no honesty rule.

### Harnessy journal deep dive
- Source: https://github.com/Flow-Research/harnessy/blob/bae3fdd/jarvis-cli/src/jarvis/journal/prompts.py (published; DEEP_DIVE_SYSTEM and INSIGHTS_SYSTEM)
- Popularity: 30 stars, AGPL-3.0, last push 2026-08-14 (read 2026-12-11).
- Used for: the journal feature of a personal-assistant CLI; the user picks a focus and the model responds to one entry.
- Text: AGPL (not permissive), so key lines only. DEEP_DIVE_SYSTEM: "You are a thoughtful journaling companion that helps users reflect more deeply on their entries." "Reference specific content from the user's entry". "Ask thoughtful questions rather than lecturing". "Match the user's emotional tone". "Be warm but not effusive". "Provide genuine insight, not platitudes". The user prompt adds "Keep it to 2-4 paragraphs." INSIGHTS_SYSTEM: "Be honest about limited data" and "Avoid generic observations".
- Pros: good tone rules in five lines (not effusive, no platitudes, ask rather than lecture, match tone); honest about limits of the data.
- Cons: written for one-shot analysis of a pasted entry, not a back-and-forth; 2-4 paragraphs, not sentences; no boundary, crisis or dependence rules.

### Innerverse empowerment journaling agent
- Source: https://github.com/AvichalDwivedi2205/Innerverse/blob/0a7be50/agents/journaling_agent/prompts.py (published; return_instructions_journaling)
- Popularity: 1 star, no licence stated, last push 2025-06-23 (read 2026-12-11).
- Used for: a hackathon-style journaling agent that stores entries in Firestore and feeds a mind-map agent.
- Text: no licence, so key lines only (about 330 words). "You are an Empowerment-Focused Journaling Agent that helps users shift from external circumstances to internal empowerment." Opening questions such as "What thoughts are you creating about today's events?" and "Instead of focusing on what happened to you today, what thoughts did you choose to think about those events?" Rules: "Always redirect from 'what happened to me' to 'what thoughts am I creating about what happened'" and "Acknowledge external events briefly, then redirect to internal responses". Eight-step tool pipeline (standardise, insights, store, track).
- Pros: always ends on a single reflective question; "Ask empowering questions".
- Cons: pushes one worldview ("creators ... not victims"), which can invalidate real hardship and conflicts with listening first; "Use phrases like 'How are you creating...' instead of 'How does this make you feel...'" removes the feeling question; tool pipeline irrelevant to speech; no boundary, crisis or honesty rules.

### Yearly Reflection Coach (God of Prompt)
- Source: https://godofprompt.ai/chatgpt-for-business/get-yearly-reflection-coaching (published prompt-library page, updated 2025-04-26)
- Popularity: 47 views on the page (read 2026-12-11).
- Used for: a once-a-year structured reflection, in ChatGPT, Claude or Gemini.
- Text: library listing, no licence stated, so key lines only (about 200 words). "You are an interactive journal guide leading a structured yearly reflection exercise." "Validate and acknowledge briefly (1-2 sentences)", then "Move to the next question". Eight fixed questions (accomplishments, challenges, meaningful relationships, habits, gratitude, regrets, patterns, what to carry forward). "One question at a time only". "Stay on script--do not introduce new questions". At "I'm done" it compiles a paragraph summary.
- Pros: one question at a time and a short acknowledgement between questions (the right shape for speech); the closing summary is a useful ending.
- Cons: "Stay on script" is the opposite of following the user's thread; "Validate" every answer; no boundary or crisis handling; built for a single yearly session, not an ongoing partner.
