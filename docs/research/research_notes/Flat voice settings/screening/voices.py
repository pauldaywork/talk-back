import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["That sounds like a really long day. What part of it is still on your mind?",
         "I hear you. It makes sense that you'd feel tired after all of that.",
         "That's a lot to carry on your own. How did your sister take the news?",
         "Right. Let's leave it there for tonight, and pick it up again tomorrow if you like."]
for v in ['dylan', 'uncle_fu', 'aiden', 'serena', 'vivian', 'ono_anna']:
    sds = []
    for i, t in enumerate(TEXTS):
        for seed in (11, 22):
            x = synth(voice=v, seed=seed + i, input=t)
            if len(x) / 24000 < 30: sds.append(spread(f0(x))[0])
    print(f'{v:9s} sd {np.mean(sds):4.2f} st  (min {min(sds):4.2f}, max {max(sds):4.2f}, n {len(sds)})', flush=True)
