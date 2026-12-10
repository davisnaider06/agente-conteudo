# Narração. Gera 1 mp3 por cena + tempo de cada palavra (para a legenda e a boca do mascote).
# Uso: python tts.py job.json public/  -> public/scene-<i>.mp3 e public/words.json
#      python tts.py --samples job.json outdir/  -> outdir/<provider>.mp3 (comparação de vozes)
# Provedores (job["tts"]["provider"]): edge (grátis), fish (Fish Audio), eleven (ElevenLabs).
import asyncio, base64, json, os, re, sys, urllib.error, urllib.request

WARN = []  # avisos que voltam para o bot (ex.: Fish sem crédito)

def post(url, headers, body, timeout=120):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **headers})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="ignore")[:600]
        raise RuntimeError(f"HTTP {e.code}: {detail}") from None

def mp3_duration(path):
    from mutagen.mp3 import MP3
    return MP3(path).info.length

def estimate_words(text, duration):
    # sem tempos do provedor: distribui pela quantidade de letras, com pausa depois de pontuação
    ws = text.split()
    weights = [len(w) + 2 + (4 if re.search(r"[.,!?;:]$", w) else 0) for w in ws]
    total, t, out = sum(weights), 0.05, []
    span = max(duration - 0.15, 0.5)
    for w, k in zip(ws, weights):
        d = span * k / total
        out.append({"text": w, "start": t, "end": t + d * 0.85})
        t += d
    return out

async def edge(text, cfg, out):
    import edge_tts
    com = edge_tts.Communicate(text, cfg.get("voice") or "pt-BR-AntonioNeural", rate=cfg.get("rate") or "+20%", pitch=cfg.get("pitch") or "+0Hz",
                               boundary="WordBoundary", proxy=os.environ.get("TTS_PROXY"))
    words = []
    with open(out, "wb") as f:
        async for c in com.stream():
            if c["type"] == "audio":
                f.write(c["data"])
            elif c["type"] == "WordBoundary":
                words.append({"text": c["text"], "start": c["offset"] / 1e7, "end": (c["offset"] + c["duration"]) / 1e7})
    return words

def fish(text, cfg, out):
    body = {"text": text, "format": "mp3"} if cfg.get("minimal") else {"text": text, "format": "mp3", "mp3_bitrate": 128, "latency": "normal", "prosody": {"speed": float(cfg.get("speed") or 1.05)}}
    if cfg.get("voice"):
        body["reference_id"] = cfg["voice"]
    audio = post("https://api.fish.audio/v1/tts", {"Authorization": f"Bearer {cfg['key']}", "model": cfg.get("model") or "s2.1-pro"}, body)
    open(out, "wb").write(audio)
    return estimate_words(text, mp3_duration(out))

def eleven(text, cfg, out):
    voice = cfg.get("voice") or "JBFqnCBsd6RMkjVDRZzb"
    res = json.loads(post(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128",
                          {"xi-api-key": cfg["key"]}, {"text": text, "model_id": cfg.get("model") or "eleven_multilingual_v2", "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": float(cfg.get("speed") or 1.12)}}))
    open(out, "wb").write(base64.b64decode(res["audio_base64"]))
    al = res.get("alignment") or res.get("normalized_alignment")
    if not al:
        return estimate_words(text, mp3_duration(out))
    # junta caracteres em palavras
    words, cur, st = [], "", None
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if cur: words.append({"text": cur, "start": st, "end": last})
            cur, st = "", None
        else:
            if st is None: st = s
            cur += ch; last = e
    if cur: words.append({"text": cur, "start": st, "end": last})
    return words

async def speak_once(text, cfg, out):
    p = cfg.get("provider") or "edge"
    last = None
    for attempt in range(3):
        try:
            if p == "fish": w = fish(text, cfg, out)
            elif p == "eleven": w = eleven(text, cfg, out)
            else: w = await edge(text, cfg, out)
            if w: return w
        except Exception as e:
            last = e
            print(f"tts {p} tentativa {attempt + 1}:", e, file=sys.stderr)
            if "HTTP 40" in str(e): break  # erro de conta/chave: repetir não adianta
            await asyncio.sleep(2)
    raise RuntimeError(f"{p}: {last}")

async def speak(text, cfg, out, fallback=True):
    """Tenta o provedor configurado; Fish sem crédito (402) tenta o modelo grátis; se tudo falhar, usa Edge."""
    try:
        return await speak_once(text, cfg, out)
    except RuntimeError as e:
        err = str(e)
    if cfg.get("provider") == "fish" and "402" in err and cfg.get("model") != "s2.1-pro-free":
        try:
            cfg["model"] = "s2.1-pro-free"  # vale para as próximas cenas também (não tenta o pago de novo)
            print("tts fish: sem crédito, tentando o modelo grátis s2.1-pro-free", file=sys.stderr)
            try:
                w = await speak_once(text, cfg, out)
            except RuntimeError:
                cfg["minimal"] = True  # modelo grátis pode recusar opções extras: só texto + voz
                w = await speak_once(text, cfg, out)
            msg = "Fish Audio sem crédito na API (402): usei o modelo grátis s2.1-pro-free"
            if msg not in WARN: WARN.append(msg)
            return w
        except RuntimeError as e2:
            err = f"{err} | modelo grátis: {e2}"
    if not fallback or (cfg.get("provider") or "edge") == "edge":
        raise SystemExit(f"TTS falhou: {err}")
    msg = f"voz {cfg.get('provider')} falhou ({err[:160]}), usei a voz grátis"
    if msg not in WARN: WARN.append(msg)
    return await speak_once(text, {"provider": "edge"}, out)

