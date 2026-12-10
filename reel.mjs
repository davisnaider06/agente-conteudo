// Reels: roteiro (Claude, modelo barato) -> aprovação no Telegram -> render no GitHub Actions -> aprovação -> Instagram.
// O render roda fora do Render grátis (512 MB não aguenta Chromium + vídeo). Ver .github/workflows/render-reel.yml.
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { makeApi, check } from './pipeline.mjs';
import { brandDir } from './paths.mjs';

const MODEL = process.env.REEL_MODEL || 'claude-sonnet-5-5'; // ~US$ 0,03 por roteiro; Haiku sai por menos de 1 centavo mas escreve pior

const Scene = z.object({
  visual: z.enum(['hook', 'stat', 'chat', 'list', 'steps', 'compare', 'cta']),
  tag: z.string().nullable(),
  heading: z.string(),
  highlight: z.string().nullable(),
  items: z.array(z.string()),
  stat: z.string().nullable(),
  narration: z.string(),
  image: z.object({
    source: z.enum(['foto', 'ia']),
    query: z.string(),
    prompt: z.string(),
  }).nullable(),
});
const PALETTES = ['neon_roxo', 'por_do_sol', 'verde_menta', 'vermelho_forte', 'creme_laranja', 'preto_amarelo', 'rosa_choque', 'oceano_profundo', 'terra_quente', 'branco_minimal', 'vinho_dourado', 'lima_eletrico'];
const Look = z.object({
  palette: z.enum(PALETTES),
  background: z.enum(['aurora', 'grade', 'ondas', 'holofote', 'pontos', 'papel', 'raios']),
  font: z.enum(['Syne', 'Bricolage Grotesque', 'Archivo Black', 'Unbounded', 'Fraunces', 'Outfit', 'Space Grotesk', 'Playfair Display']),
  mascot: z.boolean(),
});
const Reel = z.object({
  title: z.string(),
  look: Look,
  scenes: z.array(Scene),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const GUIDE = `Você escreve roteiros de REELS (vídeo vertical de 40 a 60 segundos) em pt-BR.
O vídeo é motion graphics de interface (cards, chat, listas, números) com narração em voz sintética e legenda palavra por palavra.

ESTRUTURA: 8 a 10 cenas curtas (ritmo rápido, a tela muda a cada 2 a 4 segundos). Cada cena tem uma narração de 8 a 16 palavras (o total do vídeo deve somar 100 a 140 palavras).
1ª cena: visual "hook", gancho forte nos 3 primeiros segundos (número, contraste ou promessa concreta). heading de no máximo 8 palavras.
Meio: alterne visuais. Use pelo menos 3 tipos diferentes entre "stat", "chat", "list", "steps", "compare".
Última cena: visual "cta", pergunta ou ação específica ("Comente AGENTE"), nunca "siga para mais dicas".

VISUAIS (o que aparece na tela, a narração é falada por cima):
- hook: heading grande na tela. items = [].
- stat: stat = o número curto que conta na tela ("73%", "10h", "R$ 2 mil"). heading = o que o número significa (até 8 palavras). items = [fonte curta] ou [].
- chat: conversa num app de mensagem. heading = nome do contato (ex.: "Agente de vendas"). items = 2 a 4 mensagens curtas alternando cliente/agente, começando pelo cliente, até 10 palavras cada.
- list: checklist. heading até 6 palavras. items = 3 a 5 itens de até 5 palavras.
- steps: passo a passo numerado. heading até 6 palavras. items = 3 a 4 passos de até 5 palavras.
- compare: antes x depois. heading até 7 palavras. items = número PAR: primeira metade "antes", segunda metade "depois", até 5 palavras cada.
- cta: heading = pergunta/convite (até 9 palavras). items = [texto do botão, ex.: "Comente AGENTE"].
tag: rótulo curto em caixa alta opcional (ex.: "O PROBLEMA"), ou null. highlight: 1 a 2 palavras do heading para destacar na cor da marca, ou null. stat é null fora de "stat".

NARRAÇÃO: frases curtas, faladas, naturais. Escreva números por extenso quando ficarem melhores na fala ("dez horas"). Sem emoji, sem hashtags, sem siglas difíceis de ler em voz alta.
Nada de "No mundo de hoje", "revolucionar", "jornada", "alavancar". Não invente estatística: se não tiver certeza de um número, use exemplo ilustrativo ("imagina...") em vez de dado com fonte falsa.

RETENÇÃO (o que separa um reel bom de um ruim):
- Gancho: abra com tensão ou curiosidade concreta, nunca com apresentação. Bom: "Seu concorrente responde cliente em 8 segundos. Você leva 3 horas." Ruim: "Hoje vou falar sobre IA no atendimento."
- Cada cena entrega UMA ideia nova e termina puxando a próxima ("mas tem um detalhe...", "e o segundo erro é pior").
- Fale com UMA pessoa ("você"), exemplos do dia a dia do público da marca, números concretos.
- Na penúltima cena, a virada ou o resultado. Na última, o CTA específico.
- A tela complementa a fala, não repete a frase inteira: heading curto, itens de 2 a 5 palavras.

IMAGENS (fundo da cena, com zoom lento):
- Coloque image em 3 a 4 cenas (sempre na 1ª; nunca em "chat"). Nas outras, image = null.
- source "foto": cena genérica do mundo real (pessoa no celular, loja, escritório, cidade, comida). Vem de banco de fotos.
- source "ia": cena criativa ou específica que banco de fotos não tem (metáfora visual, objeto estilizado, cenário 3D).
- query: 2 a 4 palavras EM INGLÊS para buscar a foto (ex.: "woman phone store"). Sempre preencha, mesmo em "ia" (é o plano B).
- prompt: descrição EM INGLÊS de 15 a 30 palavras para gerar a imagem: assunto, ambiente, luz, estilo ("cinematic photo", "3D render"). Vertical, sem texto, sem logos, sem pessoas famosas, sem marcas. Sempre preencha.
- A imagem complementa a fala (mostra a situação), não ilustra palavra por palavra.

VISUAL (look): escolha a identidade visual DESTE reel de acordo com o tema e a emoção, variando entre vídeos (nada de usar sempre azul/escuro).
- palette: neon_roxo (tecnologia, futuro), por_do_sol (inspiração, conquista), verde_menta (dinheiro, crescimento, saúde), vermelho_forte (alerta, erro, urgência), creme_laranja (claro, editorial, didático), preto_amarelo (impacto, aviso, polêmica), rosa_choque (jovem, criativo, viral), oceano_profundo (calma, confiança), terra_quente (humano, artesanal, história), branco_minimal (limpo, premium), vinho_dourado (luxo, exclusivo), lima_eletrico (energia, esporte, ousado).
- background: aurora (manchas de luz em movimento), grade (piso em perspectiva estilo retrô), ondas (faixas ondulando), holofote (feixe de luz de palco), pontos (padrão de pontos), papel (textura clara de papel), raios (raios girando, estilo HQ).
- font: a fonte dos títulos, combinando com o clima. mascot: true só se um personagem robô combinar com o tema.
TEMA SORTEADO PARA VARIAR: {{SEED}}

LEGENDA (caption): 3 a 5 linhas que reforçam o gancho e repetem o CTA. hashtags: 5 a 8.`;

export async function generateReelScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(Reel) },
    messages: [{ role: 'user', content:
      `${GUIDE.replace('{{SEED}}', `prefira a paleta ${PALETTES[Math.floor(Math.random() * PALETTES.length)]} se combinar com o tema; senão escolha outra que não seja a do último vídeo`)}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, scenes: previous.scenes, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') }],
  });
  check(msg, 'roteiro do reel');
  if (!msg.parsed_output) throw new Error('roteiro do reel: saída não validou no schema');
  const r = msg.parsed_output;
  const id = `${brand}-reel-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "história 3D": curta de animação estilo Pixar (referência: vídeos da Insert) ----------
const Character = z.object({
  name: z.string(),
  look: z.string(),
  voice: z.enum(['homem_jovem', 'homem_adulto', 'homem_idoso', 'mulher_jovem', 'mulher_adulta', 'mulher_idosa', 'crianca']),
});
const Shot = z.object({
  speaker: z.string(),
  line: z.string(),
  characters: z.array(z.string()),
  image_prompt: z.string(),
  animate: z.boolean(),
  motion: z.string(),
});
const Story = z.object({
  title: z.string(),
  characters: z.array(Character),
  shots: z.array(Shot),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const STORY_GUIDE = `Você escreve roteiros de REELS de HISTÓRIA ANIMADA (estilo curta de animação 3D tipo Pixar), vídeo vertical de 35 a 60 segundos, em pt-BR.
É UM VÍDEO DE ANIMAÇÃO DE VERDADE (todos os cortes animados por IA a partir de uma imagem), não slides.
Formato que viraliza: mini-história com personagens, conflito emocional e virada no fim (ex.: jovem desacreditado pela família que dá a volta por cima; gentileza com um estranho que volta multiplicada; "anos depois..."). A mensagem final conecta com o posicionamento da marca, sem parecer anúncio.

PERSONAGENS: 1 a 3. name curto. look EM INGLÊS, bem específico e fixo (idade, cabelo, rosto, roupa, um detalhe marcante), pois será repetido em todas as cenas para manter o personagem igual. voice: o tipo de voz.

CENAS (shots): CADA CENA VIRA UM CLIPE DE VÍDEO ANIMADO COM SOM (4 a 8 segundos), gerado por IA a partir de uma imagem. O personagem FALA a line dentro do clipe, com a boca sincronizada, e o clipe tem som ambiente. Pense como diretor de animação.
- QUANTIDADE: {{SHOTS}}
- speaker: o name do personagem que fala a line no clipe, ou "narrador" para narração em off (use pouco: no máximo 1 ou 2 cenas, ex.: "Anos depois...").
- line: a fala, natural, coloquial, em português do Brasil, de 6 a 16 palavras (o clipe dura no máximo 8 segundos). Pode ter gíria leve. Sem emoji.
- characters: names dos personagens que aparecem na imagem (quem fala tem que aparecer, de preferência de frente para a câmera).
- image_prompt EM INGLÊS (25 a 50 palavras): o PRIMEIRO QUADRO do clipe: enquadramento (close-up, medium shot, over the shoulder, wide shot), pose, a EMOÇÃO EXATA do rosto nesse momento (furious, crying, shocked jaw drop, smug smirk, terrified, laughing) diferente em cada cena, cenário, luz cinematográfica. NÃO descreva a aparência dos personagens (ela é adicionada automaticamente). Quem fala aparece com o rosto visível. Sem texto escrito na imagem, sem marcas reais, sem pessoas famosas.
- animate: true em TODAS as cenas.
- motion EM INGLÊS (15 a 30 palavras): a atuação (como a expressão MUDA durante o clipe, ex.: "his smile fades into shock") e a câmera durante o clipe (ex.: "he slams the table and leans forward angrily, camera slowly pushes in"). Não repita a fala aqui.
1ª cena: gancho forte que prende em 2 segundos (fala ou ação impactante). Última cena: fechamento com a lição/virada e convite sutil (ex.: "Comenta EU se você já passou por isso").

LEGENDA (caption): 3 a 5 linhas que reforçam a emoção da história e o CTA. hashtags: 5 a 8.`;

export async function generateStoryScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, short = false }) {
  const guide = STORY_GUIDE.replace('{{SHOTS}}', short
    ? 'VERSÃO CURTA DE TESTE: exatamente 3 cenas (vídeo de 15 a 20 segundos), mini-história completa com gancho, conflito e virada.'
    : '5 a 7 cenas (vídeo de 30 a 50 segundos).');
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(Story) },
    messages: [{ role: 'user', content:
      `${guide}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, characters: previous.characters, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UMA história forte que conecte com o público da marca.') }],
  });
  check(msg, 'roteiro da história');
  if (!msg.parsed_output) throw new Error('roteiro da história: saída não validou no schema');
  const r = msg.parsed_output;
  // custo: no máximo 6 clipes no teste curto e 14 no completo
  const cap = short ? 4 : 8;
  r.shots = r.shots.slice(0, cap); r.shots.forEach((sh) => { sh.animate = true; });
  const id = `${brand}-hist-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, kind: 'historia', short, scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "mascote 3D": mascote de massinha da marca + narração + título no topo + widgets ----------
const Overlay = z.object({
  type: z.enum(['nenhum', 'contador', 'barras', 'camadas', 'celular', 'cta', 'estrelas', 'repo', 'mais', 'grafico', 'bonecos']),
  value: z.string(),
  items: z.array(z.string()),
});
const MShot = z.object({
  title: z.string(),
  narration: z.string(),
  image_prompt: z.string(),
  motion: z.string(),
  mood: z.enum(['normal', 'triste', 'feliz', 'focado', 'surpreso']),
  overlay: Overlay,
});
const MascotReel = z.object({
  title: z.string(),
  mascot: z.string(),
  palette: z.enum(PALETTES),
  shots: z.array(MShot),
  cta_word: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const MASCOT_GUIDE = `Você escreve roteiros de REELS no formato "mascote 3D" (vídeo vertical de 25 a 40 segundos, pt-BR): um mascote de massinha/3D estilizado da marca vive uma mini-história que explica UMA ideia, com narração em primeira pessoa ("eu"), título fixo numa etiqueta no topo e legenda palavra por palavra.

ESTRUTURA (blocos, cada bloco com o MESMO title em 1 a 3 cenas seguidas):
1. Gancho com NÚMERO nos 3 primeiros segundos (ex.: "Viralizei em 1 semana", contador subindo).
2. Método/segredo (o que fiz, nome da técnica).
3. Como funciona (2 ou 3 cenas mostrando o processo).
4. Resultado/bônus.
5. Contraste (antes triste x agora feliz) — opcional.
6. CTA encenado: "Comenta <PALAVRA> e me segue" (overlay cta).
Total: 8 a 12 cenas de 2 a 4 segundos.

CAMPOS DE CADA CENA:
- title: etiqueta do topo, 2 a 4 palavras em CAIXA ALTA (ex.: "VIRALIZEI EM 1 SEMANA", "ENGENHARIA REVERSA").
- narration: 5 a 12 palavras, fala natural em primeira pessoa.
- image_prompt EM INGLÊS (20 a 40 palavras): o mascote ("the mascot") fazendo algo concreto num cenário 3D de brinquedo (stage with purple lights, workshop with pegboard and tools, shelf with colorful boxes, office desk, city at night...), objetos grandes e simbólicos (giant phone, play button, charts, gears, magnifying glass). NÃO descreva a aparência do mascote. Sem texto escrito na imagem, sem marcas reais.
- motion EM INGLÊS (10 a 25 palavras): o que o mascote faz durante o clipe e o movimento de câmera.
- mood: emoção do mascote (triste na parte de "antes").
- overlay: elemento gráfico por cima do vídeo:
  - contador: value = número final (ex.: "2400000"), items = [rótulo curto, ex.: "VIEWS"]
  - barras: items = rótulos (ex.: ["SEG","TER","QUA","QUI","SEX","SÁB","DOM"]), value = ""
  - camadas: items = 3 a 4 palavras empilhadas (ex.: ["GANCHO","RITMO","CORES","CORTES"])
  - celular: value = texto curto na tela do celular (ex.: "MEU TEXTO")
  - cta: value = a PALAVRA do CTA, items = [@ da marca]
  - estrelas: selo de estrelas do GitHub contando, value = número (ex.: "300000"), items = [nome do repo]
  - repo: cartão de repositório do GitHub, value = "dono/nome", items = [descrição curta, estrelas ex. "128k", linguagem ex. "TypeScript"]
  - mais: explosão de ícones "+" e emojis subindo, value = texto curto do ganho (ex.: "+10h/semana"), items = 3 a 5 emojis
  - grafico: gráfico de linha subindo, value = variação (ex.: "+340%"), items = [rótulo]
  - bonecos: vários mascotes pequenos trabalhando juntos (time), value = "", items = 2 a 4 tarefas (ex.: ["PESQUISA","ESCREVE","TESTA"])
  - nenhum: value "" e items []
  USE OVERLAY EM QUASE TODAS AS CENAS (é o que deixa o vídeo rico), variando os tipos; o último é sempre cta.

MASCOTE (mascot) EM INGLÊS (25 a 45 palavras): personagem ORIGINAL da marca em massinha/clay 3D, formato simples e fofo (ex.: gota, cápsula, nuvem, polvo pequeno, cubo com antenas, planeta com braços), cor principal ligada à paleta, olhos grandes, um acessório marcante. NÃO pode ser cubo laranja, nem lembrar personagens conhecidos (Claude, Android, Minions, etc.).
{{MASCOT}}
palette: paleta do vídeo (mesmas opções: neon_roxo, por_do_sol, verde_menta, vermelho_forte, creme_laranja, preto_amarelo, rosa_choque, oceano_profundo, terra_quente, branco_minimal, vinho_dourado, lima_eletrico).
cta_word: a palavra do CTA em caixa alta.
LEGENDA (caption): 3 a 5 linhas com o gancho e o CTA. hashtags: 5 a 8.`;

export async function generateMascotScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, mascot = null }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const guide = MASCOT_GUIDE.replace('{{MASCOT}}', mascot ? `ESTE É O MASCOTE FIXO DA MARCA, repita exatamente esta descrição em "mascot": ${mascot}` : 'Crie o mascote agora (ele será fixo nos próximos vídeos).');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(MascotReel) },
    messages: [{ role: 'user', content:
      `${guide}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') }],
  });
  check(msg, 'roteiro do mascote');
  if (!msg.parsed_output) throw new Error('roteiro do mascote: saída não validou no schema');
  const r = msg.parsed_output;
  if (mascot) r.mascot = mascot;
  r.shots = r.shots.slice(0, 12);
  const id = `${brand}-masc-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, kind: 'mascote', scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

function mascotText(r) {
  const nw = r.shots.reduce((k, s) => k + s.narration.split(/\s+/).length, 0);
  const lines = r.shots.map((s, i) => `${i + 1}. [${s.title}] ${s.narration}${s.overlay?.type && s.overlay.type !== 'nenhum' ? ` (${s.overlay.type}${s.overlay.value ? ': ' + s.overlay.value : ''})` : ''}`);
  return `🎬 Reel mascote 3D: ${r.title}\n(~${Math.round(nw / 2.6)}s, ${r.shots.length} cenas animadas, custo ~US$ ${(r.shots.length * 0.17 + 0.1).toFixed(2)})\nMascote: ${r.mascot}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

function storyText(r) {
  const nw = r.shots.reduce((k, s) => k + s.line.split(/\s+/).length, 0);
  const cast = r.characters.map((c) => `${c.name} (${c.voice.replace('_', ' ')})`).join(', ');
  const lines = r.shots.map((s, i) => `${i + 1}. ${s.animate ? '🎞 ' : ''}${s.speaker === 'narrador' ? 'Narrador' : s.speaker}: ${s.line}`);
  return `🎬 História animada: ${r.title}\n(~${Math.round(nw / 2.7)}s, ${r.shots.length} cortes animados, custo ~US$ ${(r.shots.length * 0.38 + 0.1).toFixed(2)})\nPersonagens: ${cast}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

const VIS = { hook: 'abertura', stat: 'número', chat: 'chat', list: 'checklist', steps: 'passo a passo', compare: 'antes x depois', cta: 'chamada final' };
const words = (r) => r.scenes.reduce((n, s) => n + s.narration.split(/\s+/).length, 0);

/** Texto do roteiro para aprovação no Telegram (sem Markdown, para não quebrar com caracteres especiais). */
export function scriptText(r) {
  if (r.kind === 'historia') return storyText(r);
  if (r.kind === 'mascote') return mascotText(r);
  const secs = Math.round(words(r) / 2.6);
  const lines = r.scenes.map((s, i) => {
    const tela = [s.stat, s.heading, ...(s.items || [])].filter(Boolean).join(' | ');
    const img = s.image ? `\n   Imagem (${s.image.source === 'ia' ? 'IA' : 'foto'}): ${s.image.source === 'ia' ? s.image.prompt : s.image.query}` : '';
    return `${i + 1}. [${VIS[s.visual] || s.visual}] ${s.narration}\n   Tela: ${tela}${img}`;
  });
  return `🎬 Roteiro do reel: ${r.title}\n(~${secs}s, ${r.scenes.length} cenas)\n\n${lines.join('\n\n')}\n\nLegenda:\n${r.captionFull}`;
}

/** Dados da marca que o render precisa (logo embutido como data URL). */
export function brandForVideo(brand) {
  const dir = brandDir(brand);
  const b = JSON.parse(fs.readFileSync(path.join(dir, 'brand.json'), 'utf8'));
  const colors = { bg: '#0B0D12', surface: '#181C24', muted: '#8B95A5', light: '#F8FAFC', accent: '#00C2FF', ...(b.colors || {}) };
  const fonts = { display: 'Space Grotesk', body: 'DM Sans', mono: 'IBM Plex Mono', ...(b.fonts || {}) };
  const lf = b.logo?.white && path.join(dir, b.logo.white);
  const logo = lf && fs.existsSync(lf) ? `data:image/png;base64,${fs.readFileSync(lf).toString('base64')}` : null;
  return { name: b.name || brand, handle: b.handle || '', colors, fonts, logo };
}

export const newJobToken = () => crypto.randomBytes(18).toString('base64url');

/** Dispara o workflow do GitHub Actions que renderiza o reel. */
export async function dispatchRender(jobUrl) {
  const { GH_TOKEN, GH_REPO = 'davisnaider06/agente-conteudo', GH_REF = 'main' } = process.env;
  if (!GH_TOKEN) throw new Error('falta GH_TOKEN no servidor (token do GitHub com permissão de Actions)');
  const res = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/render-reel.yml/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: GH_REF, inputs: { job_url: jobUrl } }),
  });
  if (!res.ok) throw new Error(`GitHub Actions recusou (${res.status}): ${(await res.text()).slice(0, 200)}`);
}
