# Does a seed keep its flatness across different sentences?
import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["That sounds like a really long day. What part of it is still on your mind?",
         "I hear you. It makes sense that you'd feel tired after all of that.",
         "Take your time, there's no rush. Do you want to tell me more about the meeting?"]
rows = {}
for seed in range(1, 13):
    sds = []
    for t in TEXTS:
        x = synth(seed=seed, input=t)
        if len(x) / 24000 > 30: sds.append(np.nan); continue
        sds.append(spread(f0(x))[0])
    rows[seed] = sds
    print(f'seed {seed:2d}: ' + '  '.join(f'{s:4.2f}' for s in sds) + f'   mean {np.nanmean(sds):4.2f}', flush=True)
