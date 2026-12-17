# Survey the top 30 voice chat products Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A cited report on where voice-in, voice-out conversation tools stand today: the 30 most used or most groundbreaking, and how natural and fast their conversations feel.

**Architecture:** A docs-only task run with the `anthropic-skills:deep-research` skill, using `docs/research/` as its directory (repo `CLAUDE.md`). A written research plan (`plan.md`) fixes the columns, the ranking rule and the candidate list first; three search tasks each cover part of the candidates and save one block per tool; a ranking task picks the 30 and builds the table; the report task writes it up. No code changes.

**Tech Stack:** Markdown, WebSearch (ultrathink, search widely), the web-fetch agent, `gh api` for GitHub stars and releases, `grep` for the done-checks.

**Spec:** Taskwarrior task `867cdf61-70d6-4e40-ad3a-984c5a0836f2` (its description and notes). Read it with `task rc.json.array=on 867cdf61-70d6-4e40-ad3a-984c5a0836f2 export`.

## Global Constraints

- Notes folder: `docs/research/research_notes/Voice chat products survey/`
- Report: `docs/research/reports/Voice chat products survey.md`
- Plan first: `plan.md` in the notes folder is written and committed before any search.
- Use the `anthropic-skills:deep-research` skill, thinking hard (ultrathink) and searching widely.
- In scope: any form — app, web app, desktop tool, a feature inside a product, open source or private; general chat, work admin or journaling. It must take speech in and give speech out in a conversation (dictation-only or read-aloud-only tools are out).
- Ranking: by real-world use (users, downloads, stars). Flag tools that break new ground even if less used. Developer platforms and speech models count only when people use them directly; the rest go in a short "what powers them" section.
- Table columns (all, for every tool): form; open or closed; use case; speech pipeline (cascaded or speech-to-speech); measured or claimed response time; interruption and turn-taking; privacy and local options; price.
- Every claim is cited. A response time is labelled **measured** (with who measured it) or **claimed** (by the maker). Use figures carry their date and source.
- Latest release: check each tool's latest release in primary sources (the maker's blog, release notes, app store page, GitHub releases). The user thinks OpenAI has released a new voice product: find out what it is from openai.com, don't assume.
- Prior work: `docs/research/reports/Local voice latency and expression.md` already covers local pipelines (Pipecat, LiveKit, Smart Turn, Parakeet, Qwen3-TTS). Cite it; don't redo it.
- Out of scope: building or changing anything in talk-back; hands-on testing of each tool. Nothing outside `docs/` changes.
- Commits: Conventional Commits, `docs(research): …`, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Done when: the report has a table of 30 tools with every column above, sections on the state of natural turn-taking and on latency, a short "what powers them" section, a short "what this means for talk-back", and every claim cited.

## Context for the executor

talk-back is a Claude Code mod for spoken conversations used for reflection and work: the user talks, a local helper transcribes with Parakeet, Claude replies, and Kokoro speaks the reply; conversations are saved as journal entries. It is a cascaded pipeline with silence-based turn-taking. The earlier report found the wait is dominated by silence timers and waiting for Claude's whole reply, not by the models. This survey looks outward: what the rest of the field does, so the talk-back section can say which of their techniques matter here.

Earlier research lives in `docs/research/`. Follow its shape: one notes file per question with `Research date: 2026-12-17.`, a `## Takeaway` per file, links inline; the report opens with a one-paragraph answer, then the table.

## File Structure

All new, all under `docs/research/`:

- `research_notes/Voice chat products survey/plan.md` — question, columns, ranking rule, categories, candidates, queries, per-tool template. Task 1.
- `research_notes/Voice chat products survey/assistants.md` — categories 1–2. Task 2.
- `research_notes/Voice chat products survey/companions_and_journaling.md` — categories 3–4. Task 3.
- `research_notes/Voice chat products survey/open_and_frontier.md` — category 5. Task 4.
- `research_notes/Voice chat products survey/what_powers_them.md` — platforms, models and independent latency and turn-taking benchmarks. Task 4.
- `research_notes/Voice chat products survey/ranking.md` — the 30 chosen, ordered, with the reasons for each cut. Task 5.
- `reports/Voice chat products survey.md` — the report. Task 6.

