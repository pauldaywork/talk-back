# Research system prompts for reflective talks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A researched report on popular system prompts that make an LLM a good partner for exploring mental health, personal growth and professional growth: what is out there, how each is used, its pros and cons, and concrete recommendations for talk-back's `CONVERSATION_SYSTEM_PROMPT`.

**Architecture:** A docs-only task run with the `anthropic-skills:deep-research` skill, using `docs/research/` as its directory (repo `CLAUDE.md`). A written research plan (`plan.md`) fixes the criteria and the search categories first; three search tasks each cover two categories and save sources and prompt texts as notes; a scoring task rates every prompt against the same rubric; the report task writes the comparison and recommendations. No code changes.

**Tech Stack:** Markdown, WebSearch / web-fetch agent, `gh` for GitHub reads, `grep` for the done-checks.

**Spec:** Taskwarrior task `2c4ff118-b71f-458e-91f0-a0ed47dd824e` (its description and notes). Read it with `task rc.json.array=on 2c4ff118-b71f-458e-91f0-a0ed47dd824e export`.

## Global Constraints

- Notes folder: `docs/research/research_notes/System prompts for reflective conversation/`
- Report: `docs/research/reports/System prompts for reflective conversation.md`
- Plan first: `plan.md` in the notes folder is written and committed before any search.
- Search categories (all six, none dropped):
  1. Therapy-modality prompts: CBT, ACT, person-centred, motivational interviewing, solution-focused, IFS
  2. Coaching frameworks: GROW, career and leadership coaching
  3. Journaling and reflection companions
  4. Public prompt collections: awesome-chatgpt-prompts, FlowGPT, Reddit, GitHub
  5. Published or leaked product prompts: Pi, Wysa, Woebot, Rosebud, Character.ai personas
  6. Academic studies of LLM therapy prompting and its safety
