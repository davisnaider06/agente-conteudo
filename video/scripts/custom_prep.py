# Prepara a pasta public/ de uma composição sob medida:
#  - SFX do Mixkit (video/referencias/sfx) cortados curtos em public/sfx2/<nome>.wav
#  - narração (voice.wav) + tempo de cada palavra -> props.json com as cenas do roteiro
# Uso: python custom_prep.py <roteiro.txt> <voice.wav> <words.json> <public/> [segundos_musica_seed]
# roteiro.txt: uma cena por linha, "fala | visual" (a fala é exatamente a narrada).
import json, os, re, subprocess, sys, difflib, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rot, voice, wordsf, pub = sys.argv[1:5]
os.makedirs(os.path.join(pub, "sfx2"), exist_ok=True)
REF = os.path.join(ROOT, "referencias", "sfx")
# nome -> (arquivo, início, duração máx.)
SFX = {"whoosh": ("whoosh-transicao.mp3", 0, 1.2), "swipe": ("pop-whoosh-leve.mp3", 0, 0.3), "glitch": ("glitch-eletrico-curto.mp3", 0, 0.6),
       "impact": ("impacto-whoosh-grave.mp3", 0, 2.0), "riser": ("riser-synth.mp3", 0, 1.4), "pop": ("pop-bolha.mp3", 0, 0.45),
       "tick": ("click-interface.mp3", 0, 0.25), "type": ("click-interface.mp3", 0, 0.12), "ding": ("sucesso-tom-software.mp3", 0, 1.6),
       "shutter": ("click-camera.mp3", 0, 0.4)}
for n, (f, ss, d) in SFX.items():
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(REF, f), "-af",
                    f"silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:{d},afade=t=out:st={max(0, d - 0.15)}:d=0.15", "-ac", "1", "-ar", "44100",
                    os.path.join(pub, "sfx2", n + ".wav")], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", voice, "-ac", "1", "-ar", "44100", os.path.join(pub, "voice.wav")], check=True)
def nz(s): return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
heard = json.load(open(wordsf))
lines = [l.split("|")[0].strip() for l in open(rot, encoding="utf-8") if l.strip()]
script = [(i, w) for i, l in enumerate(lines) for w in l.split()]
a = [nz(w) for _, w in script]; b = [nz(w["text"]) for w in heard]
sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
tm = [None] * len(script)
for op, i1, i2, j1, j2 in sm.get_opcodes():
    if op == "equal":
        for k in range(i2 - i1): tm[i1 + k] = (heard[j1 + k]["start"], heard[j1 + k]["end"])
    elif op == "replace" and j2 > j1:  # palavras ouvidas diferente: divide o trecho em partes iguais
        s0, e0 = heard[j1]["start"], heard[j2 - 1]["end"]; n = i2 - i1
        for k in range(n): tm[i1 + k] = (s0 + (e0 - s0) * k / n, s0 + (e0 - s0) * (k + 0.9) / n)
# buracos: interpola entre vizinhos
for k in range(len(tm)):
    if tm[k] is None:
        p = next((tm[j] for j in range(k - 1, -1, -1) if tm[j]), (0, 0)); q = next((tm[j] for j in range(k + 1, len(tm)) if tm[j]), (p[1] + 0.4, p[1] + 0.6))
        tm[k] = (p[1] + 0.02, min(q[0], p[1] + 0.35))
missing = sum(1 for op in sm.get_opcodes() if op[0] != "equal")
scenes = []
for i, l in enumerate(lines):
    ws = [{"text": w, "start": round(tm[k][0], 3), "end": round(tm[k][1], 3)} for k, (si, w) in enumerate(script) if si == i]
    scenes.append({"narration": l, "start": ws[0]["start"], "end": ws[-1]["end"], "words": ws})
total = max(h["end"] for h in heard) + 1.4
json.dump({"scenes": scenes, "voice": "voice.wav", "music": "music.wav", "total": total}, open(os.path.join(pub, "props.json"), "w"), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "music.py"), str(total), os.path.join(pub, "music.wav"), "11"], check=True)
import shutil; shutil.copy(os.path.join(ROOT, "assets", "mascots", "opus.png"), os.path.join(pub, "mascot.png"))
print(f"{len(scenes)} cenas, {len(script)} palavras, trechos não idênticos: {missing}, total {total:.1f}s")
