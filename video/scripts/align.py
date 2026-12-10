# Sincronia da legenda da história: a fala dos personagens vem do próprio clipe do Veo, então
# o tempo de cada palavra é medido no áudio do clipe (faster-whisper, word timestamps).
# uso: python3 align.py <saida.json> <clipe1.mp4> [clipe2.mp4 ...]
# saída: lista na mesma ordem: {"words": [{"text","start","end"}]} ou null se não achou fala
import json, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

out, clips = sys.argv[1], sys.argv[2:]
model = WhisperModel("small", compute_type="int8")
res = []
for c in clips:
    try:
        pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", c, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
        audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
        segs, _ = model.transcribe(audio, language="pt", word_timestamps=True, vad_filter=True)
        words = [{"text": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)} for s in segs for w in (s.words or []) if w.word.strip()]
        res.append({"words": words} if words else None)
    except Exception as e:
        print("align:", c, e, file=sys.stderr)
        res.append(None)
json.dump(res, open(out, "w"), ensure_ascii=False)
