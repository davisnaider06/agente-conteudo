// Pipeline de carrossel: pesquisa -> roteiro -> render -> revisão visual -> (refaz)
// Usa a API da Anthropic (ANTHROPIC_API_KEY no .env)
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { renderCarousel } from './render-carousel.mjs';
import { assertCanSpend, record } from './budget.mjs';
import { brandDir, CONTENT } from './paths.mjs';

const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5';
const MAX_ROUNDS = Number(process.env.MAX_REVIEW_ROUNDS ?? 2);
let client;
const sdk = () => (client ??= new Anthropic(process.env.ANTHROPIC_WORKSPACE_ID
  ? { defaultHeaders: { 'anthropic-workspace-id': process.env.ANTHROPIC_WORKSPACE_ID } } : {}));

// Toda chamada passa por aqui: checa o orçamento antes e registra o custo real depois.
export function makeApi(clientId, onAlert) {
  const ctx = { spent: 0 };
  const wrap = (fn) => async (params) => {
    assertCanSpend(ctx.spent);
    const msg = await fn(params);
    const { cost, crossed } = record(clientId, params.model, msg.usage);
    ctx.spent += cost;
    if (crossed) onAlert?.();
    return msg;
  };
  return {
    ctx,
    create: wrap((p) => sdk().messages.create(p)),
    parse: wrap((p) => sdk().messages.parse(p)),
  };
}

const Slide = z.object({
  type: z.enum(['cover', 'text', 'point', 'cta']),
  tag: z.string(), num: z.string().nullable(), title: z.string(),
  subtitle: z.string().nullable(), body: z.string().nullable(), note: z.string().nullable(),
});
const Carousel = z.object({
  slides: z.array(Slide), caption: z.string(), hashtags: z.array(z.string()), sources: z.array(z.string()),
});
const Review = z.object({ approved: z.boolean(), score: z.number(), issues: z.array(z.string()) });

export function check(msg, step) {
  if (msg.stop_reason === 'refusal') throw new Error(`${step}: recusado pelo modelo (${msg.stop_details?.category ?? 'sem categoria'})`);
  if (msg.stop_reason === 'max_tokens') throw new Error(`${step}: resposta cortada por max_tokens`);
}
const imageBlock = (file) => ({
  type: 'image',
  source: { type: 'base64', media_type: file.endsWith('.png') ? 'image/png' : 'image/jpeg', data: fs.readFileSync(file).toString('base64') },
});

/**
 * @param {object} o
 * @param {string} o.brand
 * @param {string} [o.theme]
 * @param {string} [o.feedback]    pedido de ajuste do cliente
 * @param {object} [o.previous]    carrossel anterior (ajuste)
 * @param {string} [o.performance] resumo dos últimos posts do Instagram
 * @param {(msg:string)=>void} [o.onProgress]
 */
