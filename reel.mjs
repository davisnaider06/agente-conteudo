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
const Reel = z.object({
  title: z.string(),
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

LEGENDA (caption): 3 a 5 linhas que reforçam o gancho e repetem o CTA. hashtags: 5 a 8.`;

export async function generateReelScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(Reel) },
    messages: [{ role: 'user', content:
      `${GUIDE}\n\nMARCA:\n${brandJson}\n\n` +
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
Formato que viraliza: mini-história com personagens, conflito emocional e virada no fim (ex.: jovem desacreditado pela família que dá a volta por cima; gentileza com um estranho que volta multiplicada; "anos depois..."). A mensagem final conecta com o posicionamento da marca, sem parecer anúncio.

PERSONAGENS: 1 a 3. name curto. look EM INGLÊS, bem específico e fixo (idade, cabelo, rosto, roupa, um detalhe marcante), pois será repetido em todas as cenas para manter o personagem igual. voice: o tipo de voz.

CENAS (shots): 16 a 24 cortes rápidos, cada um com 1 fala de 3 a 12 palavras (total 90 a 150 palavras).
- speaker: o name do personagem que fala, ou "narrador" para narração em off.
- line: a fala, natural, coloquial, curta. Pode ter gíria leve. Sem emoji.
- characters: names dos personagens que aparecem na imagem.
- image_prompt EM INGLÊS (25 a 50 palavras): enquadramento (close-up, medium shot, over the shoulder, wide shot), ação, expressão facial exagerada, cenário, luz cinematográfica. NÃO descreva a aparência dos personagens (ela é adicionada automaticamente), só o que fazem e sentem. Varie os enquadramentos; muitos close-ups de reação. Sem texto escrito na imagem, sem marcas reais, sem pessoas famosas.
- animate: true em EXATAMENTE 4 cenas (os momentos-chave: gancho, conflito, virada, final); false nas outras.
- motion EM INGLÊS (até 20 palavras): o movimento da cena animada (ex.: "he slowly turns his head and smiles, camera pushes in"). Nas cenas não animadas, motion = "".
1ª cena: gancho forte que prende em 2 segundos. Última cena: fechamento com a lição/virada e convite sutil (ex.: "Comenta EU se você já passou por isso").

LEGENDA (caption): 3 a 5 linhas que reforçam a emoção da história e o CTA. hashtags: 5 a 8.`;

export async function generateStoryScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(Story) },
    messages: [{ role: 'user', content:
      `${STORY_GUIDE}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, characters: previous.characters, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UMA história forte que conecte com o público da marca.') }],
  });
  check(msg, 'roteiro da história');
  if (!msg.parsed_output) throw new Error('roteiro da história: saída não validou no schema');
  const r = msg.parsed_output;
  // garante no máximo 4 cenas animadas (custo)
  let n = 0; for (const sh of r.shots) { if (sh.animate && ++n > 4) sh.animate = false; }
  const id = `${brand}-hist-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, kind: 'historia', scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

function storyText(r) {
  const nw = r.shots.reduce((k, s) => k + s.line.split(/\s+/).length, 0);
  const cast = r.characters.map((c) => `${c.name} (${c.voice.replace('_', ' ')})`).join(', ');
  const lines = r.shots.map((s, i) => `${i + 1}. ${s.animate ? '🎞 ' : ''}${s.speaker === 'narrador' ? 'Narrador' : s.speaker}: ${s.line}`);
  return `🎬 História animada: ${r.title}\n(~${Math.round(nw / 2.7)}s, ${r.shots.length} cortes, 🎞 = cena animada)\nPersonagens: ${cast}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

const VIS = { hook: 'abertura', stat: 'número', chat: 'chat', list: 'checklist', steps: 'passo a passo', compare: 'antes x depois', cta: 'chamada final' };
const words = (r) => r.scenes.reduce((n, s) => n + s.narration.split(/\s+/).length, 0);

/** Texto do roteiro para aprovação no Telegram (sem Markdown, para não quebrar com caracteres especiais). */
export function scriptText(r) {
  if (r.kind === 'historia') return storyText(r);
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
