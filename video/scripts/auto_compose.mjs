// Vídeo sob medida automático: o Claude escreve as cenas deste vídeo (src/custom/auto/Gen.jsx), a partir das falas
// com o tempo de cada palavra, das notas de visual e da biblioteca src/custom/lib.jsx (técnicas do CremeFilme aprovado).
// Depois confere sozinho: (1) compila e renderiza quadros de todas as cenas; erro volta pro Claude corrigir;
// (2) folha de quadros revisada por visão (texto cortado, sobreposição, elemento sem relação com a fala); até 2 rodadas
// de correção. Se nada disso der certo, lança erro e o job.mjs renderiza o molde fixo (fallback).
// Chamado pelo job.mjs (GitHub Actions); a chave da Anthropic vem no job (só existe no Render, nunca no git).
import Anthropic from '@anthropic-ai/sdk';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GEN = path.join(ROOT, 'src', 'custom', 'auto', 'Gen.jsx');
const EMPTY = fs.readFileSync(GEN, 'utf8');
// US$ por milhão de tokens (entrada, saída); cache: escrita 1,25x a entrada, leitura 0,05x (Opus 5.5 / Sonnet 5.5)
const PRICE = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-fable-5-2': [8, 40] };

function exampleScenes() {
  // trecho das cenas do CremeFilme (vídeo aprovado): referência de nível, não para copiar
  const src = fs.readFileSync(path.join(ROOT, 'src', 'custom', 'CremeFilme.jsx'), 'utf8');
  const a = src.indexOf('// ---------- cenas ----------'), b = src.indexOf('const SCENES = [');
  return a > 0 && b > a ? src.slice(a, b) : '';
}

const RULES = `Você é diretor de motion design e programador Remotion. Escreve, para UM vídeo de Instagram (reels), o arquivo src/custom/auto/Gen.jsx com as cenas desse vídeo. O nível esperado é o do vídeo "CremeFilme", que o cliente aprovou ("ficou maravilhoso"): cada fala tem um elemento visual que PROVA o que está sendo dito, e cada elemento entra NA PALAVRA EXATA em que é dito, com efeito sonoro.

PÚBLICO: donos de negócio, criadores e marcas (NÃO são programadores). Nada técnico na tela: nada de código, terminal, repositório, API. Mostre coisas que eles reconhecem: celular, áudio de WhatsApp, comentário, contador de views, calendário, claquete, card de post, notificação, gráfico subindo, selo, etiqueta, estante, pilha de camadas.

CONTRATO DO ARQUIVO (obrigatório):
- import só de 'remotion' e de '../lib.jsx' (exports disponíveis estão na biblioteca abaixo; não invente nomes).
- export const KEYS = [...]  // 6 a 14 palavras (minúsculas, como faladas) que ganham caixa de destaque na legenda (só no motion; no mascote/história pode ser []).
- export const HUD_LABEL = '...'  // rótulo curto em caixa alta do canto (ex.: 'INSERT // FILMES COM IA'); só aparece no motion.
- export const SCENES = [S1, S2, ...]  // EXATAMENTE uma entrada por fala, na ordem. No mascote/história pode ser null numa fala sem elemento.
- Cada cena é um componente React ({ scene, fps, T, len }) => JSX. Dentro dele, useCurrentFrame() é o quadro RELATIVO ao início da cena (0 = início da fala). scene.words = [{text,start,end}] em segundos relativos à cena. len = duração da cena em quadros (30 fps).
- Cue de palavra: const c = cueOf(scene, fps, 'palavra', 0, fallbackSegundos). Elemento entra com inAt(frame, c - 4, fps) (mola 0->1) e toca <Sfx at={c - 4} name="pop" /> (nomes: whoosh swipe glitch impact riser pop tick type ding shutter). Use 2 a 4 SFX por cena, volume 0.3 a 0.6.
- A paleta muda de vídeo para vídeo (creme, hud escuro ciano, noir preto e laranja, menta, lilás, tech azul): NUNCA escreva cor fixa (#hex) nem suponha fundo claro ou escuro; use T.dark (true nas escuras) quando precisar decidir. Varie também o FORMATO entre vídeos (HUD com cantoneiras e contadores, cartões empilhados, tipografia gigante palavra a palavra, linha do tempo, tela de celular, gráfico), escolhendo o que conta melhor esta fala.
- Cores e cartões SEMPRE pelo tema: T.bg, T.ink, T.accent (a cor de destaque da paleta deste vídeo), T.onAccent, T.surface, T.soft, T.paper, T.muted, e o estilo de cartão card(T). Nada de outras cores além de variações (transparência) dessas. Fontes: FONT (títulos, 700-900) e MONO (rótulos).
- Determinístico: proibido Math.random, Date, fetch, timers, imagens de URL. Aleatório só com random('semente') do remotion. Imagem só o mascote da marca pelo componente <Mascot T={T} frame={frame} size={...} />.
- JavaScript/JSX puro (sem TypeScript). Arquivo completo e válido, sem "..." nem partes omitidas.

QUALIDADE (é o que separa vídeo bom de ruim):
- 1 a 3 elementos por cena, nunca tela poluída. Elemento literal da fala (fala "42 segundos de áudio" -> balão de áudio marcando 0:42; "quatro partes" -> 4 camadas entrando uma a uma na palavra de cada parte).
- Movimento sempre: nada parado mais de ~1 s (contador correndo, onda de áudio, item riscando, check aparecendo, leve flutuação).
- Texto dentro dos elementos: curto (até 4 palavras), português correto, com acento, sem palavras grudadas. Tamanho mínimo: 30 px no canvas 720 e 40 px no 1080. Nada pode ser cortado pela borda: dê largura suficiente e confira o comprimento do texto.
- Números contam (countUp) até o valor dito, no momento em que é dito.
- A última fala é o CTA: comentário com a palavra do CTA sendo digitada (letra a letra com Sfx 'type') + enviado.
- Entradas variadas entre cenas (de baixo, de lado, girando em 3D, carimbo, queda com balanço), não a mesma em todas.`;

