# Referências dos vídeos

Pasta que o Claude Code lê ANTES de escrever o código Remotion de um vídeo.
Método: referências visuais + efeitos sonoros + prompt → código sob medida daquele vídeo.
Não é usada pelo render atual (Reel.jsx / Mascote.jsx continuam iguais).

## imagens/

| Arquivo | O que é |
|---|---|
| creme-aprovado.png | Estilo creme APROVADO. Seguir à risca. |
| creme-previa-insert.png | Prévia do creme com dados da Insert. |
| creme-com-mascote.png | Creme com o mascote laranja. |
| mascote-modelo-1.jpg, mascote-modelo-2.webp | Mascote 3D a copiar (vieram de Documents\mascotes_video). |
| socio-estela-quadros.jpg | Vídeo "Estela AI" do sócio, 1 quadro por segundo. |
| socio-estela-detalhe.jpg | Detalhe do trecho 4s–18s do vídeo do sócio. |
| ../assets/mascots/opus.png | Mascote laranja oficial (fica em assets, não duplicado aqui). |
| **visual-desejado/** | **(falta) 3 a 5 imagens que o Davi escolher do visual que ele quer.** |

## videos/

Cada `.jpg` é uma folha com 12 quadros do vídeo (esquerda→direita, cima→baixo, espaçados igualmente).
Os vídeos originais não vão pro git (pesados); a origem está na tabela.
"Cortes" = trocas de cena detectadas automaticamente (ffmpeg, scene > 0.3).

| Arquivo | Duração | Cortes | Estilo e ritmo | Origem |
|---|---|---|---|---|
| socio-estela-ai | 29s | 2 | Fundo preto, HUD azul ciano, texto cinético grande (branco + palavra-chave ciano), globo wireframe, chat, gráfico de barras subindo, fecha com logo OPUS NEX. Quase sem corte: tudo transiciona dentro da mesma cena. | upload do Davi |
| socio-tela-particulas | 39s | 2 | Filmado do monitor: partículas formando DNA, galáxia, onda; texto pequeno. Ritmo lento, contínuo. | IMG_0413.MOV (projeto) |
| creme-robo-opusnex | 54s | 4 | Creme pontilhado, barra de "partes" no topo, cards de UI (chat, lista, antes/depois), número grande com anel laranja (8h, 10h), robô laranja embaixo, legenda em caixa branca. CTA "Comente AGENTE". | upload do Davi (720p, provável render nosso) |
| creme-mascote-muse | 58s | 2 | Creme pontilhado + mascote 3D (Muse), cards neo-brutalist (borda preta, sombra), barra de progresso no topo, legenda em caixa com palavra-chave laranja. | posts_base_agente/reels |
| ui-clean-kinetic | 59s | 2 | Off-white, telas de produto em cards, capítulos "01/03", texto cinético sans + itálico serif azul, palavras esmaecendo. | posts_base_agente/reels |
| mascote-viralizei-500k | 29s | 10 | Mascote laranja 3D em estúdio/oficina, etiqueta de título no topo, plaquinha 1 palavra embaixo, contador de views, celular com play. Gancho: "viralizei em 1 semana" + 500.000. | upload do Davi |
| mascote-ranking-plugins | 46s | 60 | Ranking top 5 (placas numeradas 1–5), neon/arcade, mascote 3D, selo "OFICIAL", legenda em fita com palavra-chave em itálico. Corte a cada ~0,8s. | upload do Davi |
| cena-3d-voxel-mesa | 55s | 24 | Personagem voxel numa mesa, objetos com etiqueta de preço (R$ 1.100), cards de UI flutuando, legenda com palavra-chave itálica. | posts_base_agente/reels |
| apresentador-pixel-art | 41s | 24 | Tela dividida: cima pixel-art / cards de UI, baixo pessoa falando. Legenda mono caixa alta em faixa escura. | posts_base_agente/reels |
| apresentador-tela-dividida-ui | 37s | 28 | Mesmo formato: cima cards de UI e gráficos (retenção), baixo apresentador. | upload do Davi |
| insert-historia-* (3) | 25–78s | 24–64 | Histórias 3D estilo Pixar da Insert, corte a cada ~1,2s, legenda de 1 palavra. | videos-baixados.zip |

Padrões que se repetem: gancho com número nos 2 primeiros segundos, nenhuma tela parada mais de 3s,
legenda sincronizada com 1 palavra-chave destacada, mockups de UI animando, paleta de 1 fundo + 1 destaque + preto,
CTA "comenta X".

## sfx/

Todos do **Mixkit**, licença "Mixkit Sound Effects Free License" (https://mixkit.co/license/):
uso comercial grátis, sem atribuição. Não pode revender/redistribuir os sons soltos como biblioteca.
Os longos (digitação, tick-contador) foram cortados em 6s com fade.

| Arquivo | Uso | Mixkit id |
|---|---|---|
| whoosh-rapido-cinematico.mp3 | transição rápida | 1492 |
| whoosh-transicao.mp3 | transição | 1490 |
| whoosh-ar.mp3 | entrada suave | 1489 |
| pop-seco.mp3 | elemento aparecendo | 2364 |
| pop-whoosh-leve.mp3 | card/legenda entrando | 3005 |
| pop-bolha.mp3 | notificação | 2357 |
| click-interface.mp3 | clique em botão | 2568 |
| click-mouse.mp3 | clique de mouse | 1113 |
| click-selecao.mp3 | seleção | 1109 |
| click-camera.mp3 | "print"/foto | 1133 |
| digitacao-teclado.mp3 | digitação | 1386 |
| digitacao-rapida.mp3 | digitação rápida | 1387 |
| riser-synth.mp3 | subida antes de revelação (9s) | 645 |
| riser-curto-stutter.mp3 | subida curta | 1144 |
| impacto-whoosh-grave.mp3 | revelação de número | 1143 |
| impacto-cinematico.mp3 | impacto forte | 788 |
| glitch-eletrico-curto.mp3 | glitch rápido | 2595 |
| glitch-rewind.mp3 | transição glitch | 1093 |
| tick-contador.mp3 | contador / timer | 1048 |
| tick-arcade.mp3 | contador estilo game | 1052 |
| sucesso-tom-software.mp3 | check / concluído | 2865 |
| sucesso-game.mp3 | conquista | 2039 |

Os sons antigos gerados com ffmpeg continuam em `video/sfx/` (click, ding, pop, tick, whoosh).

## Narração

ElevenLabs via `video/scripts/tts.py` (provider `eleven`). Precisa no Render:
`ELEVEN_API_KEY`, `ELEVEN_VOICE_ID` e `TTS_PROVIDER=eleven` (opcional `ELEVEN_MODEL`, padrão `eleven_multilingual_v2`).
