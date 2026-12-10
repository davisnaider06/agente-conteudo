# Separa a voz de um MP4 já renderizado (Demucs) e mede o tempo de cada palavra (whisper).
# Uso: python stems.py <mp4> <outdir>  -> outdir/voice.wav + outdir/words.json
# Serve para reaproveitar a narração aprovada (voz clonada) numa composição nova sem gastar TTS.
import json, os, subprocess, sys
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
wav = os.path.join(out, "mix.wav")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "2", "-ar", "44100", wav], check=True)
subprocess.run([sys.executable, "-m", "demucs", "--two-stems=vocals", "-n", "htdemucs", "-o", os.path.join(out, "sep"), wav], check=True)
voc = os.path.join(out, "sep", "htdemucs", "mix", "vocals.wav")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", voc, "-ac", "1", "-ar", "44100", os.path.join(out, "voice.wav")], check=True)
from faster_whisper import WhisperModel
m = WhisperModel("small", compute_type="int8")
segs, _ = m.transcribe(os.path.join(out, "voice.wav"), language="pt", word_timestamps=True)
words = [{"text": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in s.words]
json.dump(words, open(os.path.join(out, "words.json"), "w"), ensure_ascii=False)
print("palavras:", len(words))
