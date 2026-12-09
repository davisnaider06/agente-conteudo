# Narração grátis com Edge TTS. Gera 1 mp3 por cena + tempos de cada palavra.
# Uso: python tts.py script.json public/  -> public/scene-<i>.mp3 e public/words.json
import asyncio, json, os, sys
import edge_tts

async def scene(text, voice, rate, out):
    com = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary", proxy=os.environ.get("TTS_PROXY"))
    words = []
    with open(out, "wb") as f:
        async for c in com.stream():
            if c["type"] == "audio":
                f.write(c["data"])
            elif c["type"] == "WordBoundary":
                # offset/duration vêm em unidades de 100 ns
                words.append({"text": c["text"], "start": c["offset"] / 1e7, "end": (c["offset"] + c["duration"]) / 1e7})
    return words

async def main():
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    outdir = sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    voice = spec.get("voice") or "pt-BR-AntonioNeural"
    rate = spec.get("rate") or "+8%"
    res = []
    for i, s in enumerate(spec["script"]["scenes"]):
        f = os.path.join(outdir, f"scene-{i}.mp3")
        for attempt in range(3):
            try:
                w = await scene(s["narration"], voice, rate, f)
                if w: break
            except Exception as e:
                print("tts retry", i, e, file=sys.stderr)
                await asyncio.sleep(2)
        else:
            raise SystemExit(f"TTS falhou na cena {i}")
        res.append({"audio": f"scene-{i}.mp3", "words": w, "duration": w[-1]["end"] + 0.45})
    json.dump(res, open(os.path.join(outdir, "words.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("tts ok", [round(r["duration"], 1) for r in res])

asyncio.run(main())
