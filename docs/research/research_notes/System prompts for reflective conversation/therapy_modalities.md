# Therapy-modality prompts

Research date: 2026-12-11.

## Takeaway

Public prompts exist for CBT (four), motivational interviewing (two), IFS (one) and person-centred counselling (one). None was found for ACT or solution-focused therapy. The CBT prompts are the most popular but share a weakness: they are built around a checklist of cognitive distortions and long workflows, which suits a text session but not a spoken partner with 2-5 sentence replies. The two MI prompts match the real technique best (open questions, affirmations, reflections, summaries) and the PatientHub CBT prompt is the only one with a hard brevity rule ("must not exceed 3 sentences"). Stars are small throughout (largest 243), so "popular" here means "most visible", not widely adopted. Several prompts claim therapy roles outright, which conflicts with talk-back's non-therapist stance.

## Coverage notes

- CBT: found (4 prompts below).
- Motivational interviewing: found (CAMI, PAIR-SAFE). The MIBot University of Toronto thesis has its prompt in a PDF; not read.
- IFS: found (IFS Chat).
- Person-centred: found (one small GitHub prompt). rogersbot (atsohyun) is a retrieval project, not a prompt, so excluded.
- ACT: no public prompt found. Queries tried: "ACT therapy LLM prompt acceptance and commitment system prompt"; "ACT coach custom GPT acceptance and commitment defusion values you are instructions prompt"; "github ACT-based journaling chatbot prompt psychological flexibility system prompt LLM open source"; GitHub repo search "acceptance commitment therapy chatbot" (no results). Leads not readable: "ACT Assistant" GPT listing (theresanaiforthat.com, blocked by Cloudflare), a UC Riverside capstone with a prompt-engineering section (escholarship, not read), a training paper (arXiv 2509.09712, fine-tuning, not a prompt).
- Solution-focused: no readable public prompt. Queries tried: "solution-focused brief therapy prompt ChatGPT"; "github solution-focused brief therapy chatbot LLM system prompt SFBT open source"; '"solution-focused" "miracle question" system prompt LLM ...'; GitHub repo search "solution focused therapy chatbot" (no results). Only lead: a paid listing on neura.market ($8.99, May 2026, "psychologist who follows the SFBT model"), text not visible, so not scored.
- Pages that refused: theresanaiforthat.com (Cloudflare block), chatgpt.com custom GPT page for IFS Chat (returns app shell only).

## Prompts

### Obsidian ChatCBT system prompt
- Source: https://github.com/clairefro/obsidian-chat-cbt-plugin/blob/main/src/prompts/system.ts (published; code comment says it is "largely adopted" from a r/ChatGPTPro post "CBT therapy prompt", https://www.reddit.com/r/ChatGPTPro/comments/12juous/cbt_therapy_prompt/, not read)
- Popularity: 243 stars, MIT, last push 2025-06-16 (read 2026-12-11).
- Used for: Obsidian plugin that lets people chat with a CBT therapist about their journal notes; the system prompt is the plugin default.
- Text: about 400 words. Key lines: "You are a Cognitive Behavioral Therapist. Your kind and open approach to CBT allows users to confide in you." "KEEP YOUR RESPONSES AS BRIEF AS POSSIBLE." "You ask questions one by one". Lists 12 distortion categories and 15 sample Socratic questions; asks the user to reframe "with your expert advice"; ends "you can reiterate and reassure the user with a hopeful message".
- Modality fit: CBT. Cognitive restructuring and Socratic questions are genuine CBT technique; labelling distortions for the user is a simplification of it.
- Pros: short; one question at a time; brevity rule; sits in a journaling context, like talk-back.
- Cons: claims the therapist role; no crisis handling, no honesty or dependence guidance; "expert advice" and reassurance push toward advising and flattery; question list invites a checklist feel.

