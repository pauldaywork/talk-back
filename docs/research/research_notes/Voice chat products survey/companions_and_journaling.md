# Companions, journaling and work tools

Research date: 2026-12-17.

Categories 3 and 4 of [plan.md](plan.md). Ranked within each category by
the best use figure found; the metrics differ between tools (monthly active
users, registered users, downloads, "active users"), so read each figure
with its label, date and source, and don't compare across metrics.

## Takeaway

- **Almost nobody in this group publishes a measured response time.** The
  only numbers are a reviewer's unexplained ranges for companion calls
  (Nomi 1.0–1.5 s, Kindroid 1.5–2.0 s, Replika 1.8–2.5 s, measured by
  [RoboRhythms](https://www.roborhythms.com/best-ai-companion-voice-calls/),
  an affiliate review site, method not stated) and maker claims (Tolan cut time-to-speech by more than
  0.7 s, [OpenAI](https://openai.com/index/tolan); a press write-up's
  "sub-300ms first-byte" for Sesame,
  [AlphaSignal](https://alphasignal.ai/news/sesame-launches-ios-voice-ai-app-with-4-distinct-agents-and-sub-300ms-responses),
  secondary, not attributed to Sesame).
- **Turn-taking is mostly pause-based.** Rosebud exposes its silence
  "auto stop timer" with Low/Medium/High sensitivity
  ([help](https://help.rosebud.app/tools-for-growth/voice-journaling));
  Mindsera replies "when you pause"
  ([help](https://mindsera.com/help/editor/call-mode)); Speak's engineers
  write that the usual 300–500 ms pause threshold fragments learners'
  speech and call semantic turn detection "still an open problem"
  ([Speak](https://www.speak.com/blog/building-speaks-voice-agent-platform)).
  Barge-in arrived in 2026 updates for Replika ("stops and listens when you
  start talking", [App Store](https://apps.apple.com/us/app/id1158555867))
  and Praktika ([App Store](https://apps.apple.com/us/app/-/id1624701477)).
  Ash went the other way and added push-to-talk
  ([App Store](https://apps.apple.com/us/app/-/id6474862947)).
- **Journaling apps that talk back are close cousins of talk-back.**
  Rosebud and Mindsera are cascaded loops with a silence timer and saved
  entries, the same design talk-back uses. The exception is Day One's Daily
  Chat Voice Mode, which runs on OpenAI's Realtime API (speech-to-speech)
  ([Day One](https://dayoneapp.com/guides/ai-features/daily-chat/)).
- **The best-regarded voice here, Sesame, says its own model isn't human
  yet in conversation.** In Sesame's evaluation, listeners couldn't tell
  CSM from human speech without context, but with conversational context
  they "consistently favor the original recordings"; CSM does not model
  turn-taking, pauses or pacing
  ([Sesame research](https://sesame.com/research)).
- **High churn in 2026.** Hume shut its EVI and TTS APIs on 13 November
  2026 (Hume's own notice, https://www.hume.ai/blog/announcing-evi-3-api); Apple pulled Talkie worldwide in November 2026; Ash left the UK in
  January 2026; Duolingo stopped selling Max; Rosebud retires its original
  voices on 31 December 2026 (sources in each entry).
- **Work admin by voice is moving into companions and big assistants**
  rather than standalone apps: Sesame's agents gained Gmail, Calendar and
  Drive access in October 2026
  ([AlphaSignal](https://alphasignal.ai/news/sesame-launches-maya-and-miles-as-full-ai-agents-with-their-own-computers), secondary).
  Standalone voice executive-assistant apps found had no use figures (see
  Dropped). ChatGPT Voice's email and calendar connectors belong to
  category 1.
- Local pipelines and their latency are covered in
  [Local voice latency and expression](../../reports/Local%20voice%20latency%20and%20expression.md);
  none of the tools below offers an on-device or self-hosted option, except
  Sesame's open CSM-1B weights.

## 3. Companions and conversation-first apps

### Character.AI (Character Calls)
- Maker: Character Technologies
- Latest release: PipSqueak 2 model and memory page refresh, 14 April 2026 (no voice changes) — https://blog.character.ai/pipsqueak2-and-more/ ; App Store 1.17.4, 2 Oct, "Bug fixes" — https://apps.apple.com/us/app/id1671705818
- Use: 20 million monthly active users, company statement reported by PYMNTS, August 2025 (host product) — https://www.pymnts.com/artificial-intelligence-2/2025/character-ai-ceo-envisions-future-with-ai-friends/ ; Calls at launch: 20M+ calls by 3M+ users in testing, June 2024 — https://techcrunch.com/2024/06/27/character-ai-now-allows-users-to-talk-with-avatars-over-calls
- ★ New ground: no
- F1 Form: app (iOS, Android) and web; feature inside the chat product
- F2 Open or closed: closed
- F3 Use case: companion, role-play
- F4 Pipeline: not published; voices come from Character Voice (TTS library) — https://blog.character.ai/introducing-character-calls/
- F5 Response time: not published; claimed by maker only as "reduced", no figure — https://blog.character.ai/introducing-character-calls/
- F6 Interruption and turn-taking: interrupt with a button tap; switch between talk and text any time — https://blog.character.ai/introducing-character-calls/ . RoboRhythms (affiliate review site) reports calls "dropping mid-call since April" 2026 — https://www.roborhythms.com/best-ai-companion-voice-calls/
- F7 Privacy and local: App Store label lists Audio Data linked to you, for app functionality; no local option — https://apps.apple.com/us/app/id1671705818
- F8 Price: Calls free at launch — https://blog.character.ai/introducing-character-calls/ ; c.ai+ $9.99 (and $94.99) in App Store — https://apps.apple.com/us/app/id1671705818
- Notes: blog says "millions of users every month" in April 2026, no exact figure — https://blog.character.ai/pipsqueak2-and-more/

### Replika
- Maker: Luka, Inc.
- Latest release: Replika 2.0 on the web, December 2026 (implied only by a blog post title, "Replika 2.0 is on the web, plus more December news", listed in the file below); app rebuilt "from the ground up", announced 22 May 2026 — https://replika.com/llms.txt ; App Store 12.6.1 (4 days before 2026-12-17): "Calls feel more natural… stops and listens when you start talking" — https://apps.apple.com/us/app/id1158555867
- Use: "42+M users worldwide in November 2026" (registered users, maker) — https://replika.com/llms.txt
- ★ New ground: no
- F1 Form: app (iOS, Android), web; voice and video calls
- F2 Open or closed: closed
- F3 Use case: companion
- F4 Pipeline: cascaded; TTS by ElevenLabs (March 2026) — https://elevenlabs.io/blog/replika ; privacy policy says third-party voice/audio AI models generate replies — https://replika.com/legal/privacy
- F5 Response time: 1.8–2.5 s measured by RoboRhythms (affiliate review site, method not stated); its own text says 2–2.5 s, conflicting with its table — https://www.roborhythms.com/best-ai-companion-voice-calls/
- F6 Interruption and turn-taking: barge-in added in 12.6.1 ("stops and listens when you start talking") — https://apps.apple.com/us/app/id1158555867
- F7 Privacy and local: voice messages kept 12 months while the account is open; AI providers must not train on user data; small anonymised portions train in-house safety models; no specific opt-out; policy dated 28 Oct 2026 — https://replika.com/legal/privacy . No local option.
- F8 Price: free start; Plus and Max; App Store shows $7.99 and $14.99 monthly, $49.99–$69.99 yearly — https://apps.apple.com/us/app/id1158555867
- Notes: ElevenLabs reports a 53% rise in voice calls over five minutes after the upgrade (vendor case study) — https://elevenlabs.io/blog/replika

### Talkie (MiniMax)
- Maker: MiniMax
- Latest release: (secondary: news reports, not MiniMax or Apple pages) removed from Apple's App Store worldwide "for including sexual content", 26–27 Nov 2026; still on Google Play — https://www.scmp.com/tech/tech-trends/article/3375791/minimax-chatbot-talkie-removed-apple-app-store-over-alleged-sexual-content ; https://valueaddvc.com/pulse/minimax-talkie-apple-app-store-removal-revenue-2026
- Use: ~11 million monthly active users, October 2026, estimate by Unique Research (not the company), secondary via ValueAdd VC — https://valueaddvc.com/pulse/minimax-talkie-apple-app-store-removal-revenue-2026 ; 50M+ Google Play downloads (Nov 2026, secondary via eWeek) — https://www.eweek.com/news/apple-removes-minimax-talkie-ai-chatbot-apac-china/
- ★ New ground: no
- F1 Form: app (Android; iOS removed), web
- F2 Open or closed: closed
- F3 Use case: companion, role-play
- F4 Pipeline: not published for Talkie (MiniMax sells its own speech models, but no source ties them to Talkie) — https://equalocean.com/analysis/2026110522355-revenue-up-283-over-60-overseas-minimaxs-global-expansion
- F5 Response time: no measured or claimed figure published; a Scribe reviewer says calls "respond quickly" — https://scribehow.com/o/3p-8bZkwTZO7rqtQR1HGSw/page/Talkie_AI_Review_2026_Voice_Is_Great_But_the_Bans_Are_Real__1rq0yjTtTEKO7pe03ebFEw
- F6 Interruption and turn-taking: not published (checked the sources above)
- F7 Privacy and local: not researched beyond the safety removal; no local option
- F8 Price: free tier calls capped at 2 minutes (reviewer) — https://scribehow.com/o/3p-8bZkwTZO7rqtQR1HGSw/page/Talkie_AI_Review_2026_Voice_Is_Great_But_the_Bans_Are_Real__1rq0yjTtTEKO7pe03ebFEw
- Notes: Talkie and Xingye were 63.7% of MiniMax's 2024 revenue (secondary) — https://valueaddvc.com/pulse/minimax-talkie-apple-app-store-removal-revenue-2026

### Pi
- Maker: Inflection AI
- Latest release: "updated product experience with improvements to voice, conversation, and memory", 21 July 2026 — https://inflection.ai/blog/inflection-ai-is-shaping-the-future-of-personal-intelligence ; App Store 26.1207.0, "Bug fixes" — https://apps.apple.com/us/app/-/id6445815935
- Use: 6 million monthly active users, 1 million daily, March 2024 (maker; no later figure found) — https://inflection.ai/inflection-2-5
- ★ New ground: no
- F1 Form: app (iOS, Android), web
- F2 Open or closed: closed
- F3 Use case: companion, general chat
- F4 Pipeline: cascaded on "custom fine-tuned models"; speech components not named — https://inflection.ai/blog/inflection-ai-is-shaping-the-future-of-personal-intelligence
- F5 Response time: no measured or claimed figure published (checked the two Inflection pages above)
- F6 Interruption and turn-taking: not published; App Store reviews report the voice-mode toggle disappearing in a recent update (user reports) — https://apps.apple.com/us/app/-/id6445815935
- F7 Privacy and local: App Store label lists User ID, product interaction and crash data, no audio — https://apps.apple.com/us/app/-/id6445815935 ; privacy policy blocked automated fetch (https://pi.ai/policy, HTTP 403)
- F8 Price: free; usage caps added August 2024 — https://techcrunch.com/2024/08/26/five-months-after-microsoft-hired-its-founders-inflection-adds-usage-caps-to-pi
- Notes: the consumer app's future was in doubt after the founders left for Microsoft in 2024; it is still updated.

### Kindroid
- Maker: Beautifully Incorporated
- Latest release: not published in sources checked; no dated changelog on the home page — https://kindroid.ai/ ; https://apps.apple.com/us/app/-/id6451038161
- Use: 4M+ downloads (maker, undated) — https://kindroid.ai/
- ★ New ground: no
- F1 Form: app (iOS, Android), web; voice and video calls
- F2 Open or closed: closed
- F3 Use case: companion
- F4 Pipeline: not published — https://kindroid.ai/
- F5 Response time: 1.5–2.0 s measured by RoboRhythms (affiliate review site, method not stated) — https://www.roborhythms.com/best-ai-companion-voice-calls/
- F6 Interruption and turn-taking: not published (checked https://kindroid.ai/)
- F7 Privacy and local: maker says chats, audio, selfies and memories are encrypted at rest and in transit and support staff can't read chats; training use not stated — https://kindroid.ai/
- F8 Price: subscription; calls draw on a monthly audio-credit balance; $15.99/mo checked 30 Nov 2026 by RoboRhythms (affiliate review site) — https://www.roborhythms.com/best-ai-companion-voice-calls/ ; $149.99/yr US listing — https://apps.apple.com/us/app/-/id6451038161

### Sesame (Maya, Miles, Simone, Charlie)
- Maker: Sesame AI
- Latest release: (secondary: AlphaSignal; Sesame's own post not found) agents moved from preview to general availability on iOS and Android, each with its own computer, memory, Google apps and MCP access, 8 October 2026 — https://alphasignal.ai/news/sesame-launches-maya-and-miles-as-full-ai-agents-with-their-own-computers ; App Store 53.0, "agentic with access to their own computer" — https://apps.apple.com/us/app/-/id6756329076
- Use: "over a million people" used the research preview in its first weeks (Sequoia, reported 28 May 2026) — https://techcrunch.com/?p=3127110 ; 2.3K App Store ratings — https://apps.apple.com/us/app/-/id6756329076
- ★ New ground: yes — a speech model conditioned on the conversation's history (CSM), open 1B weights, and agents that search mid-sentence instead of going silent
- F1 Form: app (iOS, Android); glasses planned for 2027
- F2 Open or closed: app closed; CSM-1B open weights, Apache 2.0 — https://huggingface.co/sesame/csm-1b
- F3 Use case: companion, general chat, work admin (Gmail, Calendar, Drive)
- F4 Pipeline: half-cascade: an LLM writes the reply and CSM speaks it with the conversation as context; the agent itself named Gemma 4 plus CSM-1B to a reviewer (self-description, unverified) — https://www.pcworld.com/article/3151873/sesame-ai-voice-app-is-the-best-ive-tested-thats-what-worries-me.html ; architecture — https://sesame.com/research
- F5 Response time: "sub-300ms first-byte latency on streaming", claimed in a secondary AlphaSignal write-up, not attributed to Sesame — https://alphasignal.ai/news/sesame-launches-ios-voice-ai-app-with-4-distinct-agents-and-sub-300ms-responses ; Yahoo Tech reviewer found "no perceptible latency" in the 2025 demo (impression; nobody measured it) — https://tech.yahoo.com/general/articles/compared-sesame-chatgpt-voice-mode-194337945.html
- F6 Interruption and turn-taking: can be interrupted while speaking; breaths and disfluencies — https://techcrunch.com/2025/03/13/sesame-the-startup-behind-the-viral-virtual-assistant-maya-open-sources-its-base-ai-model ; runs searches while talking and changes course mid-sentence — https://www.pcworld.com/article/3151873/sesame-ai-voice-app-is-the-best-ive-tested-thats-what-worries-me.html . Sesame says CSM does not model turn-taking, pauses or pacing and that full-duplex models are the future — https://sesame.com/research
- F7 Privacy and local: collects voice recordings and transcripts; may train on logged-in users' content, opt-out in account settings; kept "as long as permissible"; policy dated 6 Oct 2026 — https://sesame.com/privacy . Incognito mode — https://techcrunch.com/?p=3127110 . CSM-1B can be self-hosted; the app can't.
- F8 Price: free at May 2026 launch — https://techcrunch.com/?p=3127110 ; now Sesame Plus $20, Pro $100, add-on hours $5/hour — https://apps.apple.com/us/app/-/id6756329076
- Notes: own evaluation (CMOS on Expresso): without context no preference between CSM and human; with context listeners "consistently favor the original recordings" — https://sesame.com/research . PCWorld (3 June 2026) calls it the best voice app the reviewer has tested — https://www.pcworld.com/article/3151873/sesame-ai-voice-app-is-the-best-ive-tested-thats-what-worries-me.html

### Tolan
- Maker: Portola (AQP, Inc.)
- Latest release: $30M raise and product coverage, 19 Oct 2026 — https://techcrunch.com/2026/10/19/tolan-snags-30m-for-its-ai-companion-that-helps-users-navigate-life/ ; App Store 26.49.0, "Various bug fixes" — https://apps.apple.com/app/id6477549878
- Use: "more than 250,000 active users", October 2026 (maker to TechCrunch) — https://techcrunch.com/2026/10/19/tolan-snags-30m-for-its-ai-companion-that-helps-users-navigate-life/ ; 200,000+ monthly active users, January 2026 — https://openai.com/index/tolan
- ★ New ground: no
- F1 Form: app (iOS) with an animated character
- F2 Open or closed: closed
- F3 Use case: companion, life admin (to-dos, goals)
- F4 Pipeline: cascaded (inference): GPT-5.1 via the Responses API writes replies, context rebuilt every turn; speech components not named — https://openai.com/index/tolan
- F5 Response time: time to start speech cut by more than 0.7 s after moving to GPT-5.1 (claimed by maker/OpenAI); memory lookup under 50 ms (claimed) — https://openai.com/index/tolan
- F6 Interruption and turn-taking: not published; says conversations "shift mid-sentence" and the system must pivot quickly — https://openai.com/index/tolan
- F7 Privacy and local: App Store label lists user content, usage, diagnostics, identifiers; no audio category — https://apps.apple.com/app/id6477549878
- F8 Price: Tolan Lite $11.99, Tolan Plus $24.99 — https://apps.apple.com/app/id6477549878
- Notes: OpenAI's story treats sub-second response as the line between conversational and mechanical — https://openai.com/index/tolan

### Nomi
- Maker: Glimpse.ai
- Latest release: App Store 1.12.1, 31 Mar (year not shown), "Fixes and improvements"; 1.9.0 "improved voice call experience" — https://apps.apple.com/gb/app/id6450270929
- Use: "hundreds of thousands" of users (maker, undated) — https://nomi.ai/
- ★ New ground: no
- F1 Form: app (iOS, Android), web
- F2 Open or closed: closed
- F3 Use case: companion
- F4 Pipeline: not published — https://nomi.ai/
- F5 Response time: 1.0–1.5 s after a January 2026 update, down from 2–3 s, measured by RoboRhythms (affiliate review site, method not stated) — https://www.roborhythms.com/best-ai-companion-voice-calls/
- F6 Interruption and turn-taking: hands-free calls plus real-time "walkie talkie" voice messages; barge-in not published — https://nomi.ai/ ; https://redlib.hbubli.cc/r/NomiAI/wiki/index/faqs/voice
- F7 Privacy and local: "All chats are anonymized and no chat data is shared with 3rd party sites"; training use not stated — https://nomi.ai/
- F8 Price: UK listing £14.99 Standard, £99.99/yr; credits extra — https://apps.apple.com/gb/app/id6450270929

## 4. Journaling, reflection, coaching and work admin

### Duolingo Video Call (Lily)
- Maker: Duolingo
- Latest release: unlimited Video Call moving into Super, "on track to make it available to all Super subscribers by the end of this year"; new Max sales stopped; Q3 2026 letter, 3 Nov 2026 — https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm
- Use: 153.1M monthly / 64.9M daily active users, Q3 2026 (host product; no Video Call figure published) — https://www.sec.gov/Archives/edgar/data/0001562088/000162828026069474/q3fy26duolingo9-30x26share.htm
- ★ New ground: no
- F1 Form: feature inside the Duolingo app (iOS, Android)
- F2 Open or closed: closed
- F3 Use case: language practice
- F4 Pipeline: cascaded (STT → LLM → TTS), per a summary of Duolingo's April 2025 article — https://www.zenml.io/llmops-database/structured-llm-conversations-for-language-learning-video-calls ; in-house STT, TTS and small fine-tuned LLMs (job posting) — https://www.edtech.com/jobs/senior-ai-engineering-manager-1219
- F5 Response time: no measured or claimed figure published — https://blog.duolingo.com/ai-and-video-call
- F6 Interruption and turn-taking: not published — https://blog.duolingo.com/ai-and-video-call
- F7 Privacy and local: not researched for this note; no local option
- F8 Price: Super subscription; per-call cost said to fall from ~30 cents to well under 1 cent (earnings call, via Zacks) — https://zacks.com/stock/news/3026122/duol-q3-earnings-miss-estimates-revenues-beat-shares-rise-25-3

### Day One (Daily Chat Voice Mode)
- Maker: Automattic
- Latest release: App Store 2026.25, 7 Dec; voice mode moved into the chat itself in 2026.17 — https://apps.apple.com/app/id1044867788 ; Daily Chat launched with Day One Gold, 30 March 2026 (2026.7) — https://dayoneapp.com/releases
- Use: 15M+ downloads and 500,000 monthly active users (maker, undated on the page, read 2026-12-17; host product) — https://dayoneapp.com/press/
- ★ New ground: no
- F1 Form: feature inside the Day One app (iPhone, iPad, Android, Mac, web)
- F2 Open or closed: closed
- F3 Use case: journaling
- F4 Pipeline: speech-to-speech: "Voice Mode uses OpenAI's Realtime API to process your voice directly" — https://dayoneapp.com/guides/ai-features/daily-chat/
- F5 Response time: no measured or claimed figure published — https://dayoneapp.com/guides/ai-features/daily-chat/
- F6 Interruption and turn-taking: not published by Day One — https://dayoneapp.com/guides/ai-features/daily-chat/
- F7 Privacy and local: messages and memories go to the AI provider and aren't kept on Day One's servers after processing; stored encrypted in the account; not used for training under the provider agreement — https://dayoneapp.com/guides/ai-features/daily-chat/ ; App Store label lists Audio Data linked to you — https://apps.apple.com/app/id1044867788
- F8 Price: Gold $74.99/yr; daily usage limit — https://apps.apple.com/app/id1044867788 ; https://dayoneapp.com/guides/ai-features/daily-chat/
- Notes: voice is fixed, can't be customised; can't search past entries in Voice Mode; the conversation becomes a journal entry — https://dayoneapp.com/guides/ai-features/daily-chat/

### Praktika
- Maker: Praktika
- Latest release: App Store 4.49.0 (2 days before 2026-12-17); earlier notes: "Tutor replies start sooner, and the tutor's voice is no longer picked up in your recording when you interrupt" — https://apps.apple.com/us/app/-/id1624701477
- Use: "millions of learners across nine languages" (maker, January 2026) — https://openai.com/index/praktika/ ; 173K App Store ratings — https://apps.apple.com/us/app/-/id1624701477
- ★ New ground: no
- F1 Form: app (iOS, Android) with avatar tutors
- F2 Open or closed: closed
- F3 Use case: language tutoring
- F4 Pipeline: cascaded: OpenAI Transcription API → GPT-5.2 lesson agent; TTS not named — https://openai.com/index/praktika/
- F5 Response time: no measured or claimed figure published; users report lag in Trustpilot reviews (Aug 2026, anecdotal) — https://www.trustpilot.com/review/praktika.ai?page=2
- F6 Interruption and turn-taking: barge-in supported (App Store notes above); memory fetched after the learner stops speaking — https://openai.com/index/praktika/
- F7 Privacy and local: App Store label lists audio as "Data Not Linked to You" — https://apps.apple.com/us/app/-/id1624701477
- F8 Price: Premium from $9.99/mo, $59.99–$139.99/yr — https://apps.apple.com/us/app/-/id1624701477

### Speak
- Maker: Speakeasy Labs
- Latest release: App Store 4.78.0, 9 Dec: "audio-first roleplay" — https://apps.apple.com/us/app/-/id1286609883 ; AI Tutor Calls for Premium Plus, October 2026 — https://androidauthority.com/speak-ai-tutor-call-3725246
- Use: "millions of learners" (maker, March 2026) — https://www.speak.com/blog/building-speaks-voice-agent-platform ; ~69K App Store ratings — https://apps.apple.com/us/app/-/id1286609883
- ★ New ground: no
- F1 Form: app (iOS, Android)
- F2 Open or closed: closed
- F3 Use case: language tutoring
- F4 Pipeline: both: cascaded for role-play and free talk; speech-to-speech for pronunciation and delivery coaching; LiveKit Cloud and LiveKit Agents; providers not named — https://www.speak.com/blog/building-speaks-voice-agent-platform
- F5 Response time: no measured or claimed figure published; Speak measures end-of-speech to first audio by provider, P95/P99 — https://www.speak.com/blog/building-speaks-voice-agent-platform
- F6 Interruption and turn-taking: tap-to-end or automatic; 300–500 ms silence thresholds fragment learners' speech; semantic turn detection "still an open problem" — https://www.speak.com/blog/building-speaks-voice-agent-platform
- F7 Privacy and local: App Store label lists Audio Data linked to you — https://apps.apple.com/us/app/-/id1286609883
- F8 Price: Premium $17.99/mo, Premium Plus $29.99–$39.99/mo — https://apps.apple.com/us/app/-/id1286609883

### Mindsera (Call Mode)
- Maker: Mindsera
- Latest release: App Store 1.60.2, 18 Nov; 1.59.1 "More reliable voice journaling and call mode" — https://apps.apple.com/us/app/id6742319153
- Use: "over 80,000 happy users" (maker, undated) — https://www.mindsera.com/
- ★ New ground: no
- F1 Form: app (iOS, Android), web
- F2 Open or closed: closed
- F3 Use case: journaling, reflection
- F4 Pipeline: cascaded: speech transcribed on pause, then Mindsera responds in a chosen voice; providers not named — https://mindsera.com/help/editor/call-mode
- F5 Response time: no measured or claimed figure published — https://mindsera.com/help/editor/call-mode
- F6 Interruption and turn-taking: pause ends the user's turn; interruption not described — https://mindsera.com/help/editor/call-mode
- F7 Privacy and local: encrypted at rest and in transit; "not used to train or improve AI models"; export to Markdown/PDF — https://www.mindsera.com/ ; App Store label lists Audio Data linked to you — https://apps.apple.com/us/app/id6742319153
- F8 Price: Genius $14.99/mo or $129/yr; free users get one call; calls up to 75 min — https://www.mindsera.com/ ; https://mindsera.com/help/editor/call-mode
- Notes: launch note: "reflect with your voice and hear Mindsera talk back" (1.49.0) — https://apps.apple.com/us/app/id6742319153

### Ash
- Maker: Slingshot AI
- Latest release: App Store 2.9.0 (5 days before 2026-12-17), "rebuilt from the ground up to be faster"; 2.8.8 added a push-to-talk button — https://apps.apple.com/us/app/-/id6474862947
- Use: 50,000 beta users before the July 2025 launch (maker); no later figure — https://www.businesswire.com/news/home/20250722566346/en ; 7.6K App Store ratings — https://apps.apple.com/us/app/-/id6474862947
- ★ New ground: no
- F1 Form: app (iOS, Android), CarPlay hands-free
- F2 Open or closed: closed
- F3 Use case: mental-health support, coaching
- F4 Pipeline: cascaded on input (speech-to-text); voice provider not named — https://www.talktoash.com/privacy
- F5 Response time: no measured or claimed figure published (checked the App Store and privacy pages above)
- F6 Interruption and turn-taking: push-to-talk button; a phone call pauses rather than ends a voice session — https://apps.apple.com/us/app/-/id6474862947
- F7 Privacy and local: "no voice data is stored"; transcripts not used for training unless you opt in; delete in app; policy updated 19 Aug 2026 — https://www.talktoash.com/privacy
- F8 Price: Ash Plus $19.99/mo or $169.99/yr; Unlimited $39.99 — https://apps.apple.com/us/app/-/id6474862947
- Notes: withdrawn from the UK on 23 January 2026 over medical-device rules — https://www.statnews.com/2026/01/21/slingshot-therapy-chatbot-ash-uk-regulatory-concerns/

### Rosebud
- Maker: Rosebud
- Latest release: App Store 1.5.12 (4 days before 2026-12-17) — https://apps.apple.com/us/app/id6451135127 ; original voices retire 31 Dec 2026, new ElevenLabs voices — https://help.rosebud.app/tools-for-growth/voice-journaling
- Use: 500M words written, 30M+ minutes on the platform (maker, June 2025; no user count) — https://techcrunch.com/2025/06/04/rosebud-lands-6m-to-scale-its-interactive-ai-journaling-app ; 3.4K App Store ratings — https://apps.apple.com/us/app/id6451135127
- ★ New ground: no
- F1 Form: app (iOS, Android), web
- F2 Open or closed: closed
- F3 Use case: journaling, reflection
- F4 Pipeline: cascaded: transcription → LLM → read-aloud; old voices named Alloy, Ash, Coral, Echo, Fable, Nova, Onyx, Shimmer (provider not named), new voices from ElevenLabs — https://help.rosebud.app/tools-for-growth/voice-journaling
- F5 Response time: no measured or claimed figure published — https://help.rosebud.app/tools-for-growth/voice-journaling
- F6 Interruption and turn-taking: silence "auto stop timer", sensitivity Low/Medium/High, or stop manually; interruption not described — https://help.rosebud.app/tools-for-growth/voice-journaling
- F7 Privacy and local: journal data encrypted; not shared with third parties or used to train models (maker, 2025) — https://techcrunch.com/2025/06/04/rosebud-lands-6m-to-scale-its-interactive-ai-journaling-app
- F8 Price: Bloom $12.99/mo or $107.99/yr; Thrive tiers up to $59.99 — https://apps.apple.com/us/app/id6451135127 ; free plan retired 30 Sept 2026 (help centre, via review) — https://blog.mylifenote.ai/rosebud-review/
- Notes: the closest analogue to talk-back found: hands-free voice loop, silence timer, entries saved as a journal.

## Dropped

- **Hume EVI (app and demo)** — primary: Hume's own page (read 2026-12-17) says "Hume retired its hosted Empathic Voice Interface (EVI) speech-to-speech API on November 13, 2026." — https://www.hume.ai/blog/announcing-evi-3-api . Third-party write-ups agree, and add a changelog notice on 2 October 2026 and an EVI and TTS shutdown — https://www.stork.ai/blog/hume-ai-alternatives-2026 ; https://www.cartesia.ai/learn/top-hume-ai-alternatives ; https://micdrop.dev/blog/hume-evi-alternatives . Checked on 2026-12-17: the live changelog index at https://dev.hume.ai/changelog lists only Audio Decisions and Expression Measurement changelogs and no notice; the old EVI docs URLs (https://dev.hume.ai/docs/speech-to-speech-evi/overview, https://dev.hume.ai/docs/empathic-voice-interface-evi/overview) now serve Audio Decisions API docs; the Wayback snapshot stork.ai cites (https://web.archive.org/web/20261003165626/https://dev.hume.ai/changelog) could not be fetched. The vanished EVI docs agree with the shutdown but are not a notice.
- **Wysa** — text chat; voice is only iOS Voice Control navigation, no spoken replies found — https://wysa.com/accessibility-statement ; https://apps.apple.com/app/id1166585565
- **Stoic** — voice memos and Siri shortcuts only; the AI does not talk back — https://apps.apple.com/us/app/stoic/id1312926037
- **Reflection** — voice journaling is dictation turned into an entry; no spoken replies found — https://reflection.app/changelog
- **Small voice-journal apps (JournAI, Joice, Auricle, TalkJournal)** — talk back by voice per their listings but no use figures — https://apps.apple.com/app/id6759031256 ; https://apps.apple.com/us/app/id6759027458 ; https://apps.apple.com/us/app/id6749341688
- **Standalone voice executive assistants (April, Wagoo, Wysor, Lulia)** — no use figures found; email and calendar by voice is covered by Sesame above and by ChatGPT Voice in category 1 — https://www.lindy.ai/blog/i-tested-20-ai-voice-assistants-these-are-the-top-13-for-2026 ; https://www.digitaltrends.com/computing/chatgpt-voice-can-now-check-your-email-manage-your-calendar-search-slack-and-use-gpt-6/
