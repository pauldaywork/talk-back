import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["That sounds like a really long day. What part of it is still on your mind?",
         "I hear you. It makes sense that you'd feel tired after all of that.",
         "That's a lot to carry on your own. How did your sister take the news?",
         "Right. Let's leave it there for tonight, and pick it up again tomorrow if you like."]
INSTR = {
  'detailed warm (50w)': "A calm, warm and kind voice, like a friend listening late at night. The pitch stays low and level from start to end of every sentence, with almost no rise or fall. Questions end on the same low pitch as statements. Even, unhurried pace, soft volume, gentle but not emotional.",
  'detailed plain (46w)': "Speak in a low, level voice with very little pitch movement. Every sentence, including questions, stays on the same steady pitch and ends flat, without rising. Keep the pace slow and even, the volume soft, and the emotion restrained and calm, like quietly reading notes aloud.",
  'detailed warm, Chinese': "一个平静、温暖、友善的声音，像深夜里倾听朋友说话的人。每一句话从头到尾音调都保持低而平稳，几乎没有起伏。问句的结尾和陈述句一样，停在同样低的音调上，不上扬。语速平缓均匀，音量轻柔，温和但不带情绪。",
  'long warm (98w)': "A warm, kind and patient voice, speaking quietly to one person who is tired at the end of a long day. The voice is low and relaxed, and its pitch stays almost completely level: it does not rise and fall within a sentence, it does not lift on important words, and it does not go up at the end of questions. Every sentence ends on the same low, settled note. The pace is slow and even, with small natural pauses. The volume is soft and close. The feeling is calm, steady and reassuring, never excited, bright or dramatic.",
  'long with negatives (126w)': "Speak like a calm, kind companion in a quiet room late at night. Use a low, relaxed pitch and keep it level for the whole sentence. Do not use rising intonation, not even at the end of questions: a question sounds like a gentle statement and ends low. Do not stress individual words by raising the pitch; if emphasis is needed, slow down slightly instead. Do not sound excited, cheerful, surprised or dramatic. Avoid sing-song patterns, upward inflections and big swings between high and low. Keep the volume soft and steady, and the pace slow and unhurried, with short, natural pauses between phrases. Warmth should come from the softness and patience of the voice, not from changes in pitch. Overall: flat, low, even, gentle and reassuring.",
}
CONFIGS = {k: {'instructions': v} for k, v in INSTR.items()}
for v in ['sohee', 'dylan']:
    for name, over in CONFIGS.items():
        if v == 'sohee' and name in ('detailed warm (50w)', 'detailed plain (46w)', 'detailed warm, Chinese'): continue  # done before the crash; output is deterministic
        sds = []; ran = 0
        for i, t in enumerate(TEXTS):
            for seed in (11, 22):
                x = synth(voice=v, seed=seed + i, input=t, **over)
                if len(x) / 24000 > 30: ran += 1; continue
                f = f0(x)
                if len(f) < 20: print(f'  {v} {name}: sentence {i} seed {seed + i}: no voice ({len(x)/24000:.1f}s, {len(f)} voiced frames)', flush=True); ran += 1; continue
                sds.append(spread(f)[0])
        print(f'{v:7s} {name:28s} sd {np.mean(sds) if sds else float("nan"):4.2f} st  (max {max(sds) if sds else float("nan"):4.2f}){f"  {ran} failed" if ran else ""}', flush=True)
