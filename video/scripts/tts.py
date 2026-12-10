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
    # s3-pro (mesmo preço do s2.1-pro): normaliza horários, números e siglas sozinho e escolhe a amostragem;
    # language pt-BR evita leitura com sotaque/regras de outro idioma quando a frase tem palavra em inglês (WhatsApp, Instagram)
    model = cfg.get("model") or "s3-pro"
    if cfg.get("minimal"):
        body = {"text": text, "format": "mp3"}
    else:
        body = {"text": text, "format": "mp3", "mp3_bitrate": 128, "latency": "normal", "normalize": True,
                "chunk_length": 300, "prosody": {"speed": float(cfg.get("speed") or 1.05)}}
        if model.startswith("s3"):
            body["language"] = "pt-BR"
        else:
            body.update({"temperature": 0.6, "top_p": 0.6})  # mais estável (menos palavra "inventada"); no s3 é automático
    if cfg.get("voice"):
        body["reference_id"] = cfg["voice"]
    try:
        audio = post("https://api.fish.audio/v1/tts", {"Authorization": f"Bearer {cfg['key']}", "model": model}, body)
    except RuntimeError as e:
        # s3 recusou (voz/idioma/parâmetro): volta pro s2.1-pro que já funcionava, e fica nele nas próximas chamadas
        if model.startswith("s3") and re.search(r"HTTP 4(00|04|22)", str(e)):
            print(f"tts fish {model} recusou ({str(e)[:160]}), usando s2.1-pro", file=sys.stderr)
            cfg["model"] = "s2.1-pro-free" if model.endswith("free") else "s2.1-pro"
            return fish(text, cfg, out)
        raise
    open(out, "wb").write(audio)
    return estimate_words(text, mp3_duration(out))

def get_json(url, key):
    req = urllib.request.Request(url, headers={"xi-api-key": key})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def eleven_pick(cfg):
    """Sem ELEVEN_VOICE_ID: escolhe a voz brasileira mais usada da biblioteca (narração, masculina) e põe na conta.
    Plano grátis não usa voz da biblioteca pela API: aí cai numa voz pronta (premade), que fala PT no multilingual."""
    key = cfg["key"]
    try:
        mine = get_json("https://api.elevenlabs.io/v1/voices", key).get("voices", [])
        own = [v for v in mine if v.get("category") in ("cloned", "professional", "generated") and re.search(r"portug|brazil|pt", json.dumps(v.get("labels") or {}) + (v.get("name") or ""), re.I)]
        if own: return own[0]["voice_id"], own[0]["name"]
    except Exception as e:
        mine = []; print("eleven: lista de vozes falhou", e, file=sys.stderr)
    for q in ("&gender=male&use_cases=narrative_story", "&use_cases=social_media", ""):
        try:
            sh = get_json(f"https://api.elevenlabs.io/v1/shared-voices?page_size=5&language=pt&accent=brazilian&sort=usage_character_count_1y{q}", key).get("voices", [])
        except Exception as e:
            print("eleven: busca na biblioteca falhou", e, file=sys.stderr); sh = []
        for v in sh:
            try:
                if not any(m["voice_id"] == v["voice_id"] for m in mine):
                    post(f"https://api.elevenlabs.io/v1/voices/add/{v['public_owner_id']}/{v['voice_id']}", {"xi-api-key": key}, {"new_name": v["name"][:40]})
                post(f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}?output_format=mp3_44100_128", {"xi-api-key": key}, {"text": "Teste.", "model_id": cfg.get("model") or "eleven_multilingual_v2"})
                return v["voice_id"], f"{v['name']} (biblioteca, PT-BR)"
            except Exception as e:
                print("eleven: voz da biblioteca recusada", v.get("name"), str(e)[:200], file=sys.stderr)
                if re.search(r"HTTP 40[12]", str(e)): break  # plano grátis/sem permissão: não adianta tentar outras
        else:
            continue
        break
    pre = {v["name"].split(" ")[0]: v["voice_id"] for v in mine if v.get("category") == "premade"}
    for n in ("Liam", "Brian", "Will", "Chris", "Eric", "Adam", "George"):
        if n in pre: return pre[n], f"{n} (voz pronta do ElevenLabs)"
    return "JBFqnCBsd6RMkjVDRZzb", "George (voz pronta do ElevenLabs)"

def eleven(text, cfg, out):
    if not cfg.get("voice"):
        cfg["voice"], name = eleven_pick(cfg)
        print("eleven: voz escolhida", name, cfg["voice"])
        WARN.append(f"Voz ElevenLabs escolhida: {name}, id {cfg['voice']}. Para fixar: ELEVEN_VOICE_ID no Render ou /voz eleven <id>")
    voice = cfg["voice"]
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
    if cfg.get("provider") == "fish" and "402" in err and not (cfg.get("model") or "").endswith("-free"):
        try:
            cfg["model"] = "s3-pro-free" if (cfg.get("model") or "s3").startswith("s3") else "s2.1-pro-free"  # vale para as próximas cenas também (não tenta o pago de novo)
            print("tts fish: sem crédito, tentando o modelo grátis", cfg["model"], file=sys.stderr)
            try:
                w = await speak_once(text, cfg, out)
            except RuntimeError:
                cfg["minimal"] = True  # modelo grátis pode recusar opções extras: só texto + voz
                w = await speak_once(text, cfg, out)
            msg = f"Fish Audio sem crédito na API (402): usei o modelo grátis {cfg['model']}"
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

def norm(w):
    return re.sub(r"[^0-9a-zà-ú]", "", w.lower())

