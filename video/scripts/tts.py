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
    body = {"text": text, "format": "mp3"} if cfg.get("minimal") else {"text": text, "format": "mp3", "mp3_bitrate": 128, "latency": "normal", "prosody": {"speed": float(cfg.get("speed") or 1.15)}}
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