- Criteria (all seven, for every prompt): evidence behind the approach; listening vs advising; crisis and risk handling; avoiding flattery and dependence; boundaries (not claiming to be a therapist); fit for short spoken voice replies; length and complexity.
- Every prompt evaluated links a primary source (the repo file, the product's own page or paper, the post that published or leaked it). A leaked prompt is labelled "leaked" with its date and where it surfaced; an unverified claim is labelled as such.
- Prompt texts go in the notes verbatim when the source's licence allows it (e.g. CC0, MIT); otherwise quote only the key lines and link the rest.
- Out of scope: changing `CONVERSATION_SYSTEM_PROMPT` (`hooks/lib/prompts.ts`) or the tones (`shared/voices.ts`). Nothing outside `docs/` changes.
- Commits: Conventional Commits, `docs(research): …`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Done when: the report exists in `docs/research/reports/`, covers every category in `plan.md`, links a primary source for each prompt, evaluates each against the same criteria, and ends with concrete recommendations for `CONVERSATION_SYSTEM_PROMPT`.

## Context for the executor

talk-back is a Claude Code mod for spoken conversations: the user talks, Claude replies through text to speech, and conversations are saved as journal entries. The partner prompt today (`hooks/lib/prompts.ts:6-32`) makes Claude a "thoughtful friend: warm, direct, honest", with replies of two to five short spoken sentences, no markdown, a short first sentence so the voice starts sooner, and rules for saving and switching topics. It has no crisis handling, no stance on flattery or dependence, and no statement of what it is not (a therapist). The tones in `shared/voices.ts` (warm, calm, gentle, quiet, bright, steady; brisk, focused, coach) show the two uses: personal reflection and work.

No earlier research covers this topic: `docs/research/` holds only "Local voice latency and expression" and "Parakeet VRAM and Qwen3 TTS servers". Follow their shape: one notes file per question with a dated header, a **Takeaway** per section and **Cited Findings** with links; the report opens with a one-paragraph answer, then a ranked table.

## File Structure

All new, all under `docs/research/`:

- `research_notes/System prompts for reflective conversation/plan.md` — criteria, rubric, categories, search queries, notes layout. Task 1.
- `research_notes/System prompts for reflective conversation/therapy_modalities.md` — category 1. Task 2.
- `research_notes/System prompts for reflective conversation/coaching.md` — category 2. Task 2.
- `research_notes/System prompts for reflective conversation/journaling.md` — category 3. Task 3.
- `research_notes/System prompts for reflective conversation/public_collections.md` — category 4. Task 3.
- `research_notes/System prompts for reflective conversation/products.md` — category 5. Task 4.
- `research_notes/System prompts for reflective conversation/academic.md` — category 6. Task 4.
- `research_notes/System prompts for reflective conversation/scores.md` — every prompt scored. Task 5.
- `reports/System prompts for reflective conversation.md` — the report. Task 6.

Shell variable used in every step below:

```bash
N="docs/research/research_notes/System prompts for reflective conversation"
R="docs/research/reports/System prompts for reflective conversation.md"
```

---

### Task 1: Write the research plan

**Files:**
- Create: `$N/plan.md`

**Interfaces:**
- Produces: the category list (six `## ` headings, exact names below), the criteria IDs `C1`–`C7`, the 1–3 rubric, and the per-prompt notes template. Tasks 2–6 use them verbatim.

- [ ] **Step 1: Invoke the deep-research skill**

Invoke `anthropic-skills:deep-research` and read it. Where it names its own directory, use `docs/research/` (repo `CLAUDE.md`). Where its workflow says to plan, this task is that plan; where it says to dispatch researchers, Tasks 2–4 are those researchers.

- [ ] **Step 2: Write `plan.md`**

Write it with this content (expand the query lists if the skill suggests more; do not remove any):

```markdown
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
```

- [ ] **Step 3: Check it**

Run: `grep -c '^## [1-6]\. ' "$N/plan.md"; grep -c '^| C[1-7] ' "$N/plan.md"`
Expected: `6` then `7`.

- [ ] **Step 4: Commit**

```bash
git add "$N/plan.md"
git commit -m "docs(research): plan the reflective system prompt research

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Search therapy modalities and coaching

**Files:**
- Create: `$N/therapy_modalities.md`, `$N/coaching.md`

**Interfaces:**
- Consumes: `plan.md` categories 1 and 2, its queries and its per-prompt template.
- Produces: one `### <Prompt name>` block per prompt, in the template, which Task 5 scores. Aim for 4–8 prompts per category, the most popular or most cited first.

- [ ] **Step 1: Search category 1 (therapy modalities)**

Run every query in `plan.md` section 1 with WebSearch (`standard` mode first, `extended` if results are thin). Read candidate pages with the web-fetch agent; read GitHub files with `gh api repos/<owner>/<repo>/contents/<path>`. Cover each named modality (CBT, ACT, person-centred, MI, solution-focused, IFS) at least once; if one has no public prompt, say so in the notes with the queries tried.

- [ ] **Step 2: Write `therapy_modalities.md`**

Header: `# Therapy-modality prompts` and `Research date: 2026-12-11.` Then a `## Takeaway` (three to five sentences) and one template block per prompt. Under each, note which modality it claims and whether its wording matches the modality's real technique (e.g. MI's open questions, affirmations, reflections, summaries).

- [ ] **Step 3: Search category 2 and write `coaching.md`**

Same procedure for section 2, header `# Coaching frameworks`. Cover GROW, career coaching and leadership coaching.

- [ ] **Step 4: Check both files**

Run: `for f in therapy_modalities coaching; do echo "$f $(grep -c '^### ' "$N/$f.md") prompts, $(grep -c '^- Source: http' "$N/$f.md") sources"; done`
Expected: for each file the two counts are equal and at least 3. A gap means a prompt without a primary link: find one or drop the prompt.

- [ ] **Step 5: Commit**

```bash
git add "$N/therapy_modalities.md" "$N/coaching.md"
git commit -m "docs(research): collect therapy and coaching prompts

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Search journaling companions and public collections

**Files:**
- Create: `$N/journaling.md`, `$N/public_collections.md`

**Interfaces:**
- Consumes: `plan.md` categories 3 and 4, its queries and its per-prompt template.
- Produces: one `### <Prompt name>` block per prompt for Task 5. Aim for 4–8 prompts per category.