def silences(path):
    import subprocess
    err = subprocess.run(["ffmpeg", "-i", path, "-af", "silencedetect=n=-38dB:d=0.12", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([0-9.]+)", err)]
    en = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", err)]
    return list(zip(st, en))

def with_stop(t):
    t = t.strip()
    return t if re.search(r"[.!?…]$", t) else (t[:-1] if t.endswith((",", ":", ";")) else t) + "."

async def joined(scenes, cfg, outdir):
    import subprocess
    texts = [with_stop(s["narration"]) for s in scenes]
    full = os.path.join(outdir, "full.mp3")
    words = await speak(" ".join(texts), dict(cfg), full)
    total = mp3_duration(full)
    # fronteira estimada de cada cena = fim da última palavra dela; ajusta para a pausa real mais próxima
    counts = [len(t.split()) for t in texts]
    if len(words) != sum(counts): words = estimate_words(" ".join(texts), total)
    sil = silences(full)
    cuts, k = [0.0], 0
    for n in counts[:-1]:
        k += n
        est = words[k - 1]["end"]
        near = [(abs((a + b) / 2 - est), (a + b) / 2) for a, b in sil if abs((a + b) / 2 - est) < 0.9 and (a + b) / 2 > cuts[-1] + 0.4]
        cuts.append(min(near)[1] if near else est + 0.05)
    cuts.append(total)
    res, k = [], 0
    for i, s in enumerate(scenes):
        a, b = cuts[i], cuts[i + 1]
        f = os.path.join(outdir, f"scene-{i}.mp3")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-i", full, "-c:a", "libmp3lame", "-q:a", "3", f], check=True)
        ws = [{"text": w["text"], "start": max(0.0, w["start"] - a), "end": max(0.05, w["end"] - a)} for w in words[k:k + counts[i]]]
        k += counts[i]
        if not ws: raise RuntimeError(f"cena {i} sem palavras")
        dur = b - a
        res.append({"audio": f"scene-{i}.mp3", "words": ws, "duration": max(float(s.get("min", 0)), dur + float(s.get("tail", 0.1)) * 0.3)})
    return res

async def main():
    samples = sys.argv[1] == "--samples"
    args = sys.argv[2:] if samples else sys.argv[1:]
    job = json.load(open(args[0], encoding="utf-8"))
    outdir = args[1]
    os.makedirs(outdir, exist_ok=True)
    if samples:
        for cfg in job["providers"]:
            name = cfg.get("label") or cfg["provider"]
            try:
                await speak(job["text"], cfg, os.path.join(outdir, f"{name}.mp3"), fallback=False)
                print("amostra ok", name)
            except SystemExit as e:
                print("amostra falhou", name, e, file=sys.stderr)
                WARN.append(f"{name}: {e}")
        json.dump(WARN, open(os.path.join(outdir, "warnings.json"), "w", encoding="utf-8"), ensure_ascii=False)
        return
    cfg = job.get("tts") or {"provider": "edge", "voice": job.get("voice")}
    scenes = job["script"]["scenes"]
    # narração corrida: o roteiro inteiro numa chamada só (entonação de quem conta, não de quem lê lista),
    # depois fatiada por cena nas pausas reais do áudio. Só quando todas as cenas usam a mesma voz.
    if len(scenes) > 1 and not any(s.get("tts") for s in scenes) and os.environ.get("TTS_JOINED") != "off":
        try:
            res = await joined(scenes, cfg, outdir)
            json.dump(res, open(os.path.join(outdir, "words.json"), "w", encoding="utf-8"), ensure_ascii=False)
            json.dump(WARN, open(os.path.join(outdir, "warnings.json"), "w", encoding="utf-8"), ensure_ascii=False)
            print("tts ok (corrida)", cfg.get("provider") or "edge", [round(r["duration"], 1) for r in res])
            return
        except Exception as e:
            print("narração corrida falhou, indo cena a cena:", e, file=sys.stderr)
    res = []
    for i, s in enumerate(job["script"]["scenes"]):
        f = os.path.join(outdir, f"scene-{i}.mp3")
        scfg = {**cfg, **s["tts"]} if s.get("tts") else cfg  # voz por cena (personagens da história)
        w = await speak(s["narration"], scfg, f)
        tail = float(s.get("tail", 0.22))
        res.append({"audio": f"scene-{i}.mp3", "words": w, "duration": max(float(s.get("min", 0)), w[-1]["end"] + tail)})
    json.dump(res, open(os.path.join(outdir, "words.json"), "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(WARN, open(os.path.join(outdir, "warnings.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("tts ok", cfg.get("provider") or "edge", [round(r["duration"], 1) for r in res])

asyncio.run(main())
