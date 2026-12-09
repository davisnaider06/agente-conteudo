// Pesquisa do nicho: o que funciona no perfil do cliente + posts com mais engajamento de concorrentes + tendências na web.
// Gera um resumo e uma fila de ideias de reel. Roda 1x por semana por cliente (barato: Haiku + até 3 buscas).
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { makeApi, check } from './pipeline.mjs';
import { brandDir } from './paths.mjs';
import { recentPerformance, competitorTopPosts } from './instagram.mjs';

const MODEL = process.env.RESEARCH_MODEL || process.env.REEL_MODEL || 'claude-haiku-5-5';

const Ideas = z.object({
  summary: z.string(),
  ideas: z.array(z.object({ theme: z.string(), hook: z.string(), format: z.string(), why: z.string() })),
});

export async function researchNiche({ client, ig, onBudgetAlert, log = () => {} }) {
  const api = makeApi(client.id, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(client.brand), 'brand.json'), 'utf8');
  const notes = [];

  // 1. perfil do próprio cliente (API oficial, conta conectada)
  let own = '';
  if (ig.igUserId && ig.token) own = await recentPerformance({ ...ig, limit: 15 }).catch((e) => { notes.push(`perfil: ${e.message}`); return ''; });

  // 2. concorrentes: business_discovery só lê contas PROFISSIONAIS e só com token do Login do Facebook
  const comp = [];
  for (const u of (client.competitors || []).slice(0, 5)) {
    try { comp.push(await competitorTopPosts(ig, u)); } catch (e) { notes.push(`@${u}: ${e.message}`); }
  }
  log(`pesquisa ${client.id}: perfil ${own ? 'ok' : 'sem dados'}, ${comp.length} concorrente(s)`);

  // 3. análise + tendências do nicho na web
  const prompt =
    `Você é estrategista de conteúdo de Instagram (reels) desta marca:\n${brandJson}\n\n` +
    (own ? `POSTS RECENTES DA PRÓPRIA CONTA (com métricas):\n${own}\n\n` : 'A conta ainda não tem histórico com métricas.\n\n') +
    (comp.length ? `POSTS COM MAIS ENGAJAMENTO DE CONTAS DO NICHO:\n${comp.join('\n\n')}\n\n` : '') +
    `Pesquise na web (no máximo 3 buscas) o que está em alta AGORA no nicho da marca no Brasil (temas, dores, notícias recentes). ` +
    `Depois escreva uma análise curta: 1) o que funciona e o que não funciona no perfil da marca; 2) padrões dos vídeos que mais engajam no nicho ` +
    `(gancho, duração, formato, tom); 3) 8 ideias de reel para as próximas semanas, cada uma com tema, gancho dos 3 primeiros segundos, ` +
    `formato (ex.: checklist, antes x depois, número chocante, conversa com IA, passo a passo) e por que deve funcionar.`;
  const messages = [{ role: 'user', content: prompt }];
  let msg;
  for (let i = 0; i < 4; i++) {
    msg = await api.create({
      model: MODEL, max_tokens: 6000, output_config: { effort: 'low' },
      tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 3 }], messages,
    });
    if (msg.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: msg.content });
  }
  check(msg, 'pesquisa do nicho');
  const analysis = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');

  // 4. organiza em JSON (fila de ideias)
  const out = await api.parse({
    model: MODEL, max_tokens: 4000, output_config: { effort: 'low', format: zodOutputFormat(Ideas) },
    messages: [{ role: 'user', content: `Organize esta análise. summary: 5 a 8 linhas com os aprendizados principais (pt-BR). ideas: as ideias de reel.\n\n${analysis}` }],
  });
  check(out, 'pesquisa (organizar)');
  if (!out.parsed_output) throw new Error('pesquisa: saída não validou no schema');
  return {
    updatedAt: Date.now(), summary: out.parsed_output.summary, ideas: out.parsed_output.ideas.map((x) => ({ ...x, used: false })),
    notes, costUsd: Number(api.ctx.spent.toFixed(4)),
  };
}
