# insert-ad — anúncio de 15,6s recriado plano a plano da referência video2 (sem narração, como a referência)

Composição: `src/custom/InsertAd.jsx` (id `InsertAd`). Trilha: `scripts/trailer_music.py` (gerada por código).
Imagens reais do feed (opcional): `feed1.jpg` ... `feed9.jpg` nesta pasta, listadas em props.feed.

Render local:
    mkdir -p /tmp/ad/pub && cp -r <sfx2 de custom_prep> logo.png /tmp/ad/pub/
    python scripts/trailer_music.py 15.6 /tmp/ad/pub/music.wav 0.0,4.3,6.45,9.3,11.9 13.0
    echo '{"feed":[],"music":"music.wav"}' > /tmp/ad/pub/props.json
    node scripts/custom_render.mjs InsertAd /tmp/ad/pub saida.mp4