def spoken(t):
    # só para a VOZ (a legenda continua com o texto original): aspas fazem o Fish mudar de tom/pausar,
    # palavra em CAIXA ALTA às vezes sai soletrada. Não muda a quantidade de palavras.
    t = re.sub(r"(?<=[0-9A-Za-zÀ-ú]) [‘'](?=[0-9A-Za-zÀ-ú])", ", ", t)  # pensa 'queria... -> pensa, queria (fala interna)
    t = re.sub(r"[\"“”‘’]|(?<![0-9A-Za-zÀ-ú])'|'(?![0-9A-Za-zÀ-ú])", "", t)
    return re.sub(r"\b[A-ZÀ-Ú]{3,}\b", lambda m: m.group(0).lower(), t)

def joined_text(scenes):
    # a frase pode continuar na cena seguinte ("separa em quatro partes:" -> "a história, o personagem...").
    # Antes toda cena ganhava ponto final e a voz "fechava" a frase no meio. Agora a pontuação fica a escrita;
    # só ganha ponto a cena sem pontuação nenhuma cuja próxima começa com maiúscula.
    texts = [s["narration"].strip() for s in scenes]
    out = []
    for i, t in enumerate(texts):
        nxt = texts[i + 1] if i + 1 < len(texts) else ""
        if not re.search(r"[.!?…,:;]$", t) and (not nxt or nxt[:1].isupper()):
            t += "."
        out.append(t)
    return out

def whisper_words(path):
    # tempo REAL de cada palavra no áudio (o Fish não devolve tempos; a estimativa errava o corte e picotava a fala)
    try:
        import subprocess, numpy as np
        from faster_whisper import WhisperModel
    except Exception as e:
        print("tts: sem faster-whisper, corte estimado:", e, file=sys.stderr)
        return None
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    segs, _ = WhisperModel("small", compute_type="int8").transcribe(audio, language="pt", word_timestamps=True)
    return [{"text": w.word.strip(), "start": w.start, "end": w.end} for sg in segs for w in (sg.words or []) if w.word.strip()]

def map_words(script_words, heard, total):
    # liga cada palavra do roteiro à palavra ouvida (difflib); as que não casam são interpoladas entre vizinhas
    import difflib
    a, b = [norm(w) for w in script_words], [norm(w["text"]) for w in heard]
    st, en = [None] * len(a), [None] * len(a)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            st[blk.a + k], en[blk.a + k] = heard[blk.b + k]["start"], heard[blk.b + k]["end"]
    ok = sum(x is not None for x in st)
    if ok < len(a) * 0.6: return None
    known = [i for i in range(len(a)) if st[i] is not None]
    for i in range(len(a)):
        if st[i] is not None: continue
        lo = max([k for k in known if k < i], default=None); hi = min([k for k in known if k > i], default=None)
        t0 = en[lo] if lo is not None else 0.05; t1 = st[hi] if hi is not None else total - 0.1
        n = (hi if hi is not None else len(a)) - (lo if lo is not None else -1)
        pos = i - (lo if lo is not None else -1)
        st[i] = t0 + (t1 - t0) * (pos - 1) / n; en[i] = t0 + (t1 - t0) * pos / n
    miss = [script_words[i] for i in range(len(a)) if i not in set(known)]
    print(f"tts: tempos reais em {ok}/{len(a)} palavras; o whisper ouviu diferente: {miss[:20]}", file=sys.stderr)
    print("tts: ouvido:", " ".join(w["text"] for w in heard)[:900], file=sys.stderr)
    return [{"text": w, "start": st[i], "end": en[i]} for i, w in enumerate(script_words)]

async def joined(scenes, cfg, outdir):
    import subprocess
    texts = joined_text(scenes)
    full = os.path.join(outdir, "full.mp3")
    words = await speak(spoken(" ".join(texts)), dict(cfg), full)
    total = mp3_duration(full)
    script_words = " ".join(texts).split()
    counts = [len(t.split()) for t in texts]
    heard = whisper_words(full)
    real = map_words(script_words, heard, total) if heard else None
    if real: words = real
    elif len(words) != sum(counts): words = estimate_words(" ".join(texts), total)
    else: words = [{**w, "text": t} for w, t in zip(words, script_words)]  # legenda com o texto original
    cuts, k = [0.0], 0
    if real:
        # corte no meio do respiro entre a última palavra da cena e a primeira da próxima: nunca no meio de palavra
        for n in counts[:-1]:
            k += n
            cuts.append((words[k - 1]["end"] + words[k]["start"]) / 2)
    else:
        sil = silences(full)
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
        # fade curtinho nas pontas: sem estalo na emenda das cenas
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-i", full,
                        "-af", f"afade=t=in:d=0.012,afade=t=out:st={max(0, b - a - 0.015):.3f}:d=0.015", "-c:a", "libmp3lame", "-q:a", "3", f], check=True)
        ws = [{"text": w["text"], "start": max(0.0, w["start"] - a), "end": max(0.05, w["end"] - a)} for w in words[k:k + counts[i]]]
        k += counts[i]
        if not ws: raise RuntimeError(f"cena {i} sem palavras")
        # sem silêncio extra entre cenas quando a frase continua (vírgula, dois-pontos): antes somava pausa e quebrava o ritmo
        cont = i + 1 < len(scenes) and not re.search(r"[.!?…]$", texts[i])
        res.append({"audio": f"scene-{i}.mp3", "words": ws, "duration": max(float(s.get("min", 0)), (b - a) + (0 if cont else float(s.get("tail", 0.1)) * 0.3))})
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
