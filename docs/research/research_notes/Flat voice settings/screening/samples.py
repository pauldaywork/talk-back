import sys, wave, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
T = "That sounds like a really long day. What part of it is still on your mind? Take your time, there's no rush."
for v in ['dylan', 'serena', 'vivian', 'uncle_fu']:
    x = synth(voice=v, seed=7, input=T)
    with wave.open(f'{v}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    print(v, f'{spread(f0(x))[0]:.2f}')
