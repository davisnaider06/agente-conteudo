# dois-segundos — motion 1 de dezembro (Insert): "Você tem 2 segundos"

Composição: `src/custom/DoisSegundos.jsx` (id `DoisSegundos`). Paleta preto + âmbar. Voz: Fish clonada (secrets do repo).
Imagens/vídeos são REAIS da Insert, tirados do repo site-filmmaker (não vão pro git aqui: repo público e pesado).

## Preparar public/ (local)
    SR=<site-filmmaker>/public/media/showreel.mp4 ; mkdir -p pub/clips pub/st
    cortes (início, duração): mar 0.1 3.2 | leoes 3.5 2.8 | rua 6.5 2.3 | trem 9.0 2.2 | menino 11.4 2.2 | vila 13.8 2.2
      estrada 26.3 1.8 | terra 28.25 1.5 | criancas 29.85 1.6 | holo 36.2 1.5 | menina 37.8 1.7 | agua 39.7 2.3
    ffmpeg -ss <ini> -i $SR -t <dur> -an -vf scale=1280:720 -c:v libx264 -crf 18 pub/clips/<nome>.mp4
    st/<nome>.jpg = quadro 0.8s recortado 9:16 (540x960); st/<nome>_w.jpg = quadro inteiro; st/mar_f0..7.jpg = quadros a cada 0.4s
    padaria.webp = site-filmmaker/public/media/studies/bakery.webp ; logo.png = custom/insert-ad/logo.png

## Voz + render
    gh api -X POST .../actions/workflows/render-reel.yml/dispatches -f ref=main -f 'inputs[test_job]={"mode":"custom","name":"dois-segundos","voiceOnly":true,"tts":{"provider":"fish"}}'
    clonar branch previews -> preview.mp4 é um tar (scene-0.mp3 + words-all.json)
    python scripts/custom_prep.py custom/dois-segundos/roteiro.txt scene-0.mp3 words-all.json pub/
    (props.json: total = fim da fala + 2.6s para o logo)
    CONCURRENCY=4 node scripts/custom_render.mjs DoisSegundos pub/ saida.mp4

## Versão estilo Estela (15/12) — pedido do cliente
Composição `src/custom/estela/DoisSegundosEstela.jsx` (id `DoisSegundosEstela`), kit reutilizável `src/custom/estela/kit.jsx`.
Mesmo roteiro e voz Fish. Preparo igual ao de cima (custom_prep.py + clips/ do showreel + logo.png de custom/insert-ad),
depois props.json total = fim da fala + 2,8s (cartão do logo a partir de 58,9s; ajustar LOGO_AT se a voz mudar).
Fontes locais: Plus Jakarta Sans + JetBrains Mono (google/fonts no GitHub) em ~/.fonts.
    CONCURRENCY=4 node scripts/custom_render.mjs DoisSegundosEstela pub/ saida.mp4   (~3,5 min)