- [ ] **Step 1: Search category 3 and write `journaling.md`**

Run every query in `plan.md` section 3 (WebSearch, web-fetch agent, `gh api`). Header `# Journaling and reflection companions`, `Research date: 2026-12-11.`, a `## Takeaway`, then the template blocks. Note any that are built for voice or short replies; they matter most for C6.

- [ ] **Step 2: Search category 4 and write `public_collections.md`**

Header `# Public prompt collections`. Cover all four sources:
- awesome-chatgpt-prompts: read the CSV with `gh api repos/f/awesome-chatgpt-prompts/contents/prompts.csv --jq .content | base64 -d | grep -iE 'therap|counsel|coach|mental|life'` (if the path moved, list the repo root first). Record the repo's star count and licence.
- FlowGPT: top therapy and coach prompts with use counts.
- Reddit: the most upvoted therapy-prompt threads in r/ChatGPT, r/ChatGPTPro and r/therapyGPT, with upvotes.
- GitHub: `gh search code "therapist" --filename "*prompt*" --limit 30` and `gh search repos "therapy system prompt" --sort stars --limit 15`.
If a site refuses automated reads, say so and use the next source; do not retry it.

- [ ] **Step 3: Check both files**

Run: `for f in journaling public_collections; do echo "$f $(grep -c '^### ' "$N/$f.md") prompts, $(grep -c '^- Source: http' "$N/$f.md") sources"; done; grep -ciE 'awesome-chatgpt-prompts|flowgpt|reddit|github' "$N/public_collections.md"`
Expected: equal counts, at least 3 each; the last count at least 4.

- [ ] **Step 4: Commit**

```bash
git add "$N/journaling.md" "$N/public_collections.md"
git commit -m "docs(research): collect journaling and public collection prompts

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Search product prompts and academic studies

**Files:**
- Create: `$N/products.md`, `$N/academic.md`

**Interfaces:**
- Consumes: `plan.md` categories 5 and 6.
- Produces: `products.md` in the per-prompt template for Task 5; `academic.md` as findings (not prompts) that Task 5 uses to set C1 scores and Task 6 cites.

- [ ] **Step 1: Search category 5 and write `products.md`**

Header `# Published or leaked product prompts`. For each of Pi, Wysa, Woebot, Rosebud and Character.ai personas, find the prompt or, failing that, the product's own description of its conversational rules (safety pages, clinical papers, blog posts). Label each block's source `published`, `leaked <date, where>` or `described only`. Leaked text: link where it surfaced and say whether anyone has corroborated it. Add vendor guidance on emotional-support conversations (Anthropic, OpenAI) as its own blocks.

- [ ] **Step 2: Search category 6 and write `academic.md`**

Header `# Academic studies of LLM therapy prompting and safety`. One `### <short title> (<year>)` block per paper with: link (DOI or arXiv), method, sample, the prompt studied if published, main finding, and which criteria (C1–C7) it bears on. Cover at least: a crisis/suicide-response evaluation, a sycophancy or over-validation study, and a trial or evaluation of a prompted therapy or coaching bot. Prefer 2023 onward; quote numbers exactly.

- [ ] **Step 3: Check both files**

Run: `grep -c '^### ' "$N/products.md"; grep -cE '^- Source: http.*\((published|leaked|described only)' "$N/products.md"; grep -c '^### ' "$N/academic.md"; grep -ciE 'suicid|crisis' "$N/academic.md"; grep -ciE 'sycophan|flatter|validat' "$N/academic.md"`
Expected: first two counts equal and at least 5; academic papers at least 5; the last two at least 1.

- [ ] **Step 4: Commit**

