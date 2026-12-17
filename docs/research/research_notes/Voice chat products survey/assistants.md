# Big-lab and device assistants

Research date: 2026-12-17.

Scope: plan categories 1 (big-lab assistant voice modes) and 2 (device and
OS assistants). Every tool below takes speech in and gives speech out in a
conversation. Two candidates failed that test and are listed under "Checked
and excluded" at the end.

## Takeaway

On use, the big three are ChatGPT (past 1 billion weekly users; OpenAI says
over 150 million people a week talk to it by Voice or Dictation), the Gemini
app (1 billion+ monthly users, Q3 2026) and Doubao (382 million monthly
users in China, May 2026, QuestMobile); no maker publishes a voice-only
user count except OpenAI's combined Voice-and-Dictation figure. OpenAI's
newest voice release is **GPT-Live** (8 July 2026; GPT-Live-1.1 on
15 October 2026), a full-duplex model that replaced Advanced and Standard
Voice in ChatGPT on 11 December 2026, and Google answered on
16 December 2026 with Gemini Live 1 in the Gemini app and its first
full-duplex model, Gemini Live Duplex 1 (developers only for now). The
speech-to-speech, listen-while-talking camp is ChatGPT (GPT-Live), Doubao
(Seeduplex, then SeedRealtime), Gemini Live, Grok Voice and Perplexity
(which runs on gpt-live-1); Claude, Siri, Alexa+, Copilot and Bixby either
say nothing about their pipeline or are cascaded, and their turn-taking is
pause-based. Almost all of them let you barge in, but only GPT-Live,
Seeduplex and Gemini Live Duplex 1 publish semantic end-of-turn or
backchannels ("mhmm") as features; no app maker publishes a measured
response time, and the only independent numbers are Artificial Analysis's
API time-to-first-audio (0.41–0.58 s for Gemini's newest models,
0.81 s for Grok Voice 3.0, 1.24–1.34 s for GPT-Live-1).

## 1. Big-lab assistant voice modes

