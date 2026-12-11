# virality — "Virality Predictor" (31s, 1080x1920), feito a partir do prompt do Davi (11/12)
Composição: `src/custom/Virality.jsx` (id `Virality`). Mapa das cenas no topo do arquivo.
Voz: Edge pt-BR-AntonioNeural +30% gerada no Actions só com voz+tempos:
    gh api -X POST repos/davisnaider06/agente-conteudo/actions/workflows/render-reel.yml/dispatches -f ref=main \
      -f 'inputs[test_job]={"mode":"custom","name":"virality","voiceOnly":true,"tts":{"provider":"edge","voice":"pt-BR-AntonioNeural","rate":"+30%"}}'
    # branch previews: preview.mp4 é um tar com scene-0.mp3 + words-all.json
Render local:
    python video/scripts/custom_prep.py video/custom/virality/roteiro.txt scene-0.mp3 words-all.json /tmp/vp/pub
    python video/scripts/music.py 31 /tmp/vp/pub/music.wav 11   # e props.json "total": 31
    CONCURRENCY=4 node video/scripts/custom_render.mjs Virality /tmp/vp/pub saida.mp4
Fonte serifada: Instrument Serif (google/fonts) em ~/.fonts. Inter vem do sistema.
