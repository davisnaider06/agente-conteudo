# Trilha de fundo gerada por código (sem direito autoral, sem custo). Muda a cada reel (semente).
# Uso: python music.py <segundos> <saida.wav> [semente]
# Pad com acordes + baixo + arpejo + bateria leve com "pumping" (sidechain). Se existir video/music/*.wav|mp3,
# o job.mjs usa a faixa da pasta no lugar desta.
import sys, wave
import numpy as np

SR = 44100
dur = float(sys.argv[1]) + 1.0
out = sys.argv[2]
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 7
rng = np.random.default_rng(seed)

bpm = float(rng.choice([96, 100, 104, 108]))
beat = 60.0 / bpm
bar = beat * 4
n = int(dur * SR)
t = np.arange(n) / SR

root = int(rng.choice([45, 47, 48, 50, 52, 53]))  # A2..F3 (MIDI)
PROGS = [[0, 7, 9, 5], [9, 5, 0, 7], [0, 9, 5, 7], [9, 7, 5, 7]]  # I-V-vi-IV etc. em semitons a partir da tônica
prog = PROGS[int(rng.integers(len(PROGS)))]
MAJOR = [0, 2, 4, 5, 7, 9, 11]

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

def chord(deg_semis):
    # tríade diatônica a partir do grau (semitons) na escala maior
    i = MAJOR.index(deg_semis % 12)
    return [MAJOR[(i + k) % 7] + 12 * ((i + k) // 7) for k in (0, 2, 4)]

def lowpass(x, cutoff):
    # filtro passa-baixa de 1 polo (sem scipy)
    from itertools import accumulate
    a = np.exp(-2 * np.pi * cutoff / SR)
    return np.fromiter(accumulate(x, lambda p, v: a * p + (1 - a) * v), dtype=np.float64, count=len(x))

def env_adsr(length, a, r):
    e = np.ones(length)
    na, nr = min(int(a * SR), length // 2), min(int(r * SR), length // 2)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e

pad = np.zeros(n); bass = np.zeros(n); arp = np.zeros(n); drums = np.zeros(n)
nbars = int(np.ceil(dur / bar))
for b in range(nbars):
    deg = prog[b % 4]
    notes = [root + 12 + s for s in chord(deg)]
    s0 = int(b * bar * SR); s1 = min(n, int((b + 1) * bar * SR))
    if s0 >= n: break
    L = s1 - s0; tt = np.arange(L) / SR
    e = env_adsr(L, 0.25, 0.3)
    for m in notes:
        f = hz(m)
        for det in (-0.12, 0.12):  # dois osciladores levemente desafinados = pad largo
            ff = f * 2 ** (det / 12)
            pad[s0:s1] += e * (np.sin(2 * np.pi * ff * tt) + 0.3 * np.sin(4 * np.pi * ff * tt) + 0.12 * np.sin(6 * np.pi * ff * tt))
    # baixo: tônica do acorde nos tempos 1 e 3
    for k in (0, 2):
        bs = s0 + int(k * beat * SR); be = min(n, bs + int(beat * 1.6 * SR))
        if bs >= n: continue
        tb = np.arange(be - bs) / SR
        fb = hz(root - 12 + chord(deg)[0])
        bass[bs:be] += np.sin(2 * np.pi * fb * tb) * np.exp(-tb * 2.2) * env_adsr(be - bs, 0.01, 0.05)
    # arpejo em colcheias (a partir do 2º compasso, para entrar aos poucos)
    if b >= 1:
        pattern = [0, 1, 2, 1, 0, 2, 1, 2] if b % 2 else [0, 2, 1, 2, 0, 1, 2, 1]
        for k, idx in enumerate(pattern):
            as_ = s0 + int(k * beat / 2 * SR); ae = min(n, as_ + int(0.5 * SR))
            if as_ >= n: continue
            ta = np.arange(ae - as_) / SR
            fa = hz(notes[idx] + 12)
            arp[as_:ae] += (np.sin(2 * np.pi * fa * ta) + 0.25 * np.sin(4 * np.pi * fa * ta)) * np.exp(-ta * 9)

# bateria: bumbo em todo tempo, palma no 2 e 4, chimbal no contratempo (entra depois de 1 compasso)
nbeats = int(dur / beat) + 1
kick_env = np.zeros(n)
for k in range(nbeats):
    s = int(k * beat * SR)
    if s >= n: break
    if k >= 4:
        L = min(int(0.35 * SR), n - s); tk = np.arange(L) / SR
        f = 50 + 70 * np.exp(-tk * 30)
        drums[s:s + L] += 0.9 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tk * 9)
        if k % 4 in (1, 3):
            Lc = min(int(0.18 * SR), n - s); tc = np.arange(Lc) / SR
            noise = rng.standard_normal(Lc)
            noise = noise - np.concatenate([[0], noise[:-1]]) * 0.6
            drums[s:s + Lc] += 0.12 * noise * np.exp(-tc * 22)
        h = s + int(beat / 2 * SR)
        if h < n:
            Lh = min(int(0.05 * SR), n - h); th = np.arange(Lh) / SR
            noise = rng.standard_normal(Lh)
            noise = noise - np.concatenate([[0], noise[:-1]])
            drums[h:h + Lh] += 0.045 * noise * np.exp(-th * 70)
    # envelope do sidechain
    L = min(int(beat * SR), n - s); tk = np.arange(L) / SR
    kick_env[s:s + L] = 1 - 0.55 * np.exp(-tk * 7)

pad = lowpass(pad, 1400) * kick_env
arp = lowpass(arp, 3500)
drums = lowpass(drums, 7000)
mix_l = 0.20 * pad + 0.55 * bass + 0.16 * arp + 0.55 * drums
d = int(0.012 * SR)  # alarga o pad no estéreo
pad_r = np.concatenate([np.zeros(d), pad[:-d]])
mix_r = 0.20 * pad_r + 0.55 * bass + 0.16 * np.concatenate([np.zeros(d * 2), arp[:-d * 2]]) + 0.55 * drums
mix = np.stack([mix_l, mix_r], axis=1)
fade_in, fade_out = int(0.6 * SR), int(1.8 * SR)
mix[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
mix[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]
mix = np.tanh(mix / (np.max(np.abs(mix)) + 1e-9) * 1.2) * 0.85
pcm = (mix * 32767).astype(np.int16)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(f'musica ok {dur:.1f}s {bpm:.0f}bpm')
