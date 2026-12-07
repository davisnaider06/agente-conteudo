// Controle de gasto da API: soma o custo real de cada chamada e bloqueia ao bater o teto.
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve('data', 'usage.json');

// US$ por milhão de tokens (preço de tabela da Anthropic)
const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
};
const WEB_SEARCH_USD = 0.01; // US$ 10 por 1.000 buscas

export const LIMITS = {
  monthUsd: Number(process.env.BUDGET_USD_MONTH ?? 10),   // teto mensal total
  postUsd: Number(process.env.BUDGET_USD_POST ?? 1),      // teto por post (para no meio se passar)
  postsPerDay: Number(process.env.MAX_POSTS_PER_DAY ?? 1), // por cliente
  alertPct: 0.8,                                           // avisa o admin ao atingir 80%
};

export class BudgetError extends Error {}

const month = () => new Date().toISOString().slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);

function load() {
  let u = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
  if (!u || u.month !== month()) u = { month: month(), spentUsd: 0, alerted: false, byClient: {}, postsByDay: {} };
  return u;
}
function save(u) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(u, null, 2));
}

export function costOf(model, usage = {}) {
  const p = PRICES[model] ?? PRICES['claude-opus-5-5'];
  const write = (usage.cache_creation_input_tokens ?? 0) * p.in * 1.25;
  const read = (usage.cache_read_input_tokens ?? 0) * p.cacheRead;
  const tokens = ((usage.input_tokens ?? 0) * p.in + (usage.output_tokens ?? 0) * p.out + write + read) / 1e6;
  const searches = (usage.server_tool_use?.web_search_requests ?? 0) * WEB_SEARCH_USD;
  return tokens + searches;
}

/** Lança BudgetError se o mês ou o post já estouraram. */
export function assertCanSpend(postSpent = 0) {
  const u = load();
  if (u.spentUsd >= LIMITS.monthUsd)
    throw new BudgetError(`Orçamento do mês esgotado (US$ ${u.spentUsd.toFixed(2)} de US$ ${LIMITS.monthUsd}).`);
  if (postSpent >= LIMITS.postUsd)
    throw new BudgetError(`Este post passou do teto de US$ ${LIMITS.postUsd} e foi interrompido.`);
}

/** Registra o gasto de uma chamada. Retorna true se acabou de cruzar o alerta de 80%. */
export function record(clientId, model, usage) {
  const u = load();
  const c = costOf(model, usage);
  u.spentUsd += c;
  u.byClient[clientId] = (u.byClient[clientId] ?? 0) + c;
  let crossed = false;
  if (!u.alerted && u.spentUsd >= LIMITS.monthUsd * LIMITS.alertPct) { u.alerted = true; crossed = true; }
  save(u);
  return { cost: c, crossed };
}

/** Limite de posts por dia por cliente. */
export function assertPostsToday(clientId) {
  const n = load().postsByDay[`${clientId}:${today()}`] ?? 0;
  if (n >= LIMITS.postsPerDay)
    throw new BudgetError(`Limite de ${LIMITS.postsPerDay} post(s) por dia atingido para este cliente. Amanhã libera de novo.`);
}
export function countPost(clientId) {
  const u = load();
  const k = `${clientId}:${today()}`;
  u.postsByDay[k] = (u.postsByDay[k] ?? 0) + 1;
  save(u);
}

export function summary() {
  const u = load();
  const lines = Object.entries(u.byClient).map(([k, v]) => `• ${k}: US$ ${v.toFixed(2)}`);
  return `Gasto em ${u.month}: US$ ${u.spentUsd.toFixed(2)} de US$ ${LIMITS.monthUsd} ` +
    `(${Math.round((u.spentUsd / LIMITS.monthUsd) * 100)}%)\n${lines.join('\n') || '• nenhum gasto ainda'}\n` +
    `Limites: US$ ${LIMITS.postUsd}/post, ${LIMITS.postsPerDay} post/dia por cliente.`;
}