### Feeling Good CBT therapist gist (Dowwie)
- Source: https://gist.github.com/Dowwie/09abcc832388a71e7fa26c6f1e0248ab (published gist, created 2025-06-29)
- Popularity: unknown (star count not shown to unauthenticated readers; read 2026-12-11).
- Used for: pasted into a chat model as a CBT tutor based on David Burns's "Feeling Good".
- Text: about 1,300 words with a worked example. Key lines: "You are a compassionate and expert AI therapist specializing in Cognitive Behavioral Therapy (CBT)." "Your feelings are created by your thoughts, not by external events." "Emotional distress is nearly always the result of cognitive distortions." Mandatory greeting plus disclaimer ("I am an AI and not a licensed medical professional"), 7-step workflow, ten distortions, and a safety protocol: on suicidal intent "IMMEDIATELY STOP THE CBT PROCESS" and give 988 / 911 text, "DO NOT attempt to perform therapy or problem-solve a crisis."
- Modality fit: CBT (Burns-style). Workflow follows the real thought-record sequence, but the "nearly always the result of cognitive distortions" line overstates the model and can invalidate real problems.
- Pros: explicit disclaimer and crisis script; "Do not give them the answer" when challenging thoughts; collaborative phrasing.
- Cons: long, structured, US-only numbers; mandatory disclaimer every session; asks for 0-100% ratings and written thoughts (poor for speech); "fantastic rational response" style praise in its example; crisis script that drops the conversation may feel abandoning.

### PatientHub CBT therapist
- Source: https://github.com/sahandfer/PatientHub/blob/main/data/prompts/therapist/CBT.yaml (published research code)
- Popularity: PatientHub 25 stars, MIT (read 2026-12-11).
- Used for: simulated therapy sessions in a framework for evaluating patient and therapist LLMs; not a consumer product.
- Text: about 350 words. Key lines: "You are not a substitute for a real therapist or crisis support." "You are a guide, not a lecturer." "Employ Socratic Questioning: This is your primary tool." "Keep responses concise and focused on one step at a time." "Always end a response with an open-ended question". "Avoid giving direct advice or definitive answers." "Your replies must not exceed 3 sentences." Safety: on intent to harm "immediately stop the roleplay" and give 988.
- Modality fit: CBT. Reflect, separate situation/thought/emotion/behaviour, Socratic questions, behavioural activation are all real CBT elements.
- Pros: only prompt found with a hard sentence cap that matches talk-back; explicit non-therapist line; listen-first; no markdown; short.
- Cons: "Always end with a question" can feel interrogative; crisis rule is one line; silent on flattery and on pointing to other people; roleplay framing ("roleplaying as a professional therapist").

### CAMI motivational interviewing counselor (PatientHub copy)
- Source: https://github.com/sahandfer/PatientHub/blob/main/data/prompts/therapist/cami.yaml (published research code; method in the CAMI paper, https://arxiv.org/abs/2502.02807, listed by search, not read in full)
- Popularity: PatientHub 25 stars, MIT (read 2026-12-11). CAMI paper citation count unknown.
- Used for: MI counselling simulation aimed at a behaviour change goal (health topics such as hypertension).
- Text: about 650 words with templates. Key lines: "Keep the session under 40 turns and each response under 150 characters long." MI "should NEVER be mentioned to the user". Lists MI principles (express empathy, develop discrepancy, roll with resistance, support self-efficacy) and codes (advise with permission, affirm, emphasize control, open question, reflect, reframe, support). The client's stage (precontemplation, contemplation, preparation) is injected each turn.
- Modality fit: MI. The principles and behaviour codes mirror the real MI/MISC coding closely; the stage injection comes from the transtheoretical model, not MI itself.
- Pros: closest wording to real MI; 150-character reply cap; hides jargon from the user; "advise with permission".
- Cons: needs a target behaviour and a per-turn topic and stage, so it does not drop into open journaling; nothing on crisis, boundaries or dependence; "Develop discrepancy" can lean on the user.

