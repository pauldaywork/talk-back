# Stage 3: rank the confirmation results.
# Usage: python3 -I analyze.py confirmation.jsonl  -> a Markdown table on stdout
import json, sys
from collections import defaultdict
import numpy as np

rows = [json.loads(l) for l in open(sys.argv[1])]
by = defaultdict(list)
for r in rows:
    by[r['config']].append(r)


def mean_se(xs):
    xs = np.array([x for x in xs if x is not None], dtype=float)
    if len(xs) == 0:
        return float('nan'), float('nan')
    return xs.mean(), xs.std(ddof=1) / np.sqrt(len(xs)) if len(xs) > 1 else float('nan')


def paired(cfg, ref):
    """Mean and standard error of (cfg - ref) spread over clips with the same sentence and seed."""
    a = {(r['sentence'], r['seed']): r['spread'] for r in by[cfg] if not r['failed']}
    b = {(r['sentence'], r['seed']): r['spread'] for r in by[ref] if not r['failed']}
    return mean_se([a[k] - b[k] for k in a.keys() & b.keys()])


stats = []
for cfg, rs in by.items():
    ok = [r for r in rs if not r['failed']]
    voice = cfg.split(' | ')[0]
    stats.append({
        'cfg': cfg, 'voice': voice, 'n': len(rs), 'failed': len(rs) - len(ok),
        'spread': mean_se([r['spread'] for r in ok]),
        'range': mean_se([r['range'] for r in ok]),
        'rise': mean_se([r['end_rise'] for r in ok if r['end_rise'] is not None]),
        'wer': mean_se([r['wer'] for r in rs if r.get('wer') is not None]),
        'rate': mean_se([r['rate_wps'] for r in ok]),
        'vs_current': paired(cfg, f'{voice} | current'),
    })

f = lambda ms, d=2: f'{ms[0]:.{d}f} ± {ms[1]:.{d}f}'
print('| Rank | Voice | Setting | Spread (st) | 5–95% range (st) | Question-end rise (st) | vs current (st, paired) | WER | Words/s | Failed |')
print('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for i, s in enumerate(sorted(stats, key=lambda s: s['spread'][0]), 1):
    setting = s['cfg'].split(' | ')[1]
    vs = '—' if setting == 'current' else f(s['vs_current'])
    print(f"| {i} | {s['voice']} | {setting} | {f(s['spread'])} | {f(s['range'])} | {f(s['rise'])} | {vs} "
          f"| {s['wer'][0]:.1%} | {s['rate'][0]:.2f} | {s['failed']}/{s['n']} |")