Shell variables used in every step below:

```bash
N="docs/research/research_notes/Voice chat products survey"
R="docs/research/reports/Voice chat products survey.md"
```

---

### Task 1: Write the research plan

**Files:**
- Create: `$N/plan.md`

**Interfaces:**
- Produces: the five category headings (`## 1.` … `## 5.`, exact names below), the column IDs `F1`–`F8`, the per-tool template, and the ranking rule. Tasks 2–6 use them verbatim.

- [ ] **Step 1: Invoke the deep-research skill**

Invoke `anthropic-skills:deep-research` and read it. Where it names its own directory, use `docs/research/` (repo `CLAUDE.md`). Where its workflow says to plan, this task is that plan; where it says to dispatch researchers, Tasks 2–4 are those researchers and may run in parallel.

- [ ] **Step 2: Check for earlier work**

Run: `ls docs/research/reports docs/research/research_notes; grep -ril 'sesame\|moshi\|gemini live\|advanced voice\|hume' docs/research`
Expected: no earlier survey of products. The hits in `Local voice latency and expression/` (Sesame CSM, Moshi as local models) are cited, not redone.

- [ ] **Step 3: Write `plan.md`**

Write it with this content. Expand the candidate and query lists if the skill or early searches suggest more; do not remove any.

````markdown
# Research plan: voice chat products survey

Research date: 2026-12-17.

## Question

Where do voice-in, voice-out conversation tools stand today? Which 30 are most used or most groundbreaking, and how natural and fast do their conversations feel?

## Columns

| ID | Column | What to record |
|---|---|---|
| F1 | Form | app, web app, desktop, device, feature inside a product |
| F2 | Open or closed | licence; open weights or code linked |
| F3 | Use case | general chat, companion, work admin, journaling, other |
| F4 | Pipeline | cascaded (STT → LLM → TTS), speech-to-speech, or half-cascade; the model if named |
| F5 | Response time | number, **measured** (by whom) or **claimed** (by maker), source |
| F6 | Interruption and turn-taking | barge-in; full-duplex; semantic or silence-based end of turn; backchannels |
| F7 | Privacy and local | where audio goes, retention, opt-outs, on-device or self-hosted option |
| F8 | Price | free tier, paid tier, voice limits |

Unknown is a valid answer; write "not published" and the sources checked.

## Ranking rule

1. Rank by the best use figure available: monthly or weekly active users stated by the maker, then app downloads from an analytics firm (Sensor Tower, Appfigures), then GitHub stars. Record the metric, its date and source; never compare across metrics without saying so.
2. A tool counts by the voice feature's use where that is published, otherwise by its host product's, marked "(host product)".
3. Up to 8 of the 30 may be included for breaking new ground (first full-duplex, fastest measured, new turn-taking method, local-first) even if less used; mark them ★ with a one-line reason.
4. Developer platforms (OpenAI Realtime API, Gemini Live API, ElevenLabs Agents, Hume EVI API, Deepgram, Cartesia, Ultravox, LiveKit, Pipecat) and speech models count only if people talk to them directly as users (a consumer app or public demo); otherwise they go in "what powers them".

## Categories

## 1. Big-lab assistant voice modes
ChatGPT Voice and OpenAI's newest voice release; Gemini Live; Claude voice; Microsoft Copilot Voice; Grok voice; Meta AI voice; Perplexity voice; Le Chat voice; Doubao; Qwen / Tongyi; DeepSeek if it has voice.

## 2. Device and OS assistants
Siri (Apple Intelligence, the latest Siri); Alexa+; Gemini for Home / Google Assistant; Meta Ray-Ban and other glasses; Samsung (Bixby / Galaxy AI); car assistants if a big one shipped an LLM voice.

## 3. Companions and conversation-first apps
Sesame (Maya / Miles); Hume (EVI app or demo); Pi; Character.ai voice calls; Replika; Nomi; Tolan; Talkie / MiniMax; any others found.

