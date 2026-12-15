import glob, json, re, wave
import numpy as np
for d in sorted(glob.glob('*/101/')):
    setting = d.split('/')[0]
    blocks = sorted(glob.glob(d + 'block-*.raw'), key=lambda p: int(re.search(r'(\d+)\.raw', p)[1]))
    parts = []
    for i, b in enumerate(blocks):
        if i: parts.append(np.zeros(int(24000 * (0.3 if i == 1 else 1.3)), dtype='<i2'))  # block 0 ends mid-paragraph
        parts.append(np.frombuffer(open(b, 'rb').read(), dtype='<i2'))
    with wave.open(f'{setting}-seed101.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(np.concatenate(parts).tobytes())
