// Análise de reels virais: o GitHub Actions transcreve o vídeo (Whisper) e manda transcrição + quadros;
// aqui o Claude extrai gancho, estrutura, re-ganchos e CTA, e salva um MOLDE de roteiro por cliente (kv viral:<id>).
// Os geradores de roteiro (reel.mjs) copiam a estrutura desses moldes, trocando o conteúdo pelo tema.
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { makeApi, check } from './pipeline.mjs';
import { kvGet, kvSet } from './kv.mjs';

const MODEL = process.env.VIRAL_MODEL || 'claude-sonnet-5-5';
const MAX = 8; // moldes guardados por cliente

const Viral = z.object({
  topic: z.string(),
  hook: z.string(),
  hook_type: z.string(),
  hook_formula: z.string(),
  structure: z.array(z.object({ block: z.string(), seconds: z.string(), what: z.string() })),
  rehooks: z.array(z.string()),
  cta: z.string(),
  pace: z.string(),
  visual: z.string(),
  why_works: z.string(),
  template: z.string(),
});

export async function analyzeViral({ clientId, source, transcript, segments = [], sheet, duration, cuts }) {
  const api = makeApi(clientId);
  const timed = segments.length
    ? segments.map((s) => `[${s.start.toFixed(1)}s] ${s.text.trim()}`).join('\n')
    : transcript;
  const content = [];
  if (sheet) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: sheet } });
  content.push({ type: 'text', text:
    `Você analisa reels VIRAIS para copiar o que funciona. Acima: quadros do vídeo em ordem (esquerda para direita, de cima para baixo, um a cada ~${Math.max(1, Math.round((duration || 30) / 16))}s).\n` +
    `Duração: ${Math.round(duration || 0)}s. Cortes de cena detectados: ${cuts ?? '?'} (≈ ${(duration && cuts ? (duration / Math.max(cuts, 1)).toFixed(1) : '?')}s por corte).\n\nFALA (transcrição com tempo):\n${timed || '(sem fala)'}\n\n` +
    `Extraia (pt-BR):\n- topic: o assunto em 1 linha.\n- hook: a primeira fala EXATA (e o texto na tela, se houver).\n- hook_type: o tipo (resultado com número, contraste, erro, segredo, pergunta, prova...).\n` +
    `- hook_formula: o gancho como fórmula reutilizável com lacunas, ex.: "O [ferramenta] me fez [resultado] em [prazo]".\n` +
    `- structure: os blocos em ordem (gancho, tensão, passos, virada, prova, CTA...) com o trecho de tempo e o que acontece (fala + imagem).\n` +
    `- rehooks: as frases que reabrem a curiosidade no meio, exatas.\n- cta: a chamada final exata e o que promete.\n` +
    `- pace: ritmo (segundos por corte, palavras por frase, como a legenda aparece).\n- visual: como a imagem acompanha a fala (o que aparece quando cada coisa é dita).\n` +
    `- why_works: por que prende, em 2 a 3 linhas.\n- template: um MOLDE de roteiro com lacunas [ASSIM], cena por cena, que dá para reaplicar a qualquer tema mantendo ganchos, re-ganchos e ritmo.` });
  const msg = await api.parse({
    model: MODEL, max_tokens: 8000, output_config: { effort: 'medium', format: zodOutputFormat(Viral) },
    messages: [{ role: 'user', content }],
  });
  check(msg, 'análise de viral');
  if (!msg.parsed_output) throw new Error('análise de viral: saída não validou no schema');
  const v = { ...msg.parsed_output, source: source || 'vídeo enviado', at: Date.now(), duration: Math.round(duration || 0), from: 'video' };
  // se esse link já virou molde pelo texto (/tendencias), o vídeo analisado substitui
  const list = kvGet(`viral:${clientId}`, []).filter((x) => !(source && x.source === source));
  list.unshift(v);
  kvSet(`viral:${clientId}`, list.slice(0, MAX));
  return { v, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

export const viralList = (clientId) => kvGet(`viral:${clientId}`, []);
export function clearVirals(clientId) { kvSet(`viral:${clientId}`, []); }

/** Bloco que entra no prompt dos roteiros: os moldes mais recentes do cliente. */
export function viralBlock(clientId) {
  const list = viralList(clientId).slice(0, 3);
  if (!list.length) return '';
  return `\n\nREELS VIRAIS DO NICHO (analisados de vídeos reais que bombaram). COPIE o formato: escolha o molde que melhor serve ao tema e siga o MESMO tipo de gancho, a MESMA ordem de blocos, os MESMOS tipos de re-gancho e o MESMO estilo de CTA, trocando só o conteúdo pelo tema pedido:\n` +
    list.map((v, i) => `--- MOLDE ${i + 1} (${v.topic}, ${v.duration}s) ---\nGancho original: "${v.hook}" | fórmula: ${v.hook_formula}\nBlocos: ${v.structure.map((s) => `${s.block} (${s.seconds}): ${s.what}`).join(' → ')}\nRe-ganchos: ${v.rehooks.join(' | ')}\nCTA: ${v.cta}\nRitmo: ${v.pace}\nImagem x fala: ${v.visual}\nMolde:\n${v.template}`).join('\n\n');
}

export function viralText(v) {
  return `🔥 VIRAL ANALISADO: ${v.topic} (${v.duration}s)\n\n` +
    `🎣 Gancho: "${v.hook}"\nTipo: ${v.hook_type}\nFórmula: ${v.hook_formula}\n\n` +
    `🧱 Estrutura:\n${v.structure.map((s) => `• ${s.block} (${s.seconds}): ${s.what}`).join('\n')}\n\n` +
    `🔁 Re-ganchos: ${v.rehooks.map((r) => `"${r}"`).join(', ') || '-'}\n📣 CTA: ${v.cta}\n⏱️ Ritmo: ${v.pace}\n\n💡 ${v.why_works}\n\n` +
    `Salvei como molde. Os próximos roteiros vão copiar essa estrutura.`;
}

// ---------- tendências coladas (ex.: resposta do Muse/Meta AI com os reels que estão bombando) ----------
const Trends = z.object({
  items: z.array(Viral.extend({ link: z.string(), metrics: z.string() })),
});

/** Converte um texto livre com vários reels virais em moldes (um por reel). Devolve os moldes e os links achados. */
export async function ingestTrends({ clientId, text }) {
  const api = makeApi(clientId);
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(Trends) },
    messages: [{ role: 'user', content:
      `Abaixo está uma lista de reels que estão viralizando (texto colado de outra IA ou pesquisa). Transforme CADA reel em um molde reutilizável.\n` +
      `Para cada um: link (URL do reel, ou "" se não tiver), metrics (views/curtidas/comentários como vieram, ou ""), topic, hook (primeira fala exata), hook_type, ` +
      `hook_formula (gancho com lacunas, ex.: "O [ferramenta] me fez [resultado] em [prazo]"), structure (blocos em ordem com tempo e o que acontece), rehooks, cta, pace, visual, ` +
      `why_works e template (roteiro molde cena por cena com lacunas [ASSIM]). Se faltar alguma informação, deduza do que veio, sem inventar números. pt-BR.\n\nTEXTO:\n${text.slice(0, 30000)}` }],
  });
  check(msg, 'tendências');
  const items = msg.parsed_output?.items || [];
  const list = kvGet(`viral:${clientId}`, []);
  const now = Date.now();
  const novos = items.map((it, i) => {
    const { link, metrics, ...v } = it;
    return { ...v, source: link || `tendência ${i + 1}`, metrics, at: now - i, duration: 0, from: 'texto' };
  });
  const links = new Set(novos.map((v) => v.source));
  kvSet(`viral:${clientId}`, [...novos, ...list.filter((x) => !links.has(x.source))].slice(0, MAX));
  return { items: novos, links: items.map((x) => x.link).filter((l) => /^https?:\/\//.test(l)), costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tema da agenda a partir dos virais ----------
// O tema do próximo reel sai de um molde viral do cliente (o menos usado), adaptado ao que a marca vende e ao público dela.
const Theme = z.object({ theme: z.string(), hook: z.string(), format: z.string(), why: z.string() });

export async function themeFromVirals({ clientId, brandJson, kind = 'motion', onBudgetAlert }) {
  const list = viralList(clientId);
  if (!list.length) return null;
  const v = [...list].sort((a, b) => (a.usedAt || 0) - (b.usedAt || 0))[0];
  const api = makeApi(clientId, onBudgetAlert);
  const msg = await api.parse({
    model: process.env.THEME_MODEL || 'claude-sonnet-5-5', max_tokens: 2000, output_config: { effort: 'low', format: zodOutputFormat(Theme) },
    messages: [{ role: 'user', content:
      `MARCA (o que ela vende e para quem):\n${brandJson}\n\nREEL VIRAL DE REFERÊNCIA (do nicho):\nAssunto: ${v.topic}\nGancho: "${v.hook}" (fórmula: ${v.hook_formula})\nPor que funciona: ${v.why_works}\n\n` +
      `Crie o tema do PRÓXIMO reel desta marca (formato: ${kind === 'historia' ? 'mini-história animada com personagens, começo, meio e fim' : kind === 'mascote' ? 'mascote 3D explicando' : 'motion graphics explicando'}).\n` +
      `Regras: copie o TIPO de gancho e o ângulo que fez o viral funcionar, mas o assunto tem que ser do mundo da marca (o serviço que ela vende, as dores e desejos do público dela, bastidores e resultados reais). ` +
      `Nada genérico de tecnologia (proibido "celular x IA", "o futuro da IA" e afins). Não invente clientes, números ou prêmios da marca.\n` +
      `theme: 1 linha concreta. hook: a 1ª frase do vídeo (pt-BR, seguindo a fórmula). format: o formato. why: 1 linha.` }],
  });
  check(msg, 'tema da agenda');
  if (!msg.parsed_output) return null;
  const all = viralList(clientId);
  const hit = all.find((x) => x.at === v.at && x.source === v.source);
  if (hit) { hit.usedAt = Date.now(); kvSet(`viral:${clientId}`, all); }
  return { ...msg.parsed_output, from: v.source || v.topic, costUsd: Number(api.ctx.spent.toFixed(4)) };
}
