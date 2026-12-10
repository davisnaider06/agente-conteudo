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

const Batch = z.object({ items: z.array(z.object({ theme: z.string(), hook: z.string(), why: z.string() })) });

export const bankOf = (clientId) => kvGet(`themes:${clientId}`, null);
export const saveBank = (clientId, bank) => kvSet(`themes:${clientId}`, bank);
export const approvedLeft = (bank) => (bank?.items || []).filter((x) => x.status === 'ok').length;
export const pendingCount = (bank) => (bank?.items || []).filter((x) => x.status === 'pending').length;

/** Gera um lote novo de temas e acrescenta ao banco como "pending" (o admin corta e aprova). */
export async function generateThemeBatch({ clientId, brandJson, onBudgetAlert }) {
  const bank = bankOf(clientId) || { items: [] };
  const used = bank.items.filter((x) => x.status !== 'pending').slice(-30).map((x) => `- ${x.theme}`).join('\n');
  const virals = viralList(clientId).slice(0, 6)
    .map((v, i) => `${i + 1}. ${v.topic} | gancho: "${v.hook}" | fórmula: ${v.hook_formula} | por que funciona: ${v.why_works}`).join('\n');
  const api = makeApi(clientId, onBudgetAlert);
  const msg = await api.parse({
    model: process.env.THEME_MODEL || 'claude-sonnet-5-5', max_tokens: 4000, output_config: { effort: 'medium', format: zodOutputFormat(Batch) },
    messages: [{ role: 'user', content:
      `MARCA (o que ela vende e para quem):\n${brandJson}\n\n` +
      (virals ? `REELS VIRAIS DO NICHO (copie o TIPO de gancho e o ângulo, não o assunto):\n${virals}\n\n` : '') +
      (used ? `TEMAS JÁ USADOS OU CORTADOS (não repita):\n${used}\n\n` : '') +
      `Crie ${BATCH} temas de reel para esta marca, variados entre si. Cada tema precisa funcionar como mini-história animada, motion graphics ou mascote explicando.\n` +
      `Regras: assunto do mundo da marca (o serviço que ela vende, dores e desejos do público dela, bastidores, resultados reais). Nada genérico de tecnologia. ` +
      `Não invente clientes, números ou prêmios. pt-BR.\n` +
      `theme: 1 linha concreta. hook: a 1ª frase do vídeo, curta e forte. why: por que vai prender, em 1 linha curta.` }],
  });
  check(msg, 'banco de temas');
  const items = (msg.parsed_output?.items || []).slice(0, BATCH).map((x) => ({ ...x, status: 'pending' }));
  if (!items.length) throw new Error('banco de temas: a IA não devolveu temas');
  // lote anterior que não foi revisado sai: o novo substitui
  const kept = bank.items.filter((x) => x.status !== 'pending');
  bank.items = [...kept, ...items];
  bank.review = items.map((_, i) => kept.length + i); // itens do lote em revisão pelo admin
  bank.batchAt = Date.now();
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
  return { theme: it.theme, hook: it.hook, format: '', why: it.why, from: 'banco de temas' };
}

