# Pitch spread of Qwen3-TTS output under different settings.
import json, sys, urllib.request, numpy as np

URL = 'http://127.0.0.1:8881/v1/audio/speech'
TEXT = ("That sounds like a really long day. What part of it is still on your mind? "
        "Take your time, there's no rush, I'm happy to just listen.")
BASE = 'Speak in a warm, kind, and friendly tone with very calm energy, using minimal pitch variation and a flat, even delivery.'

def synth(**over):
    body = {'model': 'qwen3-tts', 'voice': 'dylan', 'instructions': BASE, 'input': TEXT, 'response_format': 'pcm', **over}
    req = urllib.request.Request(URL, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return np.frombuffer(urllib.request.urlopen(req, timeout=120).read(), dtype='<i2').astype(np.float32) / 32768

def f0(x, sr=24000, lo=60, hi=400):
    n, hop = int(.04 * sr), int(.01 * sr)
    out = []
    for i in range(0, len(x) - n, hop):
        fr = x[i:i + n] - x[i:i + n].mean()
        if np.sqrt((fr ** 2).mean()) < 0.01: continue
        ac = np.correlate(fr, fr, 'full')[n - 1:]
        ac /= ac[0] + 1e-9
        a, b = sr // hi, sr // lo
        seg = ac[a:b]
        best = seg.max()
        if best < 0.6: continue
        # first peak near the best: avoids reading a subharmonic (octave too low)
        peaks = [j for j in range(1, len(seg) - 1) if seg[j] >= seg[j - 1] and seg[j] >= seg[j + 1] and seg[j] > 0.85 * best]
        out.append(sr / (a + (peaks[0] if peaks else int(np.argmax(seg)))))
    f = np.array(out)
    if len(f) > 5:  # drop isolated octave jumps
        med = np.median(f)
        f = f[np.abs(12 * np.log2(f / med)) < 10]
    return f

def spread(f):
    st = 12 * np.log2(f / np.median(f))
    return st.std(), np.percentile(st, 95) - np.percentile(st, 5)

# self-check: a pure 150 Hz tone reads as 150 Hz with no spread
t = np.arange(24000) / 24000
assert abs(np.median(f0(0.3 * np.sin(2 * np.pi * 150 * t))) - 150) < 3

configs = json.loads(sys.argv[1])
for name, over in configs.items():
    stds, rngs, durs = [], [], []
    for seed in (1, 2, 3, 4, 5):
        x = synth(seed=seed, **over)
        if len(x) / 24000 > 30: print(f'  {name}: seed {seed} ran on ({len(x)/24000:.0f}s)'); continue
        s, r = spread(f0(x)); stds.append(s); rngs.append(r); durs.append(len(x) / 24000)
    print(f'{name:28s} sd {np.mean(stds):4.2f} st  5-95% range {np.mean(rngs):5.2f} st  ({np.mean(durs):.1f}s)', flush=True)
