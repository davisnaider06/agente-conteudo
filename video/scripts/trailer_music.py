# Trilha de anúncio curto (estilo trailer eletrônico escuro, como a referência do anúncio da Insert):
# kick grave a 128 bpm, baixo pulsando em semicolcheia, chimbal, "boom" + reverso nos cortes e um respiro antes do logo.
# Uso: python trailer_music.py <segundos> <saida.wav> <cortes em s separados por vírgula> [drop_em_s]
import sys, wave
import numpy as np
SR = 44100
dur = float(sys.argv[1]); out = sys.argv[2]
cuts = [float(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else []
drop = float(sys.argv[4]) if len(sys.argv) > 4 else None
n = int((dur + 0.5) * SR); t = np.arange(n) / SR
mix = np.zeros(n)
rng = np.random.default_rng(3)
beat = 60 / 128
def env(length, a=0.002, d=0.2):
    x = np.arange(int(length * SR)) / SR
    return np.minimum(1, x / a) * np.exp(-x / d)
def put(sig, at, gain=1.0):
    i = int(at * SR)
    if i >= n: return
    j = min(n, i + len(sig)); mix[i:j] += sig[:j - i] * gain
def kick():
    x = np.arange(int(0.45 * SR)) / SR
    f = 45 + 110 * np.exp(-x * 35)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 7)
def hat():
    x = rng.standard_normal(int(0.05 * SR)); x = np.diff(np.concatenate([[0], x]))
    return x * env(0.05, 0.0005, 0.012) * 0.3
def boom():
    x = np.arange(int(2.2 * SR)) / SR
    f = 32 + 70 * np.exp(-x * 9)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 2.2)
    noise = rng.standard_normal(len(x)) * np.exp(-x * 18) * 0.25
    return np.tanh((s + noise) * 1.6)
def reverse_swell(length=0.6):
    x = rng.standard_normal(int(length * SR))
    k = np.ones(40) / 40; x = np.convolve(x, k, 'same')
    e = np.linspace(0, 1, len(x)) ** 3
    return x * e * 0.9
quiet = lambda s: drop is not None and drop - 0.6 < s < drop
# baixo: nota grave pulsando
for k in range(int(dur / (beat / 4))):
    s = k * beat / 4
    if quiet(s) or s > dur: continue
    note = [36.71, 36.71, 43.65, 32.70][int(s / (beat * 4)) % 4]
    x = np.arange(int(beat / 4 * SR)) / SR
    saw = 2 * ((x * note) % 1) - 1 + 0.5 * (2 * ((x * note * 2.003) % 1) - 1)
    put(np.tanh(saw * 2) * np.exp(-x * 14) * 0.22, s)
for k in range(int(dur / beat) + 1):
    s = k * beat
    if quiet(s): continue
    put(kick(), s, 0.9)
    put(hat(), s + beat / 2, 1.0)
    if k % 2: put(hat(), s + beat / 4, 0.6); put(hat(), s + 3 * beat / 4, 0.6)
for c in cuts:
    put(boom(), c, 0.8)
    put(reverse_swell(), max(0, c - 0.6), 0.5)
if drop is not None:
    put(boom(), drop, 1.1)
# pad escuro de fundo
pad = sum(np.sin(2 * np.pi * f * t + np.sin(t * 0.7 + i) * 0.4) for i, f in enumerate([73.4, 110, 146.8, 174.6])) * 0.03
mix += pad * np.clip(t / 1.5, 0, 1)
mix *= np.clip((dur + 0.4 - t) / 0.6, 0, 1)
mix = np.tanh(mix * 1.1) * 0.85
pcm = (mix * 32767).astype(np.int16)
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('trilha ok', dur, 'cortes', cuts)
