// Banco de temas aprovados: 1x por semana o agente gera ~10 temas (com gancho) por cliente a partir dos moldes virais
// e da marca, o ADMIN corta os ruins no Telegram e a agenda usa só os aprovados, na ordem.
// kv themes:<id> = { batchAt, review: [índices do lote em revisão], items: [{ theme, hook, why, status: pending|ok|cut|used, usedAt }] }
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { makeApi, check } from './pipeline.mjs';
import { kvGet, kvSet } from './kv.mjs';
import { viralList } from './viral.mjs';

export const BATCH = Number(process.env.THEMES_PER_BATCH ?? 10);
export const LOW = 2; // aprovados restantes que disparam um lote novo

export const bankOf = (clientId) => kvGet(`themes:${clientId}`, null);
export const saveBank = (clientId, bank) => kvSet(`themes:${clientId}`, bank);
export const approvedLeft = (bank) => (bank?.items || []).filter((x) => x.status === 'ok').length;
export const pendingCount = (bank) => (bank?.items || []).filter((x) => x.status === 'pending').length;

export const THEMES_V = 5; // versão do gerador: lote antigo pendente é refeito
const Batch = z.object({ items: z.array(z.object({
  kind: z.enum(['desafio', 'caso', 'processo', 'resultado']), hook: z.string(), theme: z.string(), overlay: z.string(), steps: z.array(z.string()), source: z.string(), why: z.string(), value: z.string(), hook_score: z.number(), value_score: z.number(),
})) });

/** Resultados reais do cliente: brand.json "results" + o que o admin cadastrou (/resultados). */
export function resultsOf(clientId, brandJson) {
  let fromBrand = [];
  try { fromBrand = JSON.parse(brandJson).results || []; } catch {}
  return [...fromBrand, ...kvGet(`results:${clientId}`, [])].filter(Boolean);
}

const EXAMPLES = `- "Eu bati 1 milhão de visualizações pela primeira vez essa semana!" (overlay: contador 0 → 1.000.000) e depois o passo a passo de como fez
- "O Claude me fez viralizar em uma semana" e depois os passos
- "Fechei 3 contratos em 7 dias com um vídeo de 30 segundos" (overlay: notificações de contrato chegando)`;

/** Casos públicos verificáveis do nicho (web search), usados quando o cliente não tem resultado cadastrado. */
async function publicCases(api, brandJson) {
  const messages = [{ role: 'user', content:
    `MARCA:\n${brandJson}\n\nPesquise na web (até 4 buscas) CASOS REAIS e recentes do nicho desta marca, com NÚMERO concreto e verificável: ` +
    `vídeos/campanhas que bateram X visualizações, marcas que cresceram X seguidores, filmes feitos com IA que viralizaram, resultados de produtoras e criadores. ` +
    `Liste até 10 casos: quem, o número, em quanto tempo, como fez (2-3 passos) e a URL da fonte. Só casos com fonte; nada inventado.` }];
  let msg;
  for (let i = 0; i < 4; i++) {
    msg = await api.create({ model: process.env.THEME_MODEL || 'claude-sonnet-5-5', max_tokens: 6000, output_config: { effort: 'low' },
      tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 4 }], messages });
    if (msg.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: msg.content });
  }
  check(msg, 'casos públicos');
  return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
}