const SAFE = {
  motion: `CANVAS 1080x1920 (motion). A moldura é fixa e NÃO é sua: fundo, HUD (topo até y=160 e rodapé abaixo de y=1800), câmera 3D, troca de cena e a LEGENDA (y 1180 a 1600). Suas cenas ocupam y 220 a 1120 (posição absoluta). Não escreva legenda nem repita a fala inteira na tela.`,
  mascote: `CANVAS 720x1280 (mascote). Embaixo das suas cenas já roda o vídeo aprovado: clipe 3D do boneco laranja ocupando a tela toda (o boneco costuma ficar no CENTRO do quadro, entre y 380 e 900), etiqueta de título no topo (y 80 a 175) e plaquinha da legenda (y 900 a 1000). Esses NÃO são seus e não podem ser cobertos. REGRA DURA: nada seu abaixo de y=870, nem o CTA (a plaquinha da legenda em y 900 a 1000 não pode ter nada por cima nem atrás). O clipe de fundo NÃO tem texto: toda palavra/número da tela é seu, escrito certo, e cada elemento tem que casar com a fala E com o que o boneco está fazendo no clipe. Seu espaço: y 190 a 870, de preferência no terço de cima (y 190 a 420) ou nas laterais (até 260 px de largura encostado à esquerda ou à direita), sem cobrir o rosto do boneco. Elementos menores que no motion (cartões de 200 a 420 px). Sem fundo de tela cheia: o vídeo tem que continuar visível.`,
  historia: `CANVAS 720x1280 (história). Embaixo roda o curta animado aprovado (personagens falando, legenda própria por volta de y 900). Use poucos elementos: só onde ajudam (cartela de tempo/lugar, número, reação), no terço de cima (y 120 a 420). Nunca cubra rostos nem a legenda. Muitas falas devem ficar null.`,
};

function sceneTable(scenes, script) {
  const items = script.scenes || script.shots || [];
  return scenes.map((s, i) => {
    const it = items[i] || {};
    const notes = [it.visual_note, it.heading, it.stat, ...(it.items || []), it.title && `título da etiqueta: ${it.title}`, it.overlay?.type && `plano original: ${it.overlay.type} ${it.overlay.value || ''} ${(it.overlay.items || []).join(', ')} (na palavra "${it.overlay.cue || ''}")`, it.on_screen && `texto na tela: ${it.on_screen}`]
      .filter(Boolean).join(' | ');
    const ws = s.words.map((w) => `${w.text}@${w.start.toFixed(2)}`).join(' ');
    return `CENA ${i + 1} (${s.len} quadros = ${(s.len / 30).toFixed(1)} s)\nFALA: ${s.narration}\nPALAVRAS (s): ${ws}${notes ? `\nNOTAS DE VISUAL: ${notes}` : ''}`;
  }).join('\n\n');
}

