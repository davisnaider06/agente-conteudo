# Gera a narração frase a frase no Fish (uma chamada por fala), corta silêncio, acelera se passar do tempo da cena.
# Uso: FISH_API_KEY=... python fish_lines.py <narracao.json> <voice_id> <pasta_public> [speed]
# Saída: <pub>/voz/NN.wav e imprime o trecho "voice" para o props.json.
import json, os, subprocess, sys, urllib.request
src, voice_id, pub = sys.argv[1], sys.argv[2], sys.argv[3]
speed = float(sys.argv[4]) if len(sys.argv) > 4 else 1.1
key = os.environ['FISH_API_KEY']
lines = json.load(open(src)); os.makedirs(os.path.join(pub, 'voz'), exist_ok=True)
out = []
def dur(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).strip())
for i, l in enumerate(lines):
    body = json.dumps({'text': l['text'], 'reference_id': voice_id, 'format': 'mp3', 'latency': 'normal', 'prosody': {'speed': speed}}).encode()
    req = urllib.request.Request('https://api.fish.audio/v1/tts', data=body, headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', 'model': 's1'})
    raw = os.path.join(pub, 'voz', f'{i:02d}.mp3'); open(raw, 'wb').write(urllib.request.urlopen(req, timeout=120).read())
    wav = os.path.join(pub, 'voz', f'{i:02d}.wav')
    trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', trim, '-ar', '44100', wav], check=True)
    d = dur(wav)
    if d > l['max']:
        k = min(1.35, d / l['max']); tmp = wav + '.t.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', f'atempo={k:.3f}', tmp], check=True); os.replace(tmp, wav)
        print(f'{i:02d} acelerada x{k:.2f} ({d:.2f}s -> {dur(wav):.2f}s, cabe {l["max"]}s)', file=sys.stderr)
    else:
        print(f'{i:02d} {d:.2f}s (cabe {l["max"]}s)', file=sys.stderr)
    out.append({'src': f'voz/{i:02d}.wav', 'at': l['at']})
print(json.dumps(out, ensure_ascii=False))
