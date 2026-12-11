# Trilha clara de comercial (estilo da referência do banco digital): pop leve a 120 bpm, kick macio, palma no 2 e 4,
# acordes em pluck no contratempo, baixo, shaker, sino; respiros nos cortes grandes e "hit" no logo.
# Uso: python bright_music.py <segundos> <saida.wav> <respiros em s separados por vírgula> <hit_logo_s>
import sys, wave
import numpy as np
SR = 44100
dur = float(sys.argv[1]); out = sys.argv[2]
breaths = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 and sys.argv[3] else []
hit = float(sys.argv[4]) if len(sys.argv) > 4 else None
n = int((dur + 0.5) * SR); t = np.arange(n) / SR
L = np.zeros(n); R = np.zeros(n)
rng = np.random.default_rng(7)
bpm = 120; beat = 60 / bpm; bar = beat * 4
def put(sig, at, g=1.0, pan=0.0):
    i = int(at * SR)
    if i >= n or i < 0: return
    j = min(n, i + len(sig)); s = sig[:j - i] * g
    L[i:j] += s * (1 - pan) ** 0.5 * 1.0; R[i:j] += s * (1 + pan) ** 0.5 * 1.0
def X(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def quiet(s): return any(b - 0.35 < s < b + 0.05 for b in breaths) or (hit is not None and hit - 0.45 < s < hit)
def kick():
    x = X(0.35); f = 50 + 90 * np.exp(-x * 40)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 9)
def clap():
    x = X(0.25); nz = rng.standard_normal(len(x))
    nz = np.convolve(nz, [1, -0.9], 'same')
    e = sum(np.where(x >= d, np.exp(-(x - d) * 60), 0) for d in (0, 0.01, 0.022)) + np.exp(-x * 14) * 0.4
    return nz * e * 0.25
def shaker():
    x = X(0.06); nz = np.convolve(rng.standard_normal(len(x)), [1, -1], 'same')
    return nz * np.sin(np.pi * x / 0.06) * 0.06
def pluck(m, d=0.32):
    x = X(d); f = hz(m)
    s = (np.sin(2 * np.pi * f * x) + 0.35 * np.sin(4 * np.pi * f * x) + 0.12 * np.sin(6 * np.pi * f * x))
    return s * np.minimum(1, x / 0.004) * np.exp(-x * 9)
def bell(m, d=1.2):
    x = X(d); f = hz(m)
    s = np.sin(2 * np.pi * f * x + 1.2 * np.sin(2 * np.pi * f * 3.5 * x) * np.exp(-x * 4))
    return s * np.exp(-x * 3.2) * np.minimum(1, x / 0.003)
def bass(m, d):
    x = X(d); f = hz(m)
    s = np.sin(2 * np.pi * f * x) + 0.25 * np.sin(4 * np.pi * f * x)
    return np.tanh(s * 1.4) * np.minimum(1, x / 0.01) * np.exp(-x * 2.5)
def pad(ms, d):
    x = X(d)
    s = sum(np.sin(2 * np.pi * hz(m) * x * (1 + k * 0.0015)) for m in ms for k in (-1, 1))
    return s * np.minimum(1, x / 0.4) * np.minimum(1, (d - x) / 0.5) / (len(ms) * 2)
# D  A  Bm  G (I V vi IV em Ré)
prog = [(50, [62, 66, 69]), (45, [61, 64, 69]), (47, [62, 66, 71]), (43, [62, 67, 71])]
melody = [78, 76, 74, 76, 78, 81, 78, 76]
k = 0; s = 0.0
while s < dur:
    ci = int(s / bar) % 4; root, ch = prog[ci]
    pos = round((s % bar) / (beat / 2))  # colcheia no compasso (0..7)
    intro = s < 1.6
    if not quiet(s):
        if pos % 2 == 0: put(kick(), s, 0.75 if not intro else 0.5)
        if pos in (2, 6) and not intro: put(clap(), s, 1.0, 0.1)
        if pos % 2 == 1:
            for m in ch: put(pluck(m + 12), s, 0.07, -0.3 if m == ch[0] else 0.3)
        if pos in (0, 3, 6): put(bass(root, beat * 0.9), s, 0.3)
        if pos == 0 and int(s / bar) % 2 == 0 and s > 5.7: put(bell(melody[int(s / bar) % 8]), s + beat * 1.5, 0.06, 0.4)
    for q in range(2):
        ss = s + q * beat / 4
        if not quiet(ss) and not intro: put(shaker(), ss, 0.9 if q else 0.5, 0.5)
    if pos == 0 and not quiet(s): put(pad([m + 12 for m in ch], bar), s, 0.05)
    s += beat / 2
for b in breaths:  # sobe antes de cada respiro, como os cortes da referência
    x = X(0.5); nz = np.convolve(rng.standard_normal(len(x)), np.ones(30) / 30, 'same')
    put(nz * (x / 0.5) ** 2 * 0.5, b - 0.85, 1.0)
if hit is not None:
    x = X(3.5); f = 40 + 60 * np.exp(-x * 12)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.6)
    put(boom, hit, 0.7)
    for m in (62, 66, 69, 74, 78): put(bell(m, 3.5), hit, 0.05)
    put(pad([62, 66, 69, 74], dur - hit + 0.3), hit, 0.12)
mix = np.stack([L, R], 1)
mix *= np.clip((dur + 0.3 - t) / 0.8, 0, 1)[:, None]
mix = np.tanh(mix * 1.2) * 0.8
pcm = (mix * 32767).astype(np.int16)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('trilha ok', dur)