const codeOf = (msg) => {
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  const m = [...text.matchAll(/```(?:jsx|js|javascript)?\s*\n([\s\S]*?)```/g)].map((x) => x[1]);
  const code = m.sort((a, b) => b.length - a.length)[0];
  if (!code || !/export const SCENES/.test(code)) throw new Error('resposta sem o arquivo Gen.jsx');
  return code;
};

// SFX do Mixkit (video/referencias/sfx) cortados curtos em public/sfx2/<nome>.wav: mesmos do CremeFilme (custom_prep.py)
const SFX = { whoosh: ['whoosh-transicao.mp3', 1.2], swipe: ['pop-whoosh-leve.mp3', 0.3], glitch: ['glitch-eletrico-curto.mp3', 0.6],
  impact: ['impacto-whoosh-grave.mp3', 2.0], riser: ['riser-synth.mp3', 1.4], pop: ['pop-bolha.mp3', 0.45], tick: ['click-interface.mp3', 0.25],
  type: ['click-interface.mp3', 0.12], ding: ['sucesso-tom-software.mp3', 1.6], shutter: ['click-camera.mp3', 0.4] };
export function prepSfx(pub) {
  fs.mkdirSync(path.join(pub, 'sfx2'), { recursive: true });
  for (const [n, [f, d]] of Object.entries(SFX))
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(ROOT, 'referencias', 'sfx', f), '-af',
      `silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:${d},afade=t=out:st=${Math.max(0, d - 0.15)}:d=0.15`, '-ac', '1', '-ar', '44100', path.join(pub, 'sfx2', n + '.wav')]);
  if (!fs.existsSync(path.join(pub, 'mascot.png'))) fs.copyFileSync(path.join(ROOT, 'assets', 'mascots', 'opus.png'), path.join(pub, 'mascot.png'));
}

