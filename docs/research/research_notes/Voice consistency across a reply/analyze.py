# Phrase-to-phrase and block-to-block consistency of each capture, using the flat-voice research's tracker.
# Run in the directory capture.ts wrote to. Writes results.json and prints the table.
import glob, json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Flat voice settings'))
from evalkit import pitch_track, SR

def frames_db(x, n=480):
    k = len(x) // n
    f = x[:k * n].reshape(k, n)
    return 10 * np.log10((f ** 2).mean(1) + 1e-12)

def phrases(x):
    """Stretches of sound split at pauses of 250 ms or more (20 ms frames under -40 dB)."""
    db = frames_db(x); out, start, quiet = [], None, 0
    for i, d in enumerate(db):
        if d >= -40:
            if start is None: start = i
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet >= 13:
                out.append((start, i - quiet + 1)); start, quiet = None, 0
    if start is not None: out.append((start, len(db)))
    return [x[a * 480:b * 480] for a, b in out if b - a >= 25]  # at least 0.5 s

def loud(x):
    db = frames_db(x); return float(db[db >= -40].mean())

def med_pitch(x):
    _, fs = pitch_track(x); return float(np.median(fs)) if len(fs) >= 20 else None

rows = {}
for d in sorted(glob.glob('*/*/')):
    setting, seed = d.strip('/').split('/')
    blocks = sorted(glob.glob(d + 'block-*.raw'), key=lambda p: int(re.search(r'(\d+)\.raw', p)[1]))
    if not blocks: continue
    bp, bl, br, spreads, pp, pl, dur, longest = [], [], [], [], [], [], 0, 0
    for b in blocks:
        x = np.frombuffer(open(b, 'rb').read(), dtype='<i2').astype(np.float32) / 32768
        text = json.load(open(b.replace('.raw', '.json')))['text']
        dur += len(x) / SR
        ts, fs = pitch_track(x)
        bp.append(np.median(fs)); spreads.append(float((12 * np.log2(fs / np.median(fs))).std()))
        bl.append(loud(x))
        db = frames_db(x); speech_s = (db >= -40).sum() * 0.02
        br.append(len(text.split()) / speech_s)
        q = 0
        for v in db:
            q = q + 1 if v < -40 else 0; longest = max(longest, q * 0.02)
        for p in phrases(x):
            m = med_pitch(p)
            if m: pp.append(m); pl.append(loud(p))
    st = lambda hz: 12 * np.log2(np.array(hz) / np.median(hz))
    rows.setdefault(setting, []).append(dict(
        phrase_pitch_sd=float(st(pp).std()), phrase_loud_sd=float(np.std(pl)),
        block_pitch_sd=float(st(bp).std()), block_loud_sd=float(np.std(bl)), block_rate_sd=float(np.std(br)),
        within_spread=float(np.mean(spreads)), duration=dur, longest_pause=longest, phrases=len(pp)))

cols = [('phrase_pitch_sd', 'phrase pitch SD (st)'), ('phrase_loud_sd', 'phrase loudness SD (dB)'),
        ('block_pitch_sd', 'block pitch SD (st)'), ('block_loud_sd', 'block loudness SD (dB)'),
        ('block_rate_sd', 'block speed SD (words/s)'), ('within_spread', 'pitch spread in block (st)'),
        ('duration', 'length (s)'), ('longest_pause', 'longest pause (s)')]
print('| setting | ' + ' | '.join(c[1] for c in cols) + ' |')
print('|---' * (len(cols) + 1) + '|')
for s, rs in rows.items():
    cell = lambda k: f"{np.mean([r[k] for r in rs]):.2f} ± {np.std([r[k] for r in rs]):.2f}"
    print(f'| {s} (n={len(rs)}) | ' + ' | '.join(cell(k) for k, _ in cols) + ' |')
json.dump(rows, open('results.json', 'w'), indent=1)
