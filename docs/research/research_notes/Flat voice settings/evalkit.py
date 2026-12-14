# Measures for the flat-voice evaluation: pitch spread, 5-95% range,
# question-end rise, word error rate, speech rate. Run directly for the self-checks.
import io, json, re, urllib.request, uuid, wave
import numpy as np

TTS = 'http://127.0.0.1:8881/v1/audio/speech'
STT = 'http://127.0.0.1:5092/v1/audio/transcriptions'
SR = 24000
RUNAWAY_S = 30


def synth(body):
    req = urllib.request.Request(TTS, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    raw = urllib.request.urlopen(req, timeout=180).read()
    return np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768


def pitch_track(x, sr=SR, lo=60, hi=400):
    """Times (s) and pitch (Hz) of voiced frames: 40 ms frames, 10 ms hop, autocorrelation."""
    n, hop = int(.04 * sr), int(.01 * sr)
    a, b = sr // hi, sr // lo
    ts, fs = [], []
    for i in range(0, len(x) - n, hop):
        fr = x[i:i + n] - x[i:i + n].mean()
        if np.sqrt((fr ** 2).mean()) < 0.01:  # silence
            continue
        ac = np.correlate(fr, fr, 'full')[n - 1:]
        ac /= ac[0] + 1e-9
        seg = ac[a:b]
        best = seg.max()
        if best < 0.6:  # not clearly periodic: unvoiced
            continue
        # the first peak near the best one, so a subharmonic doesn't read an octave low
        peaks = [j for j in range(1, len(seg) - 1)
                 if seg[j] >= seg[j - 1] and seg[j] >= seg[j + 1] and seg[j] > 0.85 * best]
        lag = a + (peaks[0] if peaks else int(np.argmax(seg)))
        ts.append((i + n / 2) / sr)
        fs.append(sr / lag)
    ts, fs = np.array(ts), np.array(fs)
    if len(fs) > 5:  # drop isolated octave errors: frames 10+ semitones from the median
        keep = np.abs(12 * np.log2(fs / np.median(fs))) < 10
        ts, fs = ts[keep], fs[keep]
    return ts, fs


def semitones(fs):
    return 12 * np.log2(fs / np.median(fs))


def pitch_spread(fs):
    """Standard deviation of pitch in semitones around the clip's median."""
    return float(semitones(fs).std())


def pitch_range(fs):
    st = semitones(fs)
    return float(np.percentile(st, 95) - np.percentile(st, 5))


def end_rise(ts, fs, tail=0.4):
    """Median pitch of the last `tail` s of voiced speech minus the clip median, in semitones."""
    st = semitones(fs)
    return float(np.median(st[ts >= ts[-1] - tail]))


def words(text):
    return re.sub(r"[^a-z0-9' ]+", ' ', text.lower().replace('’', "'")).split()


def wer(ref, hyp):
    """Word-level edit distance over the reference word count."""
    r, h = words(ref), words(hyp)
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (r[i - 1] != h[j - 1]))
    return d[len(h)] / max(len(r), 1)


def to_wav_bytes(x, sr):
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    return buf.getvalue()


def transcribe(x):
    """Parakeet's transcript of 24 kHz audio, resampled to 16 kHz as talk-back sends it."""
    t16 = np.arange(0, len(x) / SR, 1 / 16000)
    x16 = np.interp(t16, np.arange(len(x)) / SR, x).astype(np.float32)
    boundary = uuid.uuid4().hex
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="response_format"\r\n\r\njson\r\n'
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="s.wav"\r\n'
            f'Content-Type: audio/wav\r\n\r\n').encode() + to_wav_bytes(x16, 16000) + f'\r\n--{boundary}--\r\n'.encode()
    req = urllib.request.Request(STT, body, {'Content-Type': f'multipart/form-data; boundary={boundary}'})
    return str(json.loads(urllib.request.urlopen(req, timeout=120).read()).get('text', '')).strip()


def measure(x, text):
    """Every measure for one clip; None for pitch measures of a runaway clip."""
    dur = len(x) / SR
    if dur > RUNAWAY_S:
        return {'failed': 'runaway', 'duration_s': dur}
    ts, fs = pitch_track(x)
    if len(fs) < 20:  # under 0.2 s of voiced speech: whispered, silent or broken
        return {'failed': 'no voice', 'duration_s': dur, 'wer': wer(text, transcribe(x))}
    return {
        'failed': None, 'duration_s': dur,
        'spread': pitch_spread(fs), 'range': pitch_range(fs),
        'end_rise': end_rise(ts, fs) if text.rstrip().endswith('?') else None,
        'wer': wer(text, transcribe(x)), 'rate_wps': len(words(text)) / dur,
    }


if __name__ == '__main__':
    t = np.arange(2 * SR) / SR
    # a steady 150 Hz tone: read at 150 Hz with near-zero spread
    ts, fs = pitch_track(0.3 * np.sin(2 * np.pi * 150 * t))
    assert abs(np.median(fs) - 150) < 3 and pitch_spread(fs) < 0.2, (np.median(fs), pitch_spread(fs))
    # a tone swinging ±4 semitones (sine), whose true spread is 4/sqrt(2) = 2.83
    st_true = 4 * np.sin(2 * np.pi * 0.5 * t)
    phase = 2 * np.pi * np.cumsum(150 * 2 ** (st_true / 12)) / SR
    ts, fs = pitch_track(0.3 * np.sin(phase))
    assert abs(pitch_spread(fs) - 4 / np.sqrt(2)) < 0.3, pitch_spread(fs)
    # a rise at the end: last 0.4 s 3 semitones up reads as about +3
    st_end = np.where(t > 1.6, 3.0, 0.0)
    ts, fs = pitch_track(0.3 * np.sin(2 * np.pi * np.cumsum(150 * 2 ** (st_end / 12)) / SR))
    assert abs(end_rise(ts, fs) - 3) < 0.5, end_rise(ts, fs)
    assert wer('Hello there, friend.', 'hello there friend') == 0
    assert abs(wer('one two three four', 'one too three') - 0.5) < 1e-9
    # the server repeats itself exactly for a fixed seed
    body = {'model': 'qwen3-tts', 'voice': 'sohee', 'language': 'English', 'input': 'Is this the same?',
            'response_format': 'pcm', 'seed': 5}
    assert np.array_equal(synth(body), synth(body)), 'server not deterministic'
    # transcription works end to end
    x = synth(body)
    print('transcript:', transcribe(x), '| measures:', measure(x, body['input']))
    print('self-checks passed')
