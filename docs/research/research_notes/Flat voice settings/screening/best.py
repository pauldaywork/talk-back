import sys, json, wave, numpy as np
sys.argv = ['x', '{}']
exec(open('measure.py').read().split('configs = json.loads')[0])
LEVEL = 'Very calm, soft and low-pitched. Keep the pitch level throughout, and do not rise at the end of questions.'
T = "That sounds like a really long day. What part of it is still on your mind? Take your time, there's no rush."
DEFAULTS = {'temperature': 0.9, 'top_k': 50, 'top_p': 1.0, 'repetition_penalty': 1.05,
            'subtalker_temperature': 0.9, 'subtalker_top_k': 50, 'subtalker_top_p': 1.0}
for voice in ['sohee', 'dylan']:
    for label, instr in [('level', LEVEL), ('current', BASE)]:
        body = {'model': 'qwen3-tts', 'voice': voice, 'instructions': instr, 'language': 'English',
                'input': T, 'response_format': 'pcm', 'seed': 7}
        req = urllib.request.Request(URL, json.dumps(body).encode(), {'Content-Type': 'application/json'})
        x = np.frombuffer(urllib.request.urlopen(req, timeout=120).read(), dtype='<i2').astype(np.float32) / 32768
        name = f'best/{voice}-{label}'
        with wave.open(name + '.wav', 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000)
            w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        sd = spread(f0(x))[0]
        json.dump({'request': body, 'server_defaults_used': DEFAULTS, 'pitch_sd_semitones': round(sd, 2)},
                  open(name + '.json', 'w'), indent=2)
        print(f'{name}: {sd:.2f}')