export async function generateCarousel({ brand, clientId = brand, theme = '', feedback, previous, performance = '', onProgress = console.log, onBudgetAlert }) {
  const api = makeApi(clientId, onBudgetAlert);
  const bDir = brandDir(brand);
  const brandJson = fs.readFileSync(path.join(bDir, 'brand.json'), 'utf8');
  const styleGuide = fs.readFileSync(path.resolve('prompts', 'carousel-style.md'), 'utf8');
  const refDir = [path.join(bDir, 'referencias'), path.resolve('..', 'posts_carrosséis')].find((d) => fs.existsSync(d));
  const refs = refDir ? fs.readdirSync(refDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).slice(0, 2).map((f) => path.join(refDir, f)) : [];

  // 1. pesquisa (pula quando é ajuste de um carrossel existente)
  let brief = previous?.brief ?? '';
  if (!brief) {
    onProgress('🔎 Pesquisando a pauta...');
    const messages = [{ role: 'user', content:
      `Você é o estrategista de conteúdo desta marca:\n${brandJson}\n\n` +
      (performance ? `DESEMPENHO RECENTE NO INSTAGRAM DA MARCA:\n${performance}\n\n` : '') +
      (theme ? `Tema pedido: "${theme}".` : 'Escolha UM tema forte e atual dentro do posicionamento da marca, evitando repetir temas recentes.') +
      `\nPesquise na web fatos recentes, números e casos reais (Brasil de preferência) para um carrossel de Instagram. ` +
      `Entregue um briefing curto: ângulo/gancho, 3-5 fatos com número e URL da fonte, e a ação final do leitor. Nada inventado.` }];
    let msg;
    for (let i = 0; i < 4; i++) {
      msg = await api.create({
        model: MODEL, max_tokens: 16000, output_config: { effort: 'medium' },
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 6 }], messages,
      });
      if (msg.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: msg.content });
    }
    check(msg, 'pesquisa');
    brief = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  }

  const write = async (issues, prev) => {
    onProgress(prev ? '✍️ Ajustando o texto...' : '✍️ Escrevendo o carrossel...');
    const msg = await api.parse({
      model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Carousel) },
      messages: [{ role: 'user', content: [
        ...refs.map(imageBlock),
        { type: 'text', text:
          `As imagens acima são referências de ESTRUTURA e nível de qualidade (não copie a marca delas).\n\n` +
          `MARCA:\n${brandJson}\n\nGUIA DE ESTILO:\n${styleGuide}\n\nBRIEFING:\n${brief}\n` +
          (prev ? `\nVERSÃO ANTERIOR:\n${JSON.stringify({ slides: prev.slides, caption: prev.caption })}\n\nCORRIJA TUDO ISTO:\n- ${issues.join('\n- ')}` : '') },
      ] }],
    });
    check(msg, 'roteiro');
    if (!msg.parsed_output) throw new Error('roteiro: saída não validou no schema');
    return msg.parsed_output;
  };

  const review = async (files, carousel) => {
    onProgress('🧐 Revisando as imagens...');
    const msg = await api.parse({
      model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Review) },
      messages: [{ role: 'user', content: [
        ...files.map(imageBlock),
        { type: 'text', text:
          `Você é diretor de arte e editor sênior de agência. Avalie este carrossel (imagens acima, em ordem) com rigor.\n` +
          `MARCA:\n${brandJson}\nGUIA:\n${styleGuide}\nTEXTO-FONTE:\n${JSON.stringify(carousel.slides)}\n\n` +
          `Reprove se houver: texto sobreposto/cortado/encostando no rodapé; rabisco cobrindo outra palavra; mais de 2 destaques por slide; ` +
          `capa com título acima de 3 linhas; gancho genérico; número sem fonte; erro de português; tom fora da marca; CTA vago. ` +
          `score 0-10. Em issues: slide + correção concreta no TEXTO (o layout é fixo).` },
      ] }],
    });
    check(msg, 'revisão');
    return msg.parsed_output;
  };

  let carousel = previous ? await write([feedback], previous) : await write();
  const id = `${brand}-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  let result, verdict;
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    onProgress(`🎨 Renderizando (rodada ${round})...`);
    const specPath = path.join(CONTENT, `${id}.json`);
    fs.mkdirSync(path.dirname(specPath), { recursive: true });
    fs.writeFileSync(specPath, JSON.stringify({ brand, id, ...carousel }, null, 2));
    result = await renderCarousel(specPath);
    verdict = await review(result.files, carousel);
    if (verdict.approved) break;
    if (round < MAX_ROUNDS) carousel = await write(verdict.issues, carousel);
  }

  const caption = `${carousel.caption}\n\n${carousel.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  const out = { id, brand, theme, brief, ...carousel, captionFull: caption, files: result.files, outDir: result.outDir, review: verdict, costUsd: Number(api.ctx.spent.toFixed(4)) };
  fs.writeFileSync(path.join(result.outDir, 'post.json'), JSON.stringify(out, null, 2));
  fs.writeFileSync(path.join(result.outDir, 'legenda.txt'), `${caption}\n\nFontes:\n${carousel.sources.join('\n')}`);
  return out;
}