## 4. Journaling, reflection, coaching and work admin
Rosebud; Reflection; Mindsera; Stoic; Day One; voice coaching and therapy-style apps (e.g. Ash, Wysa if voice); language tutors with voice conversation (Duolingo Video Call, Speak, Praktika); work admin voice agents (calendar, email, meetings) used directly.

## 5. Open source and frontier
Moshi and Unmute (Kyutai); Open WebUI voice call; Home Assistant Assist voice; Ultravox; LM Studio / Ollama voice front ends; open full-duplex models with public demos (e.g. MiniCPM-o, GLM-4-Voice, Qwen-Omni, Step-Audio); academic full-duplex systems with a demo.

## Search queries

For each candidate: `<name> voice latest release 2026`, `<name> voice mode latency`, `<name> interrupt voice`, `<name> privacy voice recordings`, `<name> monthly active users`, `<name> downloads Sensor Tower`. Then, across the field:
- `OpenAI new voice 2026` (site:openai.com), `ChatGPT voice update December 2026`
- `speech-to-speech latency benchmark 2026`, `voice agent latency leaderboard`, `Artificial Analysis speech to speech`
- `full-duplex spoken dialogue benchmark`, `Full-Duplex-Bench`, `turn-taking evaluation voice assistant`
- `most popular AI voice assistant apps 2026 downloads`, `AI companion app voice usage 2026`
- `voice journaling app AI talk back`, `AI voice journal conversation app`

## Per-tool template

### <Tool name>
- Maker:
- Latest release: <what, date> — <primary source URL>
- Use: <figure, metric, date> — <source URL>
- ★ New ground: <reason, or "no">
- F1 Form:
- F2 Open or closed:
- F3 Use case:
- F4 Pipeline: — <source>
- F5 Response time: <value> measured|claimed — <source>
- F6 Interruption and turn-taking: — <source>
- F7 Privacy and local: — <source>
- F8 Price: — <source>
- Notes:
````

- [ ] **Step 4: Check it**

Run: `grep -c '^## [1-5]\. ' "$N/plan.md"; grep -c '^| F[1-8] ' "$N/plan.md"`
Expected: `5` then `8`.

- [ ] **Step 5: Commit**

```bash
git add "$N/plan.md"
git commit -m "docs(research): plan the voice chat products survey

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Search assistants and device voice modes

**Files:**
- Create: `$N/assistants.md`

**Interfaces:**
- Consumes: `plan.md` categories 1 and 2, its queries and template.
- Produces: one `### <Tool name>` block per tool in the template, which Task 5 ranks.

- [ ] **Step 1: Find OpenAI's newest voice release**

Search openai.com (news, release notes, help center) for voice releases in the last six months. Record what it is, its date and whether it replaces or sits beside ChatGPT Voice. If nothing new is found, say so with the queries tried.

- [ ] **Step 2: Search every candidate in categories 1 and 2**

Run the per-candidate queries. Prefer the maker's own page for F1–F4, F7, F8 and the latest release; prefer independent measurements for F5 (keep the maker's claim too, labelled). Read pages with the web-fetch agent. Add any widely used tool the searches turn up.

- [ ] **Step 3: Write `assistants.md`**

Header `# Big-lab and device assistants` and `Research date: 2026-12-17.`, then `## Takeaway` (three to five sentences: who leads on use, who is speech-to-speech, who lets you interrupt), then `## 1. Big-lab assistant voice modes` and `## 2. Device and OS assistants` with one template block per tool.

- [ ] **Step 4: Check it**

Run: `echo "$(grep -c '^### ' "$N/assistants.md") tools, $(grep -c '^- Latest release: .*http' "$N/assistants.md") releases, $(grep -c '^- Use: .*http' "$N/assistants.md") use figures"`
Expected: three equal numbers, at least 12. A gap is a missing source: find one or write "not published" with the sources checked (and adjust that line so it still names a URL checked).

- [ ] **Step 5: Commit**

