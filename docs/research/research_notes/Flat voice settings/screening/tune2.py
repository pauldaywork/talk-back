import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["That sounds like a really long day. What part of it is still on your mind?",
         "I hear you. It makes sense that you'd feel tired after all of that.",
         "That's a lot to carry on your own. How did your sister take the news?",
         "Right. Let's leave it there for tonight, and pick it up again tomorrow if you like."]
L = 'Very calm, soft and low-pitched. Keep the pitch level throughout, and do not rise at the end of questions.'
CONFIGS = {
  'level (baseline)': {'instructions': L},
  'level + temp 0.7': {'instructions': L, 'temperature': 0.7},
  'level + temp 0.5': {'instructions': L, 'temperature': 0.5},
  'level + temp 0.3': {'instructions': L, 'temperature': 0.3},
  'level + temp 0': {'instructions': L, 'temperature': 0},
  'level + top_p 0.8': {'instructions': L, 'top_p': 0.8},
  'level + rep_pen 1.0': {'instructions': L, 'repetition_penalty': 1.0},
  'level + rep_pen 1.15': {'instructions': L, 'repetition_penalty': 1.15},
  'level + sub_temp 0.7': {'instructions': L, 'subtalker_temperature': 0.7},
  'level + sub_temp 0.5': {'instructions': L, 'subtalker_temperature': 0.5},
  'level + sub_top_k 20': {'instructions': L, 'subtalker_top_k': 20},
}
for v in ['sohee', 'dylan']:
    for name, over in CONFIGS.items():
        sds = []; ran = 0
        for i, t in enumerate(TEXTS):
            for seed in (11, 22):
                x = synth(voice=v, seed=seed + i, input=t, **over)
                if len(x) / 24000 > 30: ran += 1; continue
                sds.append(spread(f0(x))[0])
        print(f'{v:7s} {name:22s} sd {np.mean(sds) if sds else float("nan"):4.2f} st  (max {max(sds) if sds else float("nan"):4.2f}){f"  {ran} ran on" if ran else ""}', flush=True)
