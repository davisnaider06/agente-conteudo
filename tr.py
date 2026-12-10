import json, os, subprocess, sys, numpy as np
from faster_whisper import WhisperModel
m = WhisperModel("medium", device="cpu", compute_type="int8")
os.makedirs("out", exist_ok=True)
for f in sorted(os.listdir("vids")):
    pcm = subprocess.run(["ffmpeg","-loglevel","error","-i","vids/"+f,"-ac","1","-ar","16000","-f","s16le","-"],capture_output=True).stdout
    a = np.frombuffer(pcm, np.int16).astype(np.float32)/32768.0
    segs,_ = m.transcribe(a, language="pt", word_timestamps=True, vad_filter=False)
    res=[]
    for s in segs:
        res.append({"start":round(s.start,2),"end":round(s.end,2),"text":s.text,"words":[[round(w.start,2),round(w.end,2),w.word] for w in (s.words or [])]})
    json.dump(res, open("out/"+f+".json","w"), ensure_ascii=False, indent=0)
    print(f, len(res), flush=True)