```bash
git add "$N/assistants.md"
git commit -m "docs(research): survey assistant and device voice modes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Search companions, journaling and work tools

**Files:**
- Create: `$N/companions_and_journaling.md`

**Interfaces:**
- Consumes: `plan.md` categories 3 and 4.
- Produces: `### <Tool name>` blocks in the template.

- [ ] **Step 1: Search every candidate in categories 3 and 4**

Same procedure as Task 2 Step 2. For each journaling or coaching app, confirm it actually speaks back (voice out), not only transcribes; drop it with a one-line reason under `## Dropped` if not. Look for independent write-ups of how natural the talk feels (reviews, Reddit threads, Sesame's and Hume's own evaluations, labelled as such).

- [ ] **Step 2: Write `companions_and_journaling.md`**

Header `# Companions, journaling and work tools`, `Research date: 2026-12-17.`, `## Takeaway`, then `## 3. Companions and conversation-first apps`, `## 4. Journaling, reflection, coaching and work admin`, and `## Dropped`.

- [ ] **Step 3: Check it**

Run: `echo "$(grep -c '^### ' "$N/companions_and_journaling.md") tools, $(grep -c '^- Latest release: .*http' "$N/companions_and_journaling.md") releases, $(grep -c '^- Use: .*http' "$N/companions_and_journaling.md") use figures"`
Expected: three equal numbers, at least 10.

- [ ] **Step 4: Commit**

```bash
git add "$N/companions_and_journaling.md"
git commit -m "docs(research): survey voice companions and journaling apps

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Search open source, frontier and what powers them

**Files:**
- Create: `$N/open_and_frontier.md`, `$N/what_powers_them.md`

**Interfaces:**
- Consumes: `plan.md` category 5 and ranking rule 4.
- Produces: `### <Tool name>` blocks in `open_and_frontier.md`; in `what_powers_them.md`, a `## Platforms and models` list and a `## Benchmarks` list that Task 6's latency and turn-taking sections draw on.

- [ ] **Step 1: Search category 5**

Per-candidate queries. Read GitHub stars and the latest release with `gh api repos/<owner>/<repo> --jq '.stargazers_count,.pushed_at'` and `gh api repos/<owner>/<repo>/releases/latest --jq '.tag_name,.published_at'`. Read Hugging Face downloads with `curl -s https://huggingface.co/api/models/<id> | jq .downloads`. Where a project is covered in `docs/research/research_notes/Local voice latency and expression/`, link that note and add only what changed since 2026-12-08.

- [ ] **Step 2: Write `open_and_frontier.md`**

Header `# Open source and frontier`, `Research date: 2026-12-17.`, `## Takeaway`, `## 5. Open source and frontier`, one block per tool.

- [ ] **Step 3: Search platforms, models and benchmarks**

For each platform in ranking rule 4 and the speech models behind the 30 tools: what it is, which products use it (cited), claimed latency, turn-taking features (semantic VAD, barge-in), price. Then independent measurements: latency leaderboards (e.g. Artificial Analysis), full-duplex and turn-taking benchmarks (e.g. Full-Duplex-Bench and papers citing it), and any study measuring consumer voice modes' response time or interruption handling. Note each benchmark's method and who runs it.

- [ ] **Step 4: Write `what_powers_them.md`**

Header `# What powers them`, `Research date: 2026-12-17.`, `## Takeaway`, `## Platforms and models` (one short bullet each, with link), `## Benchmarks` (one block each: who runs it, method, headline results, link).

- [ ] **Step 5: Check both files**

Run: `echo "$(grep -c '^### ' "$N/open_and_frontier.md") tools, $(grep -c '^- Use: .*http' "$N/open_and_frontier.md") use figures"; grep -c 'http' "$N/what_powers_them.md"`
Expected: first two numbers equal and at least 6; the link count at least 12.

- [ ] **Step 6: Commit**