/** Gera um lote novo de temas (gancho de RESULTADO com número + passo a passo) e acrescenta ao banco como "pending". */
export async function generateThemeBatch({ clientId, brandJson, stats = null, onBudgetAlert }) {
  const bank = bankOf(clientId) || { items: [] };
  if (bank.v !== THEMES_V) for (const x of bank.items) if (x.status === 'ok') x.status = 'cut'; // temas do gerador antigo saem da fila
  const used = bank.items.filter((x) => x.status !== 'pending').slice(-30).map((x) => `- ${x.hook || x.theme}`).join('\n');
  const virals = viralList(clientId).slice(0, 6)
    .map((v, i) => `${i + 1}. gancho: "${v.hook}" | fórmula: ${v.hook_formula} | por que funciona: ${v.why_works}`).join('\n');
  const results = resultsOf(clientId, brandJson);
  const api = makeApi(clientId, onBudgetAlert);
  const cases = results.length ? '' : await publicCases(api, brandJson);
  const msg = await api.parse({
    model: process.env.THEME_MODEL || 'claude-sonnet-5-5', max_tokens: 10000, output_config: { effort: 'medium', format: zodOutputFormat(Batch) },
    messages: [{ role: 'user', content:
      `MARCA:\n${brandJson}\n\n` +
      (results.length ? `RESULTADOS REAIS DA MARCA (a ÚNICA fonte de números em 1ª pessoa):\n${results.map((r) => `- ${r}`).join('\n')}\n\n`
        : `A marca NÃO tem resultados próprios. NUNCA atribua a ela um resultado que ela não teve. CASOS PÚBLICOS pesquisados (com fonte), para contar como de terceiros ("Esse vídeo feito com IA bateu X em Y dias, e foi feito assim"):\n${cases}\n\n`) +
      `CONTA DO INSTAGRAM DA MARCA HOJE: ${stats ? `${stats.followers} seguidores, ${stats.posts} posts, ${stats.views} views somadas nos últimos vídeos (melhor vídeo: ${stats.best})` : 'conta nova ou sem dados'}.\n\n` +
      (virals ? `GANCHOS VIRAIS DO NICHO (copie a força e o tipo):\n${virals}\n\n` : '') +
      (used ? `JÁ USADOS OU CORTADOS (não repita):\n${used}\n\n` : '') +
      `REGRA CENTRAL de todo tema: (1) GANCHO forte e atrativo nos 3 primeiros segundos, de preferência um resultado com número e prazo; (2) o resto do vídeo ENTREGA VALOR real: quem assiste aprende ou leva algo que pode usar (passo a passo, método, erro a evitar, ferramenta).\n` +
      `Crie ${BATCH + 4} temas de reel. Formatos possíveis (kind), sem cota fixa, use o que render o melhor gancho + valor:\n` +
      `- desafio: série VERDADEIRA em 1ª pessoa, ex.: "Dia {dia} tentando bater 1 milhão de views só com vídeos feitos por IA". Use as lacunas {dia}, {views}, {seguidores} e {meta}: o agente troca pelos números REAIS da conta na hora de postar. Overlay: contador saindo do número real até a meta. Cada tema do desafio mostra um passo diferente do método.\n` +
      `- caso: caso público real com número, contado como de terceiros, com a URL em source.\n` +
      `- processo: fato real do jeito de trabalhar da marca com número que esteja no cadastro dela (prazo, etapas, formatos).\n` +
      `- resultado: só se houver RESULTADOS REAIS DA MARCA acima.\n` +
      `TODO tema é um GANCHO DE RESULTADO: uma isca forte com NÚMERO concreto e PRAZO, que dá vontade de saber como foi feito, ` +
      `e o resto do vídeo mostra o passo a passo de como chegou lá. Exemplos do nível exigido:\n${EXAMPLES}\n\n` +
      `PROIBIDO: tema explicativo ou genérico ("o que é IA", "dicas de vídeo", "a importância de..."), gancho sem número, número inventado. ` +
      `Todo número tem que estar nos resultados, nos casos ou no cadastro acima, ou ser uma lacuna do desafio. pt-BR, fala natural.\n` +
      `Campos: hook = a 1ª frase falada (curta, com o número e o prazo, tom de conquista); theme = 1 linha do que o vídeo conta; ` +
      `overlay = o elemento na tela que prova o número (ex.: "contador 0 → 1.000.000 views", "gráfico de seguidores subindo", "notificações chegando"); ` +
      `steps = 3 a 5 passos curtos do como; source = "resultado da marca" ou a URL do caso público; why = 1 linha; ` +
      `value = o que quem assiste aprende ou leva (1 linha); hook_score e value_score = nota honesta de 0 a 10 para cada critério.` }],
  });
  check(msg, 'banco de temas');
  // só ficam os que cumprem os dois critérios (gancho forte E valor), os melhores primeiro
  // (nota 7+ nos dois primeiro; completa com os melhores que tiraram 5+ nos dois, para o lote não vir vazio)
  const all = (msg.parsed_output?.items || []).sort((a, b) => Math.min(b.hook_score, b.value_score) - Math.min(a.hook_score, a.value_score) || (b.hook_score + b.value_score) - (a.hook_score + a.value_score));
  const items = all.filter((x) => Math.min(x.hook_score, x.value_score) >= 5).slice(0, BATCH).map((x) => ({ ...x, status: 'pending' }));
  if (!items.length) throw new Error('banco de temas: a IA não devolveu temas');
  const kept = bank.items.filter((x) => x.status !== 'pending');
  bank.items = [...kept, ...items];
  bank.review = items.map((_, i) => kept.length + i); // itens do lote em revisão pelo admin
  bank.batchAt = Date.now(); bank.v = THEMES_V; bank.noResults = !results.length;
  saveBank(clientId, bank);
  return { bank, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

/** Próximo tema aprovado (na ordem), marcado como usado. null se não houver. */
export function takeApproved(clientId) {
  const bank = bankOf(clientId);
  const it = bank?.items.find((x) => x.status === 'ok');
  if (!it) return null;
  it.status = 'used'; it.usedAt = Date.now();
  saveBank(clientId, bank);
  const theme = it.steps?.length ? `${it.theme}. Mostrar na tela: ${it.overlay}. Passo a passo: ${it.steps.join('; ')}. Fonte do número: ${it.source}` : it.theme;
  return { theme, hook: it.hook, kind: it.kind, format: 'gancho de resultado + passo a passo', why: it.why, from: 'banco de temas' };
}


/** Troca as lacunas do desafio ({dia}, {views}, {seguidores}, {meta}) pelos números reais. O dia 1 é o 1º post do desafio. */
export function fillChallenge(clientId, idea, stats) {
  if (!/\{(dia|views|seguidores|meta)\}/.test(`${idea.hook} ${idea.theme}`)) return idea;
  const bank = bankOf(clientId);
  if (bank && !bank.challengeStart) { bank.challengeStart = Date.now(); saveBank(clientId, bank); }
  const dia = Math.floor((Date.now() - (bank?.challengeStart ?? Date.now())) / 86400e3) + 1;
  const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');
  const sub = (t) => t.replace(/\{dia\}/g, dia).replace(/\{views\}/g, fmt(stats?.views)).replace(/\{seguidores\}/g, fmt(stats?.followers)).replace(/\{meta\}/g, '1.000.000');
  return { ...idea, hook: sub(idea.hook), theme: `${sub(idea.theme)}. Números reais de hoje: dia ${dia} do desafio, ${fmt(stats?.views)} views, ${fmt(stats?.followers)} seguidores (use só estes)` };
}
