import sys, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
TEXTS = ["Okay. So the move is mostly sorted, but the paperwork is still hanging over you.",
         "That's a lot to carry on your own. How did your sister take the news?",
         "Right. Let's leave it there for tonight, and pick it up again tomorrow if you like.",
         "It sounds like you were more patient than you're giving yourself credit for."]
for label, seeds in [('seed 5', [5]*4), ('seed 4', [4]*4), ('seed 6', [6]*4), ('seed 7', [7]*4), ('random', [101, 202, 303, 404])]:
    sds = [spread(f0(synth(seed=s, input=t)))[0] for s, t in zip(seeds, TEXTS)]
    print(f'{label:7s}: ' + '  '.join(f'{s:4.2f}' for s in sds) + f'   mean {np.mean(sds):4.2f}', flush=True)