```bash
git add "$N/open_and_frontier.md" "$N/what_powers_them.md"
git commit -m "docs(research): survey open voice tools and what powers them

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Pick and rank the 30

**Files:**
- Create: `$N/ranking.md`

**Interfaces:**
- Consumes: every `### ` block in Tasks 2–4 notes, the ranking rule in `plan.md`.
- Produces: `## Top 30` — a markdown table with columns `| # | Tool | Use (metric, date) | ★ | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 |` and exactly 30 numbered rows, each cell short with a link where it states a fact; `## Cut` — every surveyed tool not in the 30, with one-line reason. Task 6 copies the table.

- [ ] **Step 1: Order by use, then place the ★ tools**

Apply the ranking rule. Group rows by metric if they can't be compared (e.g. user counts first, then download counts, then stars) and say so in a line above the table. At most 8 ★ rows.

- [ ] **Step 2: Write `ranking.md`**

Header `# Ranking`, `Research date: 2026-12-17.`, a short paragraph on how the order was set, `## Top 30`, `## Cut`.

- [ ] **Step 3: Check it**

Run:
```bash
grep -cE '^\| [0-9]+ \|' "$N/ranking.md"
grep -cE '^\| [0-9]+ \|.*★' "$N/ranking.md"
cat "$N"/{assistants,companions_and_journaling,open_and_frontier}.md | grep '^### ' | sed 's/^### //' | while read -r t; do grep -qF "$t" "$N/ranking.md" || echo "UNPLACED $t"; done
```
Expected: `30`; a number ≤ 8; no `UNPLACED` lines (every surveyed tool is ranked or cut).

- [ ] **Step 4: Commit**

```bash
git add "$N/ranking.md"
git commit -m "docs(research): rank the top 30 voice chat tools

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Write the report

**Files:**
- Create: `$R`

**Interfaces:**
- Consumes: all notes in `$N`, and `docs/research/reports/Local voice latency and expression.md`.

- [ ] **Step 1: Write the report**

Follow `docs/research/reports/Local voice latency and expression.md` in shape. Sections, in order:

1. `# <one-line answer as the title>` and an opening paragraph that answers the question: who leads on use, how many are speech-to-speech, the fastest measured response times, how far turn-taking has come, and OpenAI's newest release.
2. `## The 30 tools` — the `ranking.md` table, a key for F1–F8 and ★, and a line on how the order was set.
3. `## Natural turn-taking today` — interruption, full-duplex, semantic end-of-turn, backchannels: who does what, what independent benchmarks show, what still fails.
4. `## Latency today` — measured vs claimed response times, cascaded vs speech-to-speech, and the gap between them; each figure labelled and linked.
5. `## What powers them` — short: the platforms and models from `what_powers_them.md`, which products use each. Cite the earlier report for local pipelines (Pipecat, LiveKit, Smart Turn, Parakeet, Qwen3-TTS) instead of repeating it.
6. `## What this means for talk-back` — last, short: which techniques from the field match the earlier report's ranking and which are new, each tied to a tool or benchmark above. Say that building anything is a follow-up task.

Every sentence with a fact carries an inline link.

- [ ] **Step 2: Check the done-criteria**

Run:
```bash
grep -cE '^\| [0-9]+ \|' "$R"
for s in "The 30 tools" "Natural turn-taking" "Latency" "What powers them" "What this means for talk-back"; do grep -q "^## $s" "$R" && echo "ok $s" || echo "MISSING $s"; done
grep '^## ' "$R" | tail -1
grep -c 'Local voice latency and expression' "$R"
grep -c '](http' "$R"
git diff --stat main -- . ':!docs'
```
Expected: `30`; five `ok` lines; the last heading is `## What this means for talk-back`; the earlier report cited at least once; at least 60 links; the diff stat empty (nothing outside `docs/` changed).

- [ ] **Step 3: Check the table cites every row**

Run: `grep -E '^\| [0-9]+ \|' "$R" | grep -vc 'http'`
Expected: `0`.

- [ ] **Step 4: Commit**

```bash
git add "$R"
git commit -m "docs(research): report on the top 30 voice chat products

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 5: Link the report from the task**

```bash
niritasks task note 867cdf61-70d6-4e40-ad3a-984c5a0836f2 "Report: docs/research/reports/Voice chat products survey.md"
```