### ChatGPT Voice (GPT-Live)
- Maker: OpenAI
- Latest release: GPT-Live-1.1 and the "Quip" mini voice model, 15 Oct 2026; Advanced and Standard Voice retired 11 Dec 2026, so ChatGPT Voice "now uses GPT-Live by default" (live video and screen sharing still run on Advanced Voice) — https://help.openai.com/en/articles/6825453-chatgpt-release-notes ; GPT-Live itself launched 8 Jul 2026 — https://openai.com/index/introducing-gpt-live/
- Use: "more than 150 million people" a week talk to ChatGPT "using features like Voice and Dictation" (OpenAI, Jul 2026; voice and dictation combined) — https://openai.com/index/introducing-gpt-live/ ; host product ~900 million weekly active users (OpenAI, Feb 2026) — https://techcrunch.com/2026/02/27/chatgpt-reaches-900m-weekly-active-users ; later reports of 1 billion weekly users (Aug–Sep 2026) are secondary only.
- ★ New ground: yes — first full-duplex voice model shipped as the default voice in a top-tier assistant (OpenAI's "full-duplex architecture … can listen and speak at the same time").
- F1 Form: app (iOS, Android), web; Voice in the macOS and Windows desktop app for Work/Codex; Apple CarPlay — https://help.openai.com/en/articles/20001274-chatgpt-voice-faq
- F2 Open or closed: closed — https://openai.com/index/introducing-gpt-live/
- F3 Use case: general chat; work (Voice in Work, plugins, Projects and file uploads in Voice) — https://help.openai.com/en/articles/6825453-chatgpt-release-notes
- F4 Pipeline: speech-to-speech, full-duplex (GPT-Live-1 for paid plans, GPT-Live-1 mini / 1.1 Quip for Free); hands search, reasoning and agent tasks to a frontier model in the background (GPT-5.5 at launch; GPT-5.6 or GPT-6 Astra from 9 Sep 2026). OpenAI contrasts it with the old STT → LLM → TTS cascade. — https://openai.com/index/introducing-gpt-live/ , https://help.openai.com/en/articles/6825453-chatgpt-release-notes
- F5 Response time: 1.24 s (GPT-Live-1 Sol, low) and 1.34 s (Astra, medium) average time to first audio, **measured** by Artificial Analysis on the API (Big Bench Audio; page read 2026-12-17, no date on the latency table) — https://artificialanalysis.ai/speech-to-speech ; in the app, **measured** by Agora (iPhone 13, n=30, 9 Jul 2026): median ~205 ms faster than Advanced Voice, P90 only ~104 ms above median (Advanced's P90 was 2,318 ms); Agora's chart medians not legible in text — https://prod.agora.io/en/blog/openai-didnt-publish-gpt-lives-latency-so-we-measured-it ; OpenAI publishes no latency number (**claimed**: none).
- F6 Interruption and turn-taking: full-duplex; makes "interaction decisions many times per second" (speak, listen, pause, interrupt, call a tool); backchannels ("mhmm", "got it"); you can pause to think without being cut off; Advanced Voice used silence-based turn detection, GPT-Live removed the turn detector from the audio path. Background noise and other speakers can still cause false interruptions. — https://openai.com/index/introducing-gpt-live/ , https://help.openai.com/en/articles/20001274-chatgpt-voice-faq
- F7 Privacy and local: cloud only; Live audio clips stored with the transcript and kept 30 days, deleted with the chat; not used for training unless you turn on "Include your audio recordings"; transcripts may train if "Improve the model for everyone" is on; SynthID watermark on generated audio (31 Jul 2026). No on-device option. — https://help.openai.com/en/articles/20001274-chatgpt-voice-faq , https://openai.com/index/introducing-gpt-live/
- F8 Price: Free "limited access to GPT-Live-1.1 Quip"; Go 3 h per rolling 24 h of Quip; Plus and Pro "expanded access to GPT-Live-1.1" counted against shared plan limits — https://help.openai.com/en/articles/20001274-chatgpt-voice-faq
- Notes: Step 1 answer — OpenAI's newest voice release is GPT-Live (8 Jul 2026), updated to GPT-Live-1.1 (15 Oct 2026). It **replaces** ChatGPT's Advanced and Standard Voice (retired 11 Dec 2026), it does not sit beside them. GPT-Live-1 reached the API on 10 Sep 2026 — https://openai.com/index/introducing-gpt-live-1-in-the-api/ (seen in search results, page not read). A separate API line, GPT-Realtime-2 (7 May 2026), is a developer model — https://openai.com/index/advancing-voice-intelligence-with-new-models-in-the-api/

### Gemini Live
- Maker: Google
- Latest release: Gemini Live 1 "powers an updated Gemini Live on mobile, rolling out now"; Gemini Live Duplex 1 (first full-duplex) to developers via AI Studio and the Live API, 16 Dec 2026 — https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-live-duplex-1/
- Use: Gemini app 1 billion+ monthly active users, Q3 2026 (host product; Alphabet, 28 Oct 2026) — https://blog.google/company-news/inside-google/message-ceo/alphabet-earnings-q3-2026/ ; no Live-only figure published.
- ★ New ground: yes (Duplex 1, developer-only so far) — tops the Artificial Analysis Speech-to-Speech Index and scores 88.4% on Full-Duplex-Bench v1.5, with proactive interruptions and backchannels.
- F1 Form: feature inside the Gemini app (mobile) — https://gemini.google/overview/gemini-live/
- F2 Open or closed: closed — https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-live-duplex-1/
- F3 Use case: general chat, camera help ("reimagine this"), agentic tasks that finish after you hang up — https://gemini.google/overview/gemini-live/ , https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-live-duplex-1/
- F4 Pipeline: speech-to-speech ("native audio") — Gemini Live 1 in the app; Duplex 1 full-duplex but not in the app. — https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-live-duplex-1/
- F5 Response time: Gemini Live 1 (High) 0.55 s, Gemini Live Duplex 1 (Medium) 0.58 s, Gemini 4 Live (High) 0.41 s average time to first audio, **measured** by Artificial Analysis on the API — https://artificialanalysis.ai/speech-to-speech ; Gemini 4 Live 0.39 s vs 1.18 s for Gemini 3.8 Live, **claimed** by Google (2 Dec 2026, via MarkTechPost) — https://www.marktechpost.com/2026/12/09/google-gemini-4-live-and-live-translate-release/ . No in-app measurement found.
- F6 Interruption and turn-taking: barge-in ("feel free to interrupt or change the subject whenever you want") — https://gemini.google/overview/gemini-live/ ; Duplex 1 (not yet in the app) adds listening cues ("mm-hmm", a laugh), lets you think aloud and pause mid-sentence, and can interrupt you to correct or push back — https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-live-duplex-1/
- F7 Privacy and local: cloud; Live transcripts, and in a gradual rollout the audio recordings, saved to Gemini Apps Activity when it is on; using audio to improve Google services is a separate setting, off by default. No on-device option. — https://support.google.com/gemini/answer/13594961
- F8 Price: no price given for Live; "some features require setup or subscription" — https://gemini.google/overview/gemini-live/
- Notes: Google did not say how Gemini Live 1 handles end of turn; the app had none of Duplex 1's backchannels at the time of writing.

### Claude voice mode
- Maker: Anthropic
- Latest release: voice mode moved from Haiku-only to Opus, Sonnet and Haiku, with connectors (Gmail, Calendar, Slack, Canva, Notion) and ten languages in beta, 23 Jul 2026 — https://techcrunch.com/2026/07/23/anthropic-updates-claude-voice-mode-with-more-capable-models/ ; help page now lists hands-free as default and Ultra among plans (undated) — https://support.claude.com/en/articles/11101966-use-voice-mode
- Use: Claude mobile app 11.3 million daily active users, 2 Mar 2026 (Similarweb; host product) — https://techcrunch.com/2026/03/06/claudes-consumer-growth-surge-continues-after-pentagon-deal-debacle/ ; no voice-only figure; Anthropic publishes no MAU.
- ★ New ground: no.
- F1 Form: feature in Claude mobile (iOS, Android), desktop, web, Apple Watch — https://support.claude.com/en/articles/11101966-use-voice-mode
- F2 Open or closed: closed — https://support.claude.com/en/articles/11101966-use-voice-mode
- F3 Use case: general chat; work admin through connectors (Gmail, Calendar, Slack, Canva, Notion) — https://techcrunch.com/2026/07/23/anthropic-updates-claude-voice-mode-with-more-capable-models/
- F4 Pipeline: cascaded on the evidence — speech "converted to text", Claude replies, then speaks; Anthropic hasn't described the voice stack. — https://support.claude.com/en/articles/11101966-use-voice-mode , https://techcrunch.com/2026/07/23/anthropic-updates-claude-voice-mode-with-more-capable-models/
- F5 Response time: not published — checked https://support.claude.com/en/articles/11101966-use-voice-mode and https://techcrunch.com/2026/07/23/anthropic-updates-claude-voice-mode-with-more-capable-models/ ; not on the Artificial Analysis board.
- F6 Interruption and turn-taking: hands-free mode replies "at natural pauses" (pause-based); if Claude cuts you off, start speaking and it stops and listens; push-to-talk for noisy places. The July update added no turn-taking changes. — https://support.claude.com/en/articles/11101966-use-voice-mode
- F7 Privacy and local: cloud; audio not kept by default — transcribed, recording deleted, transcript saved; opt-in sharing of recordings (iOS/Android). No on-device option. — https://support.claude.com/en/articles/11101966-use-voice-mode , https://support.claude.com/en/articles/17644704
- F8 Price: all plans (Free, Pro, Max, Ultra, Team, Enterprise); voice counts toward normal usage limits; Free limited to Haiku and one connector. — https://support.claude.com/en/articles/11101966-use-voice-mode , https://techcrunch.com/2026/07/23/anthropic-updates-claude-voice-mode-with-more-capable-models/
- Notes: Claude Fable is not available in voice mode.

### Microsoft Copilot Voice
- Maker: Microsoft
- Latest release: no dated 2026 consumer Copilot Voice release found; Microsoft 365 Copilot voice chat extended to desktop, web, Word, PowerPoint and Outlook (MC1189001, Feb 2026) — https://mwpro.co.uk/blog/2026/02/17/updated-microsoft-365-copilot-voice-chat-in-microsoft-365-copilot-mc1189001/ ; consumer how-to page (undated) — https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot
- Use: Copilot family 150 million monthly active users, commercial and consumer combined (Microsoft, Jan 2026 call; host product) — https://techcrunch.com/2026/01/29/satya-nadella-insists-people-are-using-microsofts-copilot-ai-a-lot ; no consumer or voice-only figure published.
- ★ New ground: no.
- F1 Form: feature in Copilot app and web; "Hey Copilot" wake word — https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot , https://support.microsoft.com/en-US/microsoft-copilot/copilot-wake-word-hey-copilot
- F2 Open or closed: closed — https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot
- F3 Use case: general chat; work (Microsoft 365 Copilot voice) — https://mwpro.co.uk/blog/2026/02/17/updated-microsoft-365-copilot-voice-chat-in-microsoft-365-copilot-mc1189001/
- F4 Pipeline: not published for consumer Copilot Voice; Microsoft says MAI-Transcribe-1 drives "Voice Mode transcriptions" and MAI-Voice-1 powers expressive audio features, which points to a cascade but isn't stated. — https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/introducing-mai-transcribe-1-mai-voice-1-and-mai-image-2-in-microsoft-foundry/4507787
- F5 Response time: not published — checked https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot and https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/introducing-mai-transcribe-1-mai-voice-1-and-mai-image-2-in-microsoft-foundry/4507787
- F6 Interruption and turn-taking: "interrupt Copilot at any time. When interrupted, Copilot will stop speaking, listen to the new input, and respond"; sessions may be time-limited. End-of-turn method not published. — https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot
- F7 Privacy and local: cloud; work/school audio deleted after 48 h; personal accounts can control use for training; transcripts kept as chat history; "Hey Copilot" sends audio from the wake word onward. — https://support.microsoft.com/en-us/microsoft-copilot/using-copilot-voice-with-microsoft-copilot
- F8 Price: free tier; Microsoft 365 Personal/Family "Standard", Premium "More", Pro "Highest" voice usage, no hour figures — https://support.microsoft.com/Microsoft-365-Copilot/ai-credits-and-limits-for-microsoft-365-subscriptions
- Notes: a Dec 2026 Microsoft Q&A community answer (not official, unconfirmed) says the animated "Mico" character is being removed from Voice while the feature continues — https://learn.microsoft.com/en-us/questions/6099844/voice-missing

### Grok Voice
- Maker: xAI (now part of SpaceX; Artificial Analysis lists it as "SpaceXAI")
- Latest release: Grok Voice 3.0 speech-to-speech model, 14 Oct 2026, same day Voice Mode opened free to all users with live two-way translation — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14 ; xAI's page https://x.ai/api/voice refused automated fetch (403).
- Use: ~117 million monthly active users of Grok features incl. inside X, 31 Mar 2026 (SpaceX S-1, via secondary report; host product) — https://cryptobriefing.com/grok-nears-100-million-monthly-users/ ; Grok app alone 93.4 million MAU, Oct 2026 (Similarweb estimate) — https://fourweekmba.com/ai-grok-app-hit-93-4m-monthly-users-in-october-similarweb-says/
- ★ New ground: no (fast, but not first; see F5).
- F1 Form: feature in Grok app and in Tesla cars — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14
- F2 Open or closed: closed — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14
- F3 Use case: general chat, live translation, car — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14
- F4 Pipeline: speech-to-speech (Grok Voice 3.0; xAI docs list a sub-second speech-to-speech realtime endpoint) — https://docs.x.ai/docs/guides/voice
- F5 Response time: 0.81 s average time to first audio, **measured** by Artificial Analysis (API) — https://artificialanalysis.ai/speech-to-speech ; "sub-second", **claimed** by xAI docs — https://docs.x.ai/docs/guides/voice
- F6 Interruption and turn-taking: you can interrupt mid-sentence and switch topic — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14 ; end-of-turn method not published.
- F7 Privacy and local: cloud; voice inputs may be used to train, opt-out in app (Settings → Data Controls) and on X; Private Chat not used for training; no voice-audio retention period published. — https://help.x.com/using-x/about-grok , https://x.ai/legal/privacy-policy
- F8 Price: Voice Mode free for all users since 14 Oct 2026 — https://www.allthings-elon.com/articles/xai-grok-voice-mode-everyone-live-translation-2026-10-14 ; API $0.08 per minute — https://docs.x.ai/docs/guides/voice
- Notes: Tesla's 2026 summer update let Grok control the car by voice — https://www.allthings-elon.com/articles/tesla-2026-summer-update-grok-voice-control-2026-07-28 . Primary x.ai announcement could not be read; facts rest on xAI docs and secondary reports.

### Meta AI Voice Conversations
- Maker: Meta
- Latest release: Voice Conversations powered by Muse Spark — interrupt, switch topics, swap languages, images and Reels/maps while talking — 12 May 2026 — https://x.com/MetaNewsroom/status/2054205287515484397 , https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- Use: not published for 2026 — Meta's Q2 2026 call gives 3.6 billion people on at least one Meta app (host product) and calls WhatsApp the leading Meta AI surface, with no Meta AI count — https://s21.q4cdn.com/399680738/files/doc_financials/2026/q2/META-Q2-2026-Earnings-Call-Transcript.pdf ; Meta AI app was #4 free iPhone app in the US, May 2026 — https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- ★ New ground: no.
- F1 Form: Meta AI app, plus Meta AI across WhatsApp/Instagram/Facebook/Messenger/Threads; glasses are a separate entry — https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- F2 Open or closed: closed app; no open weights for Muse Spark found in the sources checked (unconfirmed) — https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- F3 Use case: general chat; images and Reels/maps recommendations while talking — https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- F4 Pipeline: not published for Muse Spark voice; the April 2025 app demo was full-duplex speech — https://www.androidcentral.com/apps-software/meta/new-meta-ai-app-provides-llama-4-powered-challenge-to-gemini
- F5 Response time: not published — checked https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/ and https://x.com/MetaNewsroom/status/2054205287515484397 ; not on Artificial Analysis.
- F6 Interruption and turn-taking: barge-in, topic and language switching mid-flow — https://x.com/MetaNewsroom/status/2054205287515484397 ; end-of-turn method not published.
- F7 Privacy and local: cloud; app-voice retention not published on pages checked; incognito mode added in Meta AI app (Q2 2026 call) — https://s21.q4cdn.com/399680738/files/doc_financials/2026/q2/META-Q2-2026-Earnings-Call-Transcript.pdf
- F8 Price: free (no paid tier named in sources checked) — https://9to5mac.com/2026/05/12/meta-ai-app-enhanced-with-new-features-using-muse-spark-heres-whats-new/
- Notes: country availability for voice not published in 2026 sources; in 2025 it was US, Canada, Australia, NZ only.

### Perplexity voice mode
- Maker: Perplexity
- Latest release: voice for AI "teammates" on iOS/Android for Max, 18 Nov 2026 — https://www.unite.ai/perplexity-brings-voice-controlled-ai-teammates-to-mobile/ ; Mac and web voice moved to OpenAI's gpt-live-1, 28 Oct 2026 — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- Use: "over 100 million" monthly active users across search and agent products, early 2026 (company figure via Sacra; host product) — https://sacra.com/c/perplexity ; app-only 37.9 million MAU, Feb 2026 (Similarweb, via secondary).
- ★ New ground: no.
- F1 Form: feature in Perplexity Mac app and web (gpt-live-1 voice); mobile voice for teammates — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/ , https://www.unite.ai/perplexity-brings-voice-controlled-ai-teammates-to-mobile/
- F2 Open or closed: closed (runs on OpenAI's model) — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- F3 Use case: search and work tasks (Computer sessions, Projects) — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- F4 Pipeline: speech-to-speech, full-duplex via OpenAI gpt-live-1 (Mac/web) — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- F5 Response time: not published by Perplexity — checked https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/ ; the model's API figure is 1.24–1.34 s **measured** by Artificial Analysis (see ChatGPT).
- F6 Interruption and turn-taking: not confirmed for Perplexity's implementation; the model "listens while it speaks" — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- F7 Privacy and local: not published for voice on pages checked — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/ ; audio goes to OpenAI as model provider.
- F8 Price: gpt-live-1 voice for Pro and Max subscribers; teammate voice for Max — https://9to5mac.com/2026/10/28/perplexity-upgrades-mac-app-with-chatgpt-powered-voice-mode/
- Notes: first big third party to put GPT-Live inside its own product; Samsung's Bixby uses Perplexity for its server mode (see Bixby).

### Doubao real-time voice call
- Maker: ByteDance (Seed team)
- Latest release: SeedRealtime, native audio-visual full-duplex model, "fully rolled out" (Doubao named in the Chinese post), 5 Aug 2026 — https://seed.bytedance.com/en/blog/seedrealtime-audio-visual-full-duplex-llm-released-toward-omni-modal-natural-interaction ; Seeduplex full-duplex speech model in the Doubao app, 9 Apr 2026 — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction
- Use: Doubao 382 million monthly active users, May 2026 (QuestMobile; host product) — https://technode.com/2026/07/14/questmobile-chinas-ai-native-apps-reach-499-million-monthly-active-users/ ; ~419–420 million, Sep 2026 (QuestMobile via secondary) — https://fourweekmba.com/ai-bytedances-doubao-hits-419m-users-daily-base-6x-qwens/
- ★ New ground: yes — first full-duplex speech model rolled out to a consumer app at this scale ("hundreds of millions of users"), with semantic endpointing and published A/B results.
- F1 Form: feature in Doubao app (China) — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction
- F2 Open or closed: closed; no technical report, parameter count or open weights for SeedRealtime (MarkTechPost, secondary) — https://www.marktechpost.com/2026/08/09/bytedance-seed-introduces-seedrealtime-a-native-audio-visual-full-duplex-llm-that-watches-listens-and-speaks-in-one-model/
- F3 Use case: general chat; seeing, listening and speaking at once on video calls (SeedRealtime) — https://seed.bytedance.com/en/blog/seedrealtime-audio-visual-full-duplex-llm-released-toward-omni-modal-natural-interaction
- F4 Pipeline: speech-to-speech, full-duplex: Seeduplex (Apr 2026) — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction ; then SeedRealtime, audio + video in one model (Aug 2026) — https://seed.bytedance.com/en/blog/seedrealtime-audio-visual-full-duplex-llm-released-toward-omni-modal-natural-interaction
- F5 Response time: ~250 ms lower endpoint latency and ~300 ms lower latency on interruptions than its half-duplex predecessor, **claimed** by ByteDance; no absolute figure — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction
- F6 Interruption and turn-taking: barge-in (stops and listens); adaptive endpoint detection from speech plus semantics, waits through hesitations; ignores background speech and side conversations; false replies and false interruptions roughly halved vs half-duplex (claimed); backchannels listed as future work — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction
- F7 Privacy and local: not published in English sources checked — https://seed.bytedance.com/en/blog/introducing-seed-full-duplex-speech-llm-attentive-listening-robust-interference-suppression-enabling-more-natural-interaction ; cloud.
- F8 Price: free app; no voice paywall found — https://technode.com/2026/07/14/questmobile-chinas-ai-native-apps-reach-499-million-monthly-active-users/ (no price mentioned).
- Notes: ByteDance reports call satisfaction +8.34 points absolute in large A/B tests (claimed).

### Qwen app voice call
- Maker: Alibaba
- Latest release: voice call (语音通话) upgraded for all users alongside Qwen3.8-MAX, 7 Aug 2026 — https://www.ithome.com/0/986/849.htm
- Use: Qwen app 167 million monthly active users, May 2026 (QuestMobile; host product) — https://technode.com/2026/07/14/questmobile-chinas-ai-native-apps-reach-499-million-monthly-active-users/ ; 158 million Sep 2026 (QuestMobile via secondary) — https://fourweekmba.com/ai-bytedances-doubao-hits-419m-users-daily-base-6x-qwens/
- ★ New ground: no.
- F1 Form: feature in Qwen (Qianwen) app and PC client — https://www.ithome.com/0/986/849.htm
- F2 Open or closed: closed app — https://www.ithome.com/0/986/849.htm
- F3 Use case: companionship ("7×24 online"), bedtime stories, homework help, ride-hailing by voice — https://www.ithome.com/0/986/849.htm
- F4 Pipeline: not published for the app; Alibaba's realtime API models (qwen3.5-omni-plus-realtime, Qwen-Audio-3.1-Live, full-duplex) are speech-to-speech, but the app's model isn't named — https://www.ithome.com/0/986/849.htm , https://docs.qwencloud.com/models/qwen3-5-omni-plus-realtime
- F5 Response time: not published for the app — checked https://www.ithome.com/0/986/849.htm ; API Qwen Audio 3.0 Realtime Plus 1.54 s TTFA **measured** by Artificial Analysis — https://artificialanalysis.ai/speech-to-speech
- F6 Interruption and turn-taking: not published for the app — https://www.ithome.com/0/986/849.htm ; API realtime model supports voice interruption — https://docs.qwencloud.com/models/qwen3-5-omni-plus-realtime
- F7 Privacy and local: not published — checked https://www.ithome.com/0/986/849.htm
- F8 Price: free for all users — https://www.ithome.com/0/986/849.htm
- Notes: weakest-sourced entry; app voice details come from one Chinese news report.

## 2. Device and OS assistants

### Siri AI (Apple)
- Maker: Apple
- Latest release: 27.3 software updates expand Siri AI (more apps, Health, more languages), 14 Dec 2026 — https://www.apple.com/newsroom/2026/12/apple-expands-siri-ai-to-be-even-more-helpful-with-27-3-software-updates/ ; rebuilt Siri AI rolled out in beta with iOS 27 etc., 14 Sep 2026 — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- Use: not published (no Siri or Siri AI user count) — checked https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/ and https://www.apple.com/newsroom/2026/12/apple-expands-siri-ai-to-be-even-more-helpful-with-27-3-software-updates/
- ★ New ground: no (but the most private design here — see F7).
- F1 Form: OS assistant (iPhone, iPad, Mac, Watch, Vision Pro) plus a Siri app with chat history — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F2 Open or closed: closed — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F3 Use case: device and app actions, personal context, general chat — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F4 Pipeline: cascaded on the evidence (on-device dictation and AFM Core Advanced voices, Apple Foundation Models built "in collaboration with Google and its Gemini models" on device and Private Cloud Compute); Apple doesn't describe it as speech-to-speech. — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F5 Response time: not published — checked https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/ and https://www.apple.com/newsroom/2026/12/apple-expands-siri-ai-to-be-even-more-helpful-with-27-3-software-updates/
- F6 Interruption and turn-taking: follow-up questions turn "almost any Siri response into a conversation"; barge-in and end-of-turn method not published — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F7 Privacy and local: on device where possible, else Private Cloud Compute where "personal data is not stored nor made accessible to Apple or anyone else"; conversation history synced via iCloud. — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- F8 Price: free; server features have daily limits, "expanded access … will be available for a fee in the future" — https://www.apple.com/newsroom/2026/09/siri-ai-a-profoundly-more-capable-and-personal-assistant-is-here/
- Notes: English beta at launch; not in the EU (iOS) or China at launch; needs iPhone 15 Pro or later.

### Alexa+
- Maker: Amazon
- Latest release: product page updated 21 Jul 2026 — https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence ; open to everyone in the US, 4 Feb 2026 — https://www.cnbc.com/2026/02/04/amazon-alexa-plus-us-releas.html
- Use: "tens of millions" of customers using Alexa+ (Amazon's Daniel Rausch, Feb 2026, claimed) — https://www.cnbc.com/2026/02/04/amazon-alexa-plus-us-releas.html ; 600 million+ Alexa devices in use (host product) — https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence
- ★ New ground: no.
- F1 Form: device (Echo, Fire TV), app, phone, car, computer — https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence
- F2 Open or closed: closed — https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence
- F3 Use case: home, shopping, general chat — https://www.cnbc.com/2026/02/04/amazon-alexa-plus-us-releas.html
- F4 Pipeline: not published; "built on LLMs available on Amazon Bedrock" — https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence
- F5 Response time: not published — checked https://www.aboutamazon.com/news/devices/new-alexa-generative-artificial-intelligence and https://www.cnbc.com/2026/02/04/amazon-alexa-plus-us-releas.html
- F6 Interruption and turn-taking: say "Alexa" once and "as long as you see the blue light bar … keep the conversation flowing" (silence/timeout-based follow-up); interruption not described — https://www.aboutamazon.com/news/devices/new-alexa-plus-amazon-devices
- F7 Privacy and local: cloud only; the "Do Not Send Voice Recordings" local option was removed 28 Mar 2025 for Alexa+; "Don't save recordings" deletes after processing (Amazon's claim) — https://techcrunch.com/2025/03/15/amazons-echo-will-send-all-voice-recordings-to-the-cloud-starting-march-28
- F8 Price: $19.99/month or free with Prime; free tier "limited based on use" — https://www.cnbc.com/2026/02/04/amazon-alexa-plus-us-releas.html
- Notes: Amazon claims 2–3× more conversations than with old Alexa.

### Gemini for Home (Gemini Live on speakers)
- Maker: Google
- Latest release: Gemini Live on Home speakers moving to Google's "latest speech-to-speech architecture" with mid-conversation actions, announced as "coming soon", 18 Nov 2026 — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/ ; Fall 2026 update expands Gemini for Home to more countries — https://support.google.com/googlehome/blog/477105366/google-home-update-fall-2026-fresh-updates-that-lighten-your-day?hl=en
- Use: not published — checked https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/ and https://support.google.com/googlehome/blog/477105366/google-home-update-fall-2026-fresh-updates-that-lighten-your-day?hl=en
- ★ New ground: no.
- F1 Form: device (Google Home/Nest speakers and displays) — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F2 Open or closed: closed — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F3 Use case: home control, general chat — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F4 Pipeline: today not stated; moving to speech-to-speech (Google's words, pending) — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F5 Response time: "significantly faster" after the update, **claimed** by Google, no number — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F6 Interruption and turn-taking: Live started with "let's chat" (not default on "Hey Google"); you can interrupt to change topic — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- F7 Privacy and local: cloud; Gemini for Home activity managed and deletable in the Home app — https://support.google.com/googlehome/answer/16613583
- F8 Price: Gemini Live on speakers needs Google Home Premium (from $10/month) or Google One AI Pro — https://9to5google.com/2026/11/18/google-home-gemini-live-update-coming/
- Notes: Gemini for Home replaced Google Assistant on speakers in 2026.

### Meta AI glasses (Ray-Ban Meta, Oakley Meta, Meta Ray-Ban Display)
- Maker: Meta with EssilorLuxottica
- Latest release: Connect 2026 (Sep 2026): Ray-Ban Meta Gen 3, camera-less audio glasses, Muse agent coming to glasses "in the coming months", voice shopping — https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- Use: Ray-Ban Meta and Oakley Meta past 7 million units sold (EssilorLuxottica, Jul 2026, via secondary) — https://www.smartwearables.io/news/essilorluxottica-q2-2026-ai-glasses-revenue-nearly-doubled-ray-ban-meta-july-2026
- ★ New ground: no.
- F1 Form: device (smart glasses) with phone app — https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- F2 Open or closed: closed — https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- F3 Use case: hands-free assistant, voice shopping, hearing help — https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- F4 Pipeline: not published for glasses — checked https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- F5 Response time: not published — checked https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- F6 Interruption and turn-taking: not published for 2026 — checked https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/ ; a 2025 "Live AI" mode let wearers talk continuously and interrupt without "Hey Meta" (secondary report, current status not confirmed).
- F7 Privacy and local: voice transcripts and recordings stored by default to improve products; storage can be turned off but earlier recordings kept up to a year; vetted human reviewers — https://www.meta.com/legal/ai-glasses/voice-controls-privacy-notice/
- F8 Price: Meta AI free; hearing-assist software $149.99 or Meta One subscription — https://about.fb.com/news/2026/09/the-biggest-news-from-connect-2026/
- Notes: Circana puts Meta at 69% of smart-glasses sales (12 months to May 2026, via secondary).

### Samsung Bixby (Galaxy AI)
- Maker: Samsung, with Perplexity
- Latest release: conversational Bixby with Perplexity server mode in One UI 8.5 on Galaxy S26 (launch reported 31 Mar 2026; date unconfirmed by Samsung) — https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html
- Use: not published — checked https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html and https://gigazine.net/gsc_news/en/20260223-samsung-add-perplexity-galaxy-ai/
- ★ New ground: no.
- F1 Form: OS assistant on Galaxy phones — https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html
- F2 Open or closed: closed — https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html
- F3 Use case: device control, web answers — https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html
- F4 Pipeline: not published; two modes — on-device and Perplexity server — https://gigazine.net/gsc_news/en/20260223-samsung-add-perplexity-galaxy-ai/
- F5 Response time: not published — checked https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html and https://gigazine.net/gsc_news/en/20260223-samsung-add-perplexity-galaxy-ai/
- F6 Interruption and turn-taking: not published — checked https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html and https://gigazine.net/gsc_news/en/20260223-samsung-add-perplexity-galaxy-ai/
- F7 Privacy and local: on-device mode for simple requests; harder ones go to Perplexity's servers — https://gigazine.net/gsc_news/en/20260223-samsung-add-perplexity-galaxy-ai/
- F8 Price: free on supported Galaxy phones (no fee mentioned) — https://www.androidheadlines.com/2026/02/samsung-bixby-one-ui-8-5-conversational-ai-update-perplexity-launched.html
- Notes: Galaxy also ships Gemini (and Gemini Live) and a separate "Hey Plex" Perplexity agent; all sources here are secondary.

### Gemini in GM cars (Google built-in)
- Maker: Google with General Motors
- Latest release: Gemini replaces Google Assistant in ~4 million US GM vehicles with Google built-in (MY2022+), announced 28 Apr 2026 — https://news.gm.com/home.detail.html/Pages/news/us/en/2026/apr/0428-Google-Gemini.html (403 to automated fetch; details via https://gmauthority.com/blog/2026/06/here-are-the-requirements-for-getting-google-gemini-in-your-gm-vehicle/)
- Use: ~4 million eligible US vehicles (GM, Apr 2026; eligibility, not active users) — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- ★ New ground: no.
- F1 Form: car assistant — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- F2 Open or closed: closed — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- F3 Use case: driving help, general chat — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- F4 Pipeline: not published — checked https://gmauthority.com/blog/2026/06/here-are-the-requirements-for-getting-google-gemini-in-your-gm-vehicle/
- F5 Response time: not published — checked https://gmauthority.com/blog/2026/06/here-are-the-requirements-for-getting-google-gemini-in-your-gm-vehicle/
- F6 Interruption and turn-taking: "back-and-forth conversations" (GM); a Gemini Live research-preview mode reported, interruption not described — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- F7 Privacy and local: cloud; needs Google account sign-in and opt-in — https://gmauthority.com/blog/2026/06/here-are-the-requirements-for-getting-google-gemini-in-your-gm-vehicle/
- F8 Price: needs an OnStar subscription; no extra Gemini fee reported — https://autos.yahoo.com/ev-and-future-tech/articles/gm-rolling-google-gemini-over-174557002.html
- Notes: other big car LLM voices: Tesla uses Grok (see Grok Voice); Mercedes MBUX uses ChatGPT via Azure (secondary, not verified).

## Checked and excluded

- **Le Chat / Mistral Vibe** — voice mode is speech input only: "Your speech is transcribed into text that you can send as a prompt" (https://docs.mistral.ai/vibe/work/voice-mode); the July 2025 launch called Voxtral a "voice-in model" (https://mistral.ai/news/le-chat-dives-deep/). Le Chat was renamed Mistral Vibe in May 2026 (https://en.wikipedia.org/wiki/Mistral_Vibe). Mistral's Voice Agents (Oct 2026) is a developer SDK (https://docs.mistral.ai/resources/release-notes/2026-10-20-voice-agents-release) — for "what powers them".
- **DeepSeek** — September 2026 limited test is read-aloud with four voices, not a two-way voice conversation (https://technode.com/2026/09/14/deepseek-begins-limited-test-of-ai-voice-interaction-with-four-voice-profiles/).
- **Tencent Yuanbao** — 114 million MAU in Feb 2026 (https://finance.people.com.cn/n1/2026/0218/c1004-40667526.html), but no source found for a voice-call feature; not included.

## Gaps

- No app maker publishes a measured in-app response time; Artificial Analysis measures the API models, not the apps, so app latency also includes network and app overhead.
- Voice-only use figures are published only by OpenAI (Voice and Dictation combined).
- Primary pages that refused automated fetch: x.ai (Grok Voice 3.0 post), news.gm.com, scmp.com, alizila.com. Facts from them rest on secondary reports, marked above.
- Siri, Alexa+, Bixby, Meta AI and the glasses publish nothing on end-of-turn detection.
