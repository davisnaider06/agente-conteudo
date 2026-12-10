# Separa a voz de um MP4 já renderizado (Demucs) e mede o tempo de cada palavra (whisper).
# Uso: python stems.py <mp4> <outdir>  -> outdir/voice.wav + outdir/words.json
# Serve para reaproveitar a narração aprovada (voz clonada) numa composição nova sem gastar TTS.
import json, os, subprocess, sys, wave
import numpy as np
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
SR = 44100
raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", src, "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], check=True, capture_output=True).stdout
mix = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).T.copy()
import torch
from demucs.pretrained import get_model
from demucs.apply import apply_model
model = get_model("htdemucs"); model.eval()
x = torch.from_numpy(mix)
ref = x.mean(0)
with torch.no_grad():
    y = apply_model(model, ((x - ref.mean()) / ref.std())[None], split=True, overlap=0.25)[0]
y = y * ref.std() + ref.mean()
voc = y[model.sources.index("vocals")].mean(0).numpy()
voc = voc / max(1e-6, np.abs(voc).max()) * 0.95
with wave.open(os.path.join(out, "voice.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((voc * 32767).astype(np.int16).tobytes())
from faster_whisper import WhisperModel
m = WhisperModel("small", compute_type="int8")
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(out, "voice.wav"), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, capture_output=True).stdout
segs, _ = m.transcribe(np.frombuffer(pcm, dtype=np.float32), language="pt", word_timestamps=True)  # array: não depende do av
words = [{"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in s.words]
json.dump(words, open(os.path.join(out, "words.json"), "w"), ensure_ascii=False)
print("palavras:", len(words))
