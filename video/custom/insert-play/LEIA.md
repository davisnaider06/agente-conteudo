# insert-play — comercial de 35,5s recriado plano a plano da referência "SaveClip AQO29VS9" (comercial de banco digital filmado no monitor)

Composição: `src/custom/InsertPlay.jsx` (ids `InsertPlay` 1920x1080 e `InsertPlayV` 1080x1920 para Reels). Mapa da referência no topo do arquivo.
Mesmos ícones e motion da referência (moeda, caixa com tampa, escudo, chave, celular, notificações, roleta, contador, chips),
paleta Insert (navy #030817 + ciano #4FC8FF, Archivo), símbolo = as três barras do "E" do logo. Imagens: capas reais (site-filmmaker).
Trilha: `scripts/bright_music.py` (gerada por código). SFX: Mixkit de referencias/sfx cortados em sfx2/ (mesmo corte do custom_prep.py).

Render local:
    mkdir -p /tmp/ip/pub/sfx2 && cp video/custom/insert-play/* /tmp/ip/pub/   # + sfx2/*.wav
    python video/scripts/bright_music.py 35.5 /tmp/ip/pub/music.wav 5.75,8.0,12.23,25.73 30.8
    echo '{"music":"music.wav"}' > /tmp/ip/pub/props.json
    CONCURRENCY=4 node video/scripts/custom_render.mjs InsertPlay /tmp/ip/pub saida.mp4
Fonte Archivo precisa estar em ~/.fonts (google/fonts no GitHub).
