# Efeitos sonoros gerados por código (sem licença, sem custo) para as composições sob medida.
# Uso: python sfx2.py <pasta>  -> whoosh, glitch, impact, riser, pop, tick, type, ding, swipe, shutter (.wav)
import sys, os, wave
import numpy as np
SR = 44100
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(3)
def save(name, x):
    x = np.asarray(x, dtype=np.float64); x = x / max(1e-9, np.abs(x).max()) * 0.9
    fade = min(len(x), 220); x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(os.path.join(out, name + ".wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes())
def t(d): return np.arange(int(d * SR)) / SR
def lp(x, a):  # filtro passa-baixa de 1 polo com coeficiente variável (array ou escalar)
    y = np.zeros_like(x); a = np.broadcast_to(a, x.shape); acc = 0.0
    for i in range(len(x)): acc += a[i] * (x[i] - acc); y[i] = acc
    return y
def env(n, att, rel):
    e = np.ones(n); a = int(att * SR); r = int(rel * SR)
    if a: e[:a] = np.linspace(0, 1, a)
    if r: e[-r:] *= np.linspace(1, 0, r) ** 2
    return e
# whoosh: ruído com filtro que abre e fecha
tt = t(0.55); n = rng.standard_normal(len(tt)); sweep = np.sin(np.pi * tt / tt[-1]) ** 2
save("whoosh", lp(n, 0.02 + 0.35 * sweep) * sweep)
# swipe: whoosh curto e agudo
tt = t(0.25); n = rng.standard_normal(len(tt)); sw = np.sin(np.pi * tt / tt[-1]) ** 1.5
x = n - lp(n, 0.15); save("swipe", lp(x, 0.1 + 0.6 * sw) * sw)
# glitch: rajadas digitais curtas (bitcrush + tons quadrados)
tt = t(0.32); x = np.zeros(len(tt))
for k in range(7):
    s = int(rng.uniform(0, 0.27) * SR); L = int(rng.uniform(0.015, 0.05) * SR)
    f = rng.uniform(300, 2400); seg = np.sign(np.sin(2 * np.pi * f * np.arange(L) / SR)) * rng.uniform(0.4, 1)
    seg = np.round(seg * 4) / 4; x[s:s + L] += seg[: len(x[s:s + L])]
x += 0.3 * np.round(rng.standard_normal(len(tt)) * 3) / 3 * (rng.random(len(tt)) > 0.7)
save("glitch", x * env(len(tt), 0.002, 0.05))
# impact: grave que cai + estalo
tt = t(0.9); f = 90 * np.exp(-tt * 5) + 38; ph = 2 * np.pi * np.cumsum(f) / SR
x = np.sin(ph) * np.exp(-tt * 4.5) + 0.5 * lp(rng.standard_normal(len(tt)), 0.25) * np.exp(-tt * 30)
save("impact", np.tanh(x * 2.2))
# riser: ruído + tom subindo
tt = t(1.3); f = 200 + 1400 * (tt / tt[-1]) ** 2; ph = 2 * np.pi * np.cumsum(f) / SR
x = 0.5 * np.sin(ph) + lp(rng.standard_normal(len(tt)), 0.05 + 0.5 * tt / tt[-1])
save("riser", x * (tt / tt[-1]) ** 2)
# pop: bolha
tt = t(0.12); f = 900 * np.exp(-tt * 28) + 300; ph = 2 * np.pi * np.cumsum(f) / SR
save("pop", np.sin(ph) * np.exp(-tt * 38))
# tick: clique seco de interface
tt = t(0.04); save("tick", (rng.standard_normal(len(tt)) * 0.4 + np.sin(2 * np.pi * 3200 * tt)) * np.exp(-tt * 160))
# type: tecla
tt = t(0.06); save("type", lp(rng.standard_normal(len(tt)), 0.5) * np.exp(-tt * 90) + 0.4 * np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt * 200))
# ding: sino suave (acerto)
tt = t(0.9); x = sum(a * np.sin(2 * np.pi * f * tt) * np.exp(-tt * d) for f, a, d in [(1318, 1, 5), (2637, 0.35, 8), (1976, 0.25, 7)])
save("ding", x * env(len(tt), 0.003, 0.1))
# shutter: clique duplo de câmera
tt = t(0.18); x = np.zeros(len(tt))
for s in (0, 0.07):
    i = int(s * SR); L = int(0.03 * SR); x[i:i + L] += lp(rng.standard_normal(L), 0.6) * np.exp(-np.arange(L) / SR * 120)
save("shutter", x)
print("sfx ok")