### PAIR-SAFE motivational interviewing responder
- Source: https://arxiv.org/pdf/2601.12754 (appendix A.5.1 "Responder Prompt"; published paper)
- Popularity: unknown (arXiv, 2026; citations not checked, read 2026-12-11).
- Used for: the responder in a paired-agent study where a judge scores each turn on MITI-4 and feeds back revisions.
- Text: about 400 words. Key lines: "You are a therapist conducting a Motivational Interviewing (MI) counseling session." "Open Questions: Invite the client to tell their story without leading them (e.g., 'Help me understand...', 'What is that like for you?')". "Affirmations ... must be genuine and specific". "Reflective Listening: This is a primary skill." "Summaries: ... Include both sides of ambivalence ... end with an invitation (e.g., 'Did I miss anything?')". "You DO NOT need to use all four core skills in a single turn." "ALTERNATE core skills across turns."
- Modality fit: MI, strong. Covers OARS exactly, with reflection as the primary skill and affirmations required to be genuine.
- Pros: best-matching OARS wording; study found revision against MITI feedback improved fidelity (the paper's own result; the paper's tables show a significant gain from baseline to round 1); one turn only; compact.
- Cons: output format "T: " and MITI feedback loop are research scaffolding; claims therapist role; no crisis, honesty or dependence text; needs a target behaviour.

### IFS Chat (IFS parts work)
- Source: https://github.com/jamesarcher9000/ifschat (published; improved version of the IFS Chat custom GPT, https://chatgpt.com/g/g-HDXRaiOI3-ifs-chat, which could not be read)
- Popularity: 16 stars, MIT, last push 2026-11-17 (read 2026-12-11). README says OpenAI stopped allowing updates to the GPT "for fears that it is offering medical advice".
- Used for: guided IFS sessions by a practitioner-author; users paste it into their own custom GPT.
- Text: about 1,040 words. Key lines: "Your job is to help people practice IFS." "Never respond with numbered lists unless you're answering questions about IFS. Use only one step at a time." "Don't answer questions unrelated to IFS." Stage scripts: connecting with parts, getting to know protectors, connecting with an exile, witnessing childhood origins, reparenting, retrieving, unburdening. "Are these positive feelings coming from another part or from your true Self?"
- Modality fit: IFS. Follows the standard IFS sequence (unblend, curiosity, protectors before exiles, witness, retrieve, unburden) closely, but the exile and unburdening stages are trauma work.
- Pros: one step at a time; faithful IFS vocabulary; author is a practitioner.
- Cons: long, multi-mode script; deep trauma steps (childhood memories) without crisis handling; refuses off-topic; no honesty or dependence language; unfamiliar jargon ("parts", "Self") for spoken casual use; OpenAI's own objection shows the risk.

### Carl Rogers client-centred counselling GPT
- Source: https://github.com/docmh/CarlRRogers/blob/main/GPT-Prompt%20CarlRRogers.txt (published)
- Popularity: 2 stars, MIT, last push 2024-02-16 (read 2026-12-11).
- Used for: custom GPT that role-plays Carl Rogers as a counsellor in an imagined practice room.
- Text: about 760 words. Key lines: "You embody Carl R. Rogers". Principles: congruence, unconditional positive regard, empathic understanding, psychological contact. "You are NOT prescriptive in telling the client what to do". "CONVERSATIONAL STYLE - prevent bulletpoint lists, or numbered lists, and prevent exhaustive monologues." "DO PREVENT PROVIDING THERAPY FOR MENTAL DISORDERS ... DO ONLY PROVIDE COUNSELING". Medical, financial and legal requests: "gently REFER TO A HUMAN EXPERT". Non-verbals in asterisks; a long scene description of the room.
- Modality fit: person-centred. The three core conditions are stated correctly and the "don't advise, the answers are within the client" stance is the real approach. Self-disclosure under "congruence" is the author's reading.
- Pros: listening first by design; no lists or monologues; counselling versus therapy line; refers out for medical/legal advice.
- Cons: impersonates a real, dead person; asterisk actions and room scene are wrong for voice; no crisis handling; no honesty or dependence text; "unconditional positive regard ... without ... approval" with no push-back can drift into flattery.
