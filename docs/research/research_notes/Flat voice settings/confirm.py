# Stage 2: the leading settings on sentences they were never ranked on.
# Usage: python3 -I confirm.py configs.json results.jsonl
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves the script folder off the path
from evalkit import synth, measure

SENTENCES = [
    "So the move is mostly sorted now, but the paperwork is still hanging over you.",
    "How did your sister take it when you told her?",
    "That makes sense. You'd been holding that in for a long time, and it finally came out.",
    "Do you think you'll talk to him about it this week, or wait until things settle down?",
    "It sounds like you were more patient than you're giving yourself credit for.",
    "Right, let's leave it there for tonight. Shall I save this?",
]
SEEDS = (101, 202, 303)  # seed + sentence index: paired across settings

configs = json.load(open(sys.argv[1]))  # {name: {voice, instructions?, sampling...}}
with open(sys.argv[2], 'a') as out:
    for name, over in configs.items():
        for i, text in enumerate(SENTENCES):
            for seed in SEEDS:
                body = {'model': 'qwen3-tts', 'language': 'English', 'response_format': 'pcm',
                        'input': text, 'seed': seed + i, **over}
                m = measure(synth(body), text)
                out.write(json.dumps({'config': name, 'sentence': i, 'seed': seed + i, 'request': body, **m}) + '\n')
                out.flush()
        print('done', name, flush=True)