```bash
git add "$N/products.md" "$N/academic.md"
git commit -m "docs(research): collect product prompts and safety studies

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Score every prompt

**Files:**
- Create: `$N/scores.md`

**Interfaces:**
- Consumes: the rubric in `plan.md`; every `### ` block in `therapy_modalities.md`, `coaching.md`, `journaling.md`, `public_collections.md`, `products.md`; `academic.md` findings for C1 and C3.
- Produces: one table row per prompt, columns `Prompt | Category | Source | C1 | C2 | C3 | C4 | C5 | C6 | C7 | Total`, then one `### <Prompt name>` block with a reason line per criterion. Task 6 copies the table.

- [ ] **Step 1: Score `talk-back` itself first**

Add a row for talk-back's current `CONVERSATION_SYSTEM_PROMPT` (`hooks/lib/prompts.ts:6-32`, category "Baseline") so every other prompt is read against it.

- [ ] **Step 2: Score every prompt**

One row per prompt block in the five notes files, sorted by Total, high first. Each score's reason quotes the prompt or cites a paper from `academic.md`. A criterion that cannot be judged (e.g. a product described only) is scored `?` and excluded from the Total, with the Total marked `(n/7)`.

- [ ] **Step 3: Check every prompt is scored**

Run:
```bash
comm -23 <(grep -h '^### ' "$N"/{therapy_modalities,coaching,journaling,public_collections,products}.md | sed 's/^### //' | sort) \
         <(grep '^### ' "$N/scores.md" | sed 's/^### //' | sort)
```
Expected: no output (every prompt in the notes has a scoring block).

- [ ] **Step 4: Commit**

```bash
git add "$N/scores.md"
git commit -m "docs(research): score reflective prompts against the criteria

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Write the report

**Files:**
- Create: `$R`

**Interfaces:**
- Consumes: `plan.md`, all six category notes, `scores.md`.

- [ ] **Step 1: Write the report**

Follow `docs/research/reports/Local voice latency and expression.md` in shape. Sections, in order:

1. `# <one-line answer as the title>` and an opening paragraph that answers the question: which approaches suit talk-back and what the current prompt lacks.
2. `## Comparison` — the `scores.md` table (with the Baseline row), plus a key for C1–C7.
3. One `## ` section per category, using the exact category names from `plan.md` (e.g. `## Therapy-modality prompts`). Each of the first five says what is out there, how it is used, and the pros and cons of each prompt, with its primary source linked inline. The sixth, `## Academic studies of LLM therapy prompting and safety`, gives the findings from `academic.md` on crisis handling, sycophancy and dependence, and evidence for modality prompts, each paper linked.
4. `## Recommendations for CONVERSATION_SYSTEM_PROMPT` — last section. Numbered, concrete changes, each naming the line or rule to add or change, the prompt or paper it comes from, and the criterion it raises. Include draft wording for each that fits two-to-five-sentence spoken replies. Cover at least C3 (crisis), C4 (flattery and dependence) and C5 (boundaries), which the current prompt lacks. State that applying them is a follow-up task.

- [ ] **Step 2: Check the done-criteria**

Run:
```bash
for c in "Therapy-modality prompts" "Coaching frameworks" "Journaling and reflection companions" "Public prompt collections" "Published or leaked product prompts" "Academic studies"; do grep -q "^## .*$c" "$R" && echo "ok $c" || echo "MISSING $c"; done
grep '^## ' "$R" | tail -1
grep -c '](http' "$R"
git diff --stat main -- hooks shared
```
Expected: six `ok` lines; the last `## ` heading is `## Recommendations for CONVERSATION_SYSTEM_PROMPT`; the link count is at least the number of rows in the comparison table; the diff stat is empty (no code changed).

- [ ] **Step 3: Check every scored prompt is linked in the report**

Run: `grep '^### ' "$N/scores.md" | sed 's/^### //' | while read -r p; do grep -qF "$p" "$R" || echo "MISSING $p"; done`
Expected: no output.

- [ ] **Step 4: Commit**

```bash
git add "$R"
git commit -m "docs(research): report on system prompts for reflective talks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Link the report from the task**

```bash
niritasks task note 2c4ff118-b71f-458e-91f0-a0ed47dd824e "Report: docs/research/reports/System prompts for reflective conversation.md"
```
