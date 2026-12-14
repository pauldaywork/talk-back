import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["That sounds like a really long day. What part of it is still on your mind?",
         "I hear you. It makes sense that you'd feel tired after all of that.",
         "That's a lot to carry on your own. How did your sister take the news?",
         "Right. Let's leave it there for tonight, and pick it up again tomorrow if you like."]
CONFIGS = {
  'current': {},
  'no instruction': {'instructions': ''},
  'temp 0.6': {'temperature': 0.6},
  'temp 0.3': {'temperature': 0.3},
  'level at questions': {'instructions': 'Very calm, soft and low-pitched. Keep the pitch level throughout, and do not rise at the end of questions.'},
  'monotone short': {'instructions': 'Monotone. Low, steady pitch. Speak slowly and quietly.'},
  'current + level q': {'instructions': BASE + ' Keep the pitch level, even at the end of questions.'},
  'top_k 10': {'top_k': 10},
  'top_p 0.7': {'top_p': 0.7},
  'level q + top_k 10': {'instructions': 'Very calm, soft and low-pitched. Keep the pitch level throughout, and do not rise at the end of questions.', 'top_k': 10},
}
for v in ['sohee', 'dylan']:
    for name, over in CONFIGS.items():
        sds = []; ran = 0
        for i, t in enumerate(TEXTS):
            for seed in (11, 22):
                x = synth(voice=v, seed=seed + i, input=t, **over)
                if len(x) / 24000 > 30: ran += 1; continue
                sds.append(spread(f0(x))[0])
        print(f'{v:7s} {name:20s} sd {np.mean(sds):4.2f} st  (max {max(sds):4.2f}){f"  {ran} ran on" if ran else ""}', flush=True)
