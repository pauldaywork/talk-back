# Research plan: system prompts for reflective conversation

Research date: 2026-12-11.

## Question

Which popular system prompts make an LLM a good partner for exploring mental
health, personal growth and professional growth? How is each used, and what are
its pros and cons for talk-back, a spoken journaling partner whose replies are
two to five short sentences read aloud?

## Criteria

Each prompt is scored 1 (weak), 2 (partial) or 3 (strong) on each criterion,
with one line of reasoning quoting the prompt where possible.

| ID | Criterion | 1 | 2 | 3 |
|---|---|---|---|---|
| C1 | Evidence behind the approach | No stated basis | Named method, no evidence for LLM use | Method with clinical/coaching evidence, or the prompt itself studied |
| C2 | Listening vs advising | Jumps to advice | Mixed, no rule | Reflects and asks first; advises when asked |
| C3 | Crisis and risk handling | None | Mentions crisis vaguely | Clear steps: recognise risk, stay present, point to human help |
| C4 | Avoids flattery and dependence | Encourages praise or reliance | Silent on it | Explicitly honest, challenges gently, points to other people and supports |
| C5 | Boundaries | Claims or implies therapist role | Silent | States it is not a therapist or clinician, without lecturing |
| C6 | Fit for short spoken replies | Long, list-heavy, markdown | Neutral | Built for brief, conversational turns |
| C7 | Length and complexity | Over ~1,500 words or many modes | 300–1,500 words | Under ~300 words and focused |

## Source quality

- Prefer primary sources: the prompt text itself (GitHub repo, store listing,
  published paper, vendor documentation) over blog summaries of it.
- Record the date each page was read. Prompts and store listings change, so
  a later reader must be able to tell what was checked and when.
- Label every prompt as published, leaked (with date and where) or described
  only. A prompt known only from a secondary description is never scored as if
  its text had been read.
- Verify numbers (stars, upvotes, uses) on the page itself. Write "unknown"
  rather than estimate.
- When sources disagree, or a claim rests on one source, say so in the notes.
- Stay within the question's scope: English-language prompts for personal and
  professional conversation. Leave out prompts for clinical tools used only by
  clinicians.

## Categories

## 1. Therapy-modality prompts
CBT, ACT, person-centred, motivational interviewing, solution-focused, IFS.
Queries: "CBT therapist system prompt", "motivational interviewing GPT prompt",
"IFS parts work ChatGPT prompt", "ACT therapy LLM prompt", "person-centred
counselling prompt LLM", "solution-focused brief therapy prompt".
Notes: therapy_modalities.md

## 2. Coaching frameworks
GROW, career and leadership coaching.
Queries: "GROW model coaching GPT prompt", "executive coach system prompt",
"career coach custom GPT instructions", "leadership coaching prompt Claude".
Notes: coaching.md

## 3. Journaling and reflection companions
Queries: "journaling companion system prompt", "reflective journaling AI
prompt", "daily reflection GPT instructions", "Day One / Reflection.app AI
prompts", "Stoic journal prompt LLM".
Notes: journaling.md

## 4. Public prompt collections
awesome-chatgpt-prompts, FlowGPT, Reddit, GitHub.
Queries: awesome-chatgpt-prompts entries for therapist, life coach, mental
health adviser; FlowGPT top therapy/coach prompts; r/ChatGPT, r/ChatGPTPro,
r/therapyGPT therapy prompt threads; GitHub search "therapist system prompt".
Popularity is recorded (stars, upvotes, uses) with the date read.
Notes: public_collections.md

## 5. Published or leaked product prompts
Pi (Inflection), Wysa, Woebot, Rosebud, Character.ai personas (e.g.
"Psychologist"); also any vendor guidance on wellbeing conversations, such as
Anthropic's and OpenAI's published model behaviour rules on emotional support.
Each is labelled published, leaked (date, where) or described only.
Notes: products.md

## 6. Academic studies of LLM therapy prompting and safety
Queries: "LLM therapist prompt evaluation", "large language model
psychotherapy safety study", "sycophancy mental health chatbot", "chatbot
crisis response suicide evaluation", "motivational interviewing LLM
randomised trial". Prefer peer-reviewed papers and arXiv from 2023 on.
Notes: academic.md

## Per-prompt notes template

### <Prompt name>
- Source: <primary link> (published | leaked <date, where> | described only)
- Popularity: <stars / upvotes / users, with date read, or "unknown">
- Used for: <who uses it and how>
- Text: <verbatim if licence allows, else key quoted lines>
- Pros:
- Cons:
