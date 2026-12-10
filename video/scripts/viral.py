# Análise de viral (roda no GitHub Actions): baixa o vídeo, transcreve a fala (faster-whisper),
# conta os cortes de cena e monta uma folha com 16 quadros. Saída: JSON em <out>.
# Uso: python viral.py <url_ou_arquivo> <out.json> [link]
import base64, json, os, re, subprocess, sys, tempfile, urllib.request

src, out = sys.argv[1], sys.argv[2]
is_link = len(sys.argv) > 3 and sys.argv[3] == "link"
tmp = tempfile.mkdtemp()
video = os.path.join(tmp, "in.mp4")

if os.path.exists(src):
    video = src
elif is_link:  # link do Instagram/TikTok/YouTube
    subprocess.run(["yt-dlp", "-q", "-f", "mp4/best", "-o", video, src], check=True)
else:
    urllib.request.urlretrieve(src, video)

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video],
                           capture_output=True, text=True).stdout.strip() or 0)

# cortes de cena
log = subprocess.run(["ffmpeg", "-i", video, "-vf", "select='gt(scene,0.15)',showinfo", "-f", "null", "-"],
                     capture_output=True, text=True).stderr
cuts = len(re.findall(r"pts_time:", log))

# folha de quadros 4x4
sheet = os.path.join(tmp, "sheet.jpg")
fps = 16 / max(dur, 1)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", video, "-vf", f"fps={fps:.4f},scale=240:-1,tile=4x4",
                "-frames:v", "1", "-q:v", "4", sheet], check=True)

# fala
segments = []
try:
    from faster_whisper import WhisperModel
    model = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8")
    import numpy as np  # áudio decodificado pelo ffmpeg (evita o PyAV, que muda de API entre versões)
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", video, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    segs, _ = model.transcribe(audio, language="pt", vad_filter=True)
    segments = [{"start": s.start, "end": s.end, "text": s.text} for s in segs]
except Exception as e:  # sem fala ou falha: segue só com a imagem
    print("whisper:", e, file=sys.stderr)

json.dump({
    "duration": dur, "cuts": cuts, "segments": segments,
    "transcript": " ".join(s["text"].strip() for s in segments),
    "sheet": base64.b64encode(open(sheet, "rb").read()).decode() if os.path.exists(sheet) else None,
}, open(out, "w"), ensure_ascii=False)
print("viral:", round(dur), "s,", cuts, "cortes,", len(segments), "trechos de fala")
