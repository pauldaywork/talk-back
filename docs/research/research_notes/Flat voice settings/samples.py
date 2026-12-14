# Stage 4: listening samples. Each sentence is its own request, as talk-back
# sends them, joined with 0.3 s of silence. Writes <name>.wav and <name>.json.
# Usage: python3 -I samples.py configs.json outdir name...
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves the script folder off the path
import numpy as np
from evalkit import SR, synth, pitch_track, pitch_spread, to_wav_bytes

SENTENCES = ["That sounds like a really long day.", "What part of it is still on your mind?",
             "Take your time, there's no rush."]  # in neither the screening nor the confirmation set
SEEDS = (7, 8, 9)
DEFAULTS = {'temperature': 0.9, 'top_k': 50, 'top_p': 1.0, 'repetition_penalty': 1.05,
            'subtalker_temperature': 0.9, 'subtalker_top_k': 50, 'subtalker_top_p': 1.0}

configs = json.load(open(sys.argv[1]))
out = sys.argv[2]
os.makedirs(out, exist_ok=True)
for name in sys.argv[3:]:
    over = configs[name]
    reqs, parts, spreads = [], [], []
    for text, seed in zip(SENTENCES, SEEDS):
        body = {'model': 'qwen3-tts', 'language': 'English', 'response_format': 'pcm',
                'input': text, 'seed': seed, **over}
        x = synth(body)
        reqs.append(body); spreads.append(pitch_spread(pitch_track(x)[1]))
        parts += [x, np.zeros(int(0.3 * SR), np.float32)]
    file = name.replace(' | ', '-').replace(' + ', '+').replace(' ', '-')
    open(f'{out}/{file}.wav', 'wb').write(to_wav_bytes(np.concatenate(parts), SR))
    unset = {k: v for k, v in DEFAULTS.items() if k not in over}
    json.dump({'requests': reqs, 'server_defaults_for_unset_fields': unset,
               'model': 'qwen-talker-1.7b-customvoice-Q8_0.gguf via qwentts.cpp @ 2edb35f',
               'pitch_spread_per_sentence_st': [round(s, 2) for s in spreads]},
              open(f'{out}/{file}.json', 'w'), indent=2)
    print(f'{file}: spread per sentence {[round(s, 2) for s in spreads]}', flush=True)