export async function composeAuto({ inputProps, pub, auto, kind, log = console.log }) {
  prepSfx(pub);
  const client = new Anthropic({ apiKey: auto.key, maxRetries: 3, ...(auto.workspace ? { defaultHeaders: { 'anthropic-workspace-id': auto.workspace } } : {}) });
  const model = auto.model || 'claude-opus-5-5';
  const [pin, pout] = PRICE[model] || PRICE['claude-opus-5-5'];
  const cost = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0, calls: 0, usd: 0 };
  const add = (u) => {
    cost.calls++; cost.input += u.input_tokens || 0; cost.output += u.output_tokens || 0;
    cost.cacheWrite += u.cache_creation_input_tokens || 0; cost.cacheRead += u.cache_read_input_tokens || 0;
    cost.usd = (cost.input * pin + cost.cacheWrite * pin * 1.25 + cost.cacheRead * pin * 0.05 + cost.output * pout) / 1e6;
  };
  let plain = false;
  const call = async (params) => {
    // teste local sem API: AUTO_MOCK=<arquivo com uma resposta que contém o Gen.jsx>; a revisão volta sempre ok
    if (process.env.AUTO_MOCK) return { content: [{ type: 'text', text: params.output_config?.format ? '{"ok":true,"problems":[]}' : fs.readFileSync(process.env.AUTO_MOCK, 'utf8') }], usage: {}, stop_reason: 'end_turn' };
    let msg;
    if (!plain) {
      try { msg = await client.beta.messages.stream({ model, max_tokens: 64000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', ...params }).finalMessage(); } catch (e) {
        if (e?.status !== 400) throw e;
        // recurso extra recusado (fallback de recusa / cache automático): segue sem eles para não perder o vídeo
        log(`sob medida: API recusou parâmetro extra (${String(e.message).slice(0, 160)}), sigo sem`); plain = true;
      }
    }
    if (plain) { const { cache_control, ...p } = params; msg = await client.messages.stream({ model, max_tokens: 64000, ...p }).finalMessage(); }
    add(msg.usage);
    if (msg.stop_reason === 'refusal') throw new Error('o modelo recusou a composição');
    return msg;
  };

  const fps = 30;
  const items = inputProps.script.scenes || inputProps.script.shots || [];
  const durs = inputProps.audio.map((a) => Math.ceil(a.duration * fps));
  const scenes = inputProps.audio.map((a, i) => ({ narration: items[i]?.narration ?? items[i]?.line ?? '', words: a.words || [], len: durs[i] }));
  const k = kind === 'mascote' || kind === 'historia' ? kind : 'motion';
  const lib = fs.readFileSync(path.join(ROOT, 'src', 'custom', 'lib.jsx'), 'utf8');
  const system = [
    { type: 'text', text: `${RULES}\n\nBIBLIOTECA src/custom/lib.jsx (importe de '../lib.jsx'):\n\`\`\`jsx\n${lib}\n\`\`\`\n\nEXEMPLO DE NÍVEL (cenas do CremeFilme aprovado; ali as cores eram constantes INK/OR/WHITE e card fixo: no seu arquivo use T.* e card(T)):\n\`\`\`jsx\n${exampleScenes()}\n\`\`\``, cache_control: { type: 'ephemeral' } },
  ];
  const brand = inputProps.brand || {};
  const task = `${SAFE[k]}\n\nMARCA: ${brand.name || ''} ${brand.handle || ''}\nTÍTULO DO VÍDEO: ${inputProps.script.title || ''}${k === 'motion' ? `\nPALETA DESTE VÍDEO: ${inputProps.script.theme || inputProps.brand?.style || 'creme'}` : ''}\n\n${sceneTable(scenes, inputProps.script)}\n\nEscreva o arquivo Gen.jsx completo num único bloco \`\`\`jsx. Antes do bloco, em no máximo 12 linhas, diga o elemento de cada cena e em que palavra entra.`;
  const messages = [{ role: 'user', content: task }];
  const effort = auto.effort || 'high';

  // quadros revisados: 2 por cena (meio e perto do fim) + o último quadro do vídeo
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((x, y) => x + y, 0));
  const frames = [];
  durs.forEach((d, i) => { frames.push(starts[i] + Math.round(d * 0.45)); frames.push(starts[i] + Math.max(0, d - 8)); });
  const total = durs.reduce((a, b) => a + b, 0);
  const stillsDir = path.join(ROOT, 'out', 'auto-stills');

  async function stills() {
    fs.rmSync(stillsDir, { recursive: true, force: true }); fs.mkdirSync(stillsDir, { recursive: true });
    const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src', 'index.jsx'), publicDir: pub });
    const browserExecutable = process.env.BROWSER_EXECUTABLE || null;
    const props = { ...inputProps };
    const composition = await selectComposition({ serveUrl, id: 'Auto', inputProps: props, browserExecutable });
    const files = [];
    for (const f of frames) {
      const out = path.join(stillsDir, `f${String(files.length).padStart(3, '0')}.png`);
      await renderStill({ composition, serveUrl, inputProps: props, frame: Math.min(f, total - 1), output: out, browserExecutable, chromiumOptions: { gl: 'swangle' } });
      files.push(out);
    }
    const sheet = path.join(ROOT, 'out', 'auto-sheet.jpg');
    const w = k === 'motion' ? 216 : 240; // 4 por linha (2 cenas por linha)
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(stillsDir, 'f%03d.png'), '-vf', `scale=${w}:-2,tile=4x${Math.ceil(files.length / 4)}:padding=6:color=white`, '-frames:v', '1', '-q:v', '3', sheet]);
    return sheet;
  }

  const ReviewSchema = {
    type: 'object', additionalProperties: false, required: ['ok', 'problems'],
    properties: { ok: { type: 'boolean' }, problems: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['scene', 'problem', 'fix'], properties: { scene: { type: 'integer' }, problem: { type: 'string' }, fix: { type: 'string' } } } } },
  };
  async function review(sheet) {
    const msg = await call({
      max_tokens: 8000, output_config: { effort: 'medium', format: { type: 'json_schema', schema: ReviewSchema } },
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(sheet).toString('base64') } },
        { type: 'text', text: `Folha de quadros de um reel (${k}). Ordem: da esquerda para a direita, de cima para baixo; 2 quadros por cena (meio e fim da fala), cenas 1 a ${scenes.length}.\n${scenes.map((s, i) => `Cena ${i + 1}: "${s.narration}"`).join('\n')}\n\n${SAFE[k]}\n\nVocê é o revisor de qualidade antes de ir para o cliente. Aponte SÓ defeitos reais e visíveis: texto cortado pela borda, texto sobreposto a outro texto, elemento cobrindo o rosto do personagem ou a legenda, palavras grudadas ou erro de português, elemento que não tem nada a ver com a fala da cena, cena vazia onde deveria ter elemento, tela poluída/ilegível, QUALQUER coisa por cima ou atrás da legenda/plaquinha ou do título, e texto mal escrito dentro do próprio clipe de fundo (avise mesmo não sendo da camada). Ignore gosto pessoal. ok=true se não houver defeito real. Em fix, diga exatamente o que mudar (posição/tamanho/texto).` },
      ] }],
    });
    const t = msg.content.find((b) => b.type === 'text')?.text || '{}';
    try { return JSON.parse(t); } catch { return { ok: true, problems: [] }; }
  }

  let code = null, lastErr = null, sheet = null, remaining = [];
  let compileFix = 0, reviewRound = 0;
  for (let turn = 0; turn < 8; turn++) {
    log(`sob medida: chamada ${turn + 1} ao ${model}`);
    const msg = await call({ system, messages, output_config: { effort: turn === 0 ? effort : 'medium' }, cache_control: { type: 'ephemeral' } });
    messages.push({ role: 'assistant', content: msg.content });
    try { code = codeOf(msg); } catch (e) {
      lastErr = e.message;
      if (++compileFix > 3) break;
      messages.push({ role: 'user', content: `Não achei o arquivo na resposta (${e.message}). Devolva o Gen.jsx completo num bloco \`\`\`jsx.` });
      continue;
    }
    fs.writeFileSync(GEN, code);
    fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
    fs.copyFileSync(GEN, path.join(ROOT, 'out', 'auto-Gen.jsx')); // cópia para revisão (fica mesmo se cair no molde)
    try { sheet = await stills(); lastErr = null; } catch (e) {
      lastErr = String(e.message || e).split('\n').slice(0, 12).join('\n').slice(0, 1500);
      log(`sob medida: erro ao renderizar: ${lastErr.split('\n')[0]}`);
      if (++compileFix > 3) break;
      messages.push({ role: 'user', content: `O arquivo deu erro ao renderizar:\n${lastErr}\n\nCorrija a causa e devolva o Gen.jsx completo.` });
      continue;
    }
    if (reviewRound >= 3) break; // já corrigiu 3 vezes depois de revisar: entrega
    const r = await review(sheet);
    remaining = r.ok ? [] : r.problems || [];
    log(`sob medida: revisão ${reviewRound + 1}: ${remaining.length ? remaining.map((p) => `cena ${p.scene}: ${p.problem}`).join(' | ') : 'ok'}`);
    if (!remaining.length) break;
    reviewRound++;
    messages.push({ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(sheet).toString('base64') } },
      { type: 'text', text: `Quadros do seu arquivo (2 por cena, em ordem). O revisor achou:\n${remaining.map((p) => `- cena ${p.scene}: ${p.problem} -> ${p.fix}`).join('\n')}\n\nCorrija só isso (mantenha o resto) e devolva o Gen.jsx completo.` },
    ] });
  }
  if (lastErr || !code) {
    fs.writeFileSync(GEN, EMPTY);
    throw new Error(`composição sob medida falhou: ${lastErr || 'sem código'}`);
  }
  if (remaining.length && reviewRound >= 3) {
    // a última correção não foi revisada de novo: confere uma vez (só para avisar)
    try { const r = await review(sheet); remaining = r.ok ? [] : r.problems || []; } catch { /* aviso é opcional */ }
  }
  cost.usd = Number(cost.usd.toFixed(3));
  log(`sob medida: pronto em ${cost.calls} chamadas, US$ ${cost.usd} (${cost.input + cost.cacheRead + cost.cacheWrite} tokens de entrada, ${cost.output} de saída)`);
  return { code, cost, sheet, remaining };
}
