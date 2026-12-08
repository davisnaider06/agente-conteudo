// Bot do Telegram: cliente e admin conversam com o agente, aprovam e o post vai pro Instagram.
// Rodar: node bot.mjs   (precisa do .env preenchido, ver .env.example)
import 'dotenv/config';
import { Bot, InlineKeyboard, InputFile, InputMediaBuilder, webhookCallback } from 'grammy';
import crypto from 'node:crypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { generateCarousel } from './pipeline.mjs';
import { publishCarousel, recentPerformance } from './instagram.mjs';
import { assertCanSpend, assertPostsToday, countPost, summary, BudgetError } from './budget.mjs';
import { loadTenants, createTenant, tenantByInvite, updateTenant } from './store.mjs';
import { handleOnboarding, refreshTokens } from './onboarding.mjs';
import { OUT, hasBrand as hasBrandFile, brandWriteDir } from './paths.mjs';
import { initKV, kvGet, kvSet, kvKeys, storageEnabled, uploadPublic, readFile, deleteFiles } from './kv.mjs';

const MAX_ADJUSTS = Number(process.env.MAX_ADJUSTS_PER_POST ?? 3);

const { TELEGRAM_BOT_TOKEN, PUBLIC_URL, PORT = 3000 } = process.env;
const ADMINS = (process.env.ADMIN_CHAT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
await initKV();
const staticClients = JSON.parse(fs.readFileSync('clients.json', 'utf8'));
// clientes fixos (clients.json) + cadastrados pelo site (data/tenants.json)
let clients = [];
const reloadClients = () => { clients = [...staticClients, ...loadTenants()]; };
reloadClients();


// ---------- estado persistido ----------
// marcas cadastradas pelo site: recria os arquivos a partir do kv (o disco do servidor grátis é apagado ao dormir)
for (const k of kvKeys('brand:')) {
  const dir = brandWriteDir(k.slice(6));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'brand.json'), JSON.stringify(kvGet(k), null, 2));
}
const state = kvGet('state', { drafts: {}, adminCtx: {}, lastAuto: {} });
const save = () => kvSet('state', state);
const busy = new Set();

const isAdmin = (chatId) => ADMINS.includes(String(chatId));
const clientById = (id) => clients.find((c) => c.id === id);
// only = id do cliente quando a conversa é no bot próprio dele; null = bot principal
function clientFor(chatId, only = null) {
  if (only) {
    const c = clientById(only);
    return isAdmin(chatId) || (c.telegram_chat_ids || []).map(String).includes(String(chatId)) ? c : undefined;
  }
  if (isAdmin(chatId)) return clientById(state.adminCtx[chatId] || clients[0]?.id);
  return clients.find((c) => !ownBot.has(c.id) && (c.telegram_chat_ids || []).map(String).includes(String(chatId)));
}
const igOf = (c) => ({ igUserId: c.ig_user_id, token: c.ig_token || process.env[c.ig_token_env] });
const hasBrand = (c) => hasBrandFile(c.brand);
const notifyAdmins = (_bot, text, exceptChat) =>
  Promise.all(ADMINS.filter((a) => a !== String(exceptChat)).map((a) => mainBot.api.sendMessage(a, text).catch(() => {})));

// Bot principal (da agência/admin) + 1 bot próprio por cliente que tiver "telegram_token_env" no clients.json
const mainBot = new Bot(TELEGRAM_BOT_TOKEN);
const bots = [{ bot: mainBot, only: null }];
for (const c of staticClients) {
  const tk = c.telegram_token_env && process.env[c.telegram_token_env];
  if (tk) bots.push({ bot: new Bot(tk), only: c.id });
  else if (c.telegram_token_env) console.warn(`Aviso: ${c.telegram_token_env} vazio no .env, ${c.id} vai usar o bot principal`);
}
const ownBot = new Set(bots.filter((b) => b.only).map((b) => b.only));

// ---------- geração ----------
async function produce(bot, chatId, client, opts) {
  if (busy.has(client.id)) return bot.api.sendMessage(chatId, '⏳ Já estou produzindo um post para essa marca, te aviso quando terminar.');
  if (!hasBrand(client)) return bot.api.sendMessage(chatId, '📝 Falta preencher os dados da marca no link de cadastro antes do primeiro post.');
  // limites antes de gastar qualquer centavo
  try {
    assertCanSpend();
    if (opts.previous) {
      if ((opts.previous.adjusts ?? 0) >= MAX_ADJUSTS) throw new BudgetError(`Esse post já teve ${MAX_ADJUSTS} ajustes. Aprove ou peça outro tema.`);
    } else if (!isAdmin(chatId)) {
      assertPostsToday(client.id);
    }
  } catch (e) {
    if (!(e instanceof BudgetError)) throw e;
    await bot.api.sendMessage(chatId, `🛑 ${e.message}`);
    return notifyAdmins(bot, `🛑 Limite atingido (${client.name}): ${e.message}`, chatId);
  }
  busy.add(client.id);
  const status = await bot.api.sendMessage(chatId, `🚀 Começando o post para ${client.name}...`);
  const progress = (t) => bot.api.editMessageText(chatId, status.message_id, t).catch(() => {});
  try {
    let performance = '';
    const ig = igOf(client);
    if (ig.igUserId && ig.token && !opts.previous) {
      progress('📊 Lendo o desempenho recente do Instagram...');
      performance = await recentPerformance(ig).catch(() => '');
    }
    const post = await generateCarousel({
      brand: client.brand, clientId: client.id, performance, onProgress: progress, ...opts,
      onBudgetAlert: () => notifyAdmins(bot, `⚠️ 80% do orçamento do mês já foi usado.\n${summary()}`),
    });
    if (storageEnabled) {
      progress('☁️ Guardando as imagens...');
      post.urls = await Promise.all(post.files.map((f) => uploadPublic(f, `${client.id}/${post.id}/${path.basename(f)}`)));
    }
    if (!opts.previous) countPost(client.id);
    state.drafts[client.id] = { ...post, chatId, adjusts: opts.previous ? (opts.previous.adjusts ?? 0) + 1 : 0 };
    save();
    await sendDraft(bot, chatId, client, post);
    const cost = `custo US$ ${post.costUsd.toFixed(2)}`;
    if (isAdmin(chatId)) await bot.api.sendMessage(chatId, `💰 ${cost}`);
    else await notifyAdmins(bot, `📝 Rascunho gerado para ${client.name} (nota ${post.review.score}/10, ${cost}), aguardando aprovação do cliente.`, chatId);
  } catch (e) {
    console.error(e);
    await bot.api.sendMessage(chatId, e instanceof BudgetError ? `🛑 ${e.message}` : `❌ Deu erro na produção: ${e.message}`);
    await notifyAdmins(bot, `❌ Erro no agente (${client.name}): ${e.message}`, chatId);
  } finally {
    busy.delete(client.id);
    bot.api.deleteMessage(chatId, status.message_id).catch(() => {});
  }
}

async function sendDraft(bot, chatId, client, post) {
  const media = post.files.map((f) => InputMediaBuilder.photo(new InputFile(f)));
  await bot.api.sendMediaGroup(chatId, media);
  const kb = new InlineKeyboard()
    .text('✅ Aprovar e postar', `ok:${client.id}`).row()
    .text('✏️ Pedir ajuste', `adj:${client.id}`).text('🔁 Outro tema', `new:${client.id}`);
  const warn = post.review.approved ? '' : '\n⚠️ A revisão interna ainda viu pontos a melhorar.';
  await bot.api.sendMessage(chatId,
    `*Legenda:*\n${post.captionFull}\n\n_Revisão interna: ${post.review.score}/10_${warn}`,
    { parse_mode: 'Markdown', reply_markup: kb }).catch(() =>
    bot.api.sendMessage(chatId, `Legenda:\n${post.captionFull}\n\nRevisão interna: ${post.review.score}/10${warn}`, { reply_markup: kb }));
}

function setupBot(bot, only) {
  // ---------- comandos ----------
  bot.command('start', async (ctx) => {
    const code = ctx.match.trim();
    if (code && !only) {
      const t = tenantByInvite(code);
      if (t) {
        const ids = [...new Set([...t.telegram_chat_ids, String(ctx.chat.id)])];
        updateTenant(t.id, { telegram_chat_ids: ids }); reloadClients();
        await ctx.reply(`✅ Pronto, ${t.name}! Seu Telegram está conectado ao agente de conteúdo.

Volte ao link de cadastro para terminar os outros passos, ou já me mande um tema de post.`);
        return notifyAdmins(bot, `🔗 ${t.name} conectou o Telegram.`, ctx.chat.id);
      }
    }
    return ctx.reply(
    `Olá! Sou o agente de conteúdo.\nSeu chat id: ${ctx.chat.id}\n\n` +
    `/post [tema]: crio um carrossel (sem tema eu escolho)\n/desempenho: como estão os últimos posts\n` +
    `Ou só me mande um tema em texto.` +
    (isAdmin(ctx.chat.id) ? `\n\nAdmin:\n/clientes: lista marcas\n/cliente <id>: trabalhar em outra marca\n/gastos: quanto já foi gasto da API no mês
/convidar <nome da empresa>: gera o link de cadastro de um cliente novo` : ''));
  });

  bot.command('convidar', (ctx) => {
    if (!isAdmin(ctx.chat.id) || only) return;
    const name = ctx.match.trim();
    if (!name) return ctx.reply('Use: /convidar Nome da Empresa');
    if (!PUBLIC_URL) return ctx.reply('Falta PUBLIC_URL no .env (o link precisa ser público).');
    const t = createTenant(name, clients.map((c) => c.id));
    reloadClients();
    ctx.reply(`Cliente "${t.name}" criado (id: ${t.id}).

Mande este link para ele:
${PUBLIC_URL}/convite/${t.invite}`);
  });

  bot.command('gastos', (ctx) => {
    if (!isAdmin(ctx.chat.id)) return;
    ctx.reply(`💰 ${summary()}`);
  });

  bot.command('clientes', (ctx) => {
    if (!isAdmin(ctx.chat.id) || only) return;
    const cur = clientFor(ctx.chat.id, only)?.id;
    ctx.reply(clients.map((c) => `${c.id === cur ? '👉' : '•'} ${c.id}: ${c.name}${state.drafts[c.id] ? ' (rascunho pendente)' : ''}`).join('\n'));
  });

  bot.command('cliente', (ctx) => {
    if (!isAdmin(ctx.chat.id) || only) return;
    const c = clientById(ctx.match.trim());
    if (!c) return ctx.reply('Cliente não encontrado. Use /clientes.');
    state.adminCtx[ctx.chat.id] = c.id; save();
    ctx.reply(`Agora trabalhando em: ${c.name}`);
  });

  bot.command('post', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return ctx.reply('Seu chat ainda não está liberado. Envie /start e passe o chat id para o administrador.');
    produce(bot, ctx.chat.id, c, { theme: ctx.match.trim() });
  });

  bot.command('desempenho', async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return;
    const ig = igOf(c);
    if (!ig.igUserId || !ig.token) return ctx.reply('Instagram dessa marca ainda não conectado.');
    try { ctx.reply(`Últimos posts de ${c.name}:\n${await recentPerformance(ig)}`); }
    catch (e) { ctx.reply(`Não consegui ler o Instagram: ${e.message}`); }
  });

  // ---------- botões ----------
  bot.callbackQuery(/^(ok|adj|new):(.+)$/, async (ctx) => {
    const [, action, clientId] = ctx.match;
    const c = clientById(clientId);
    const chatId = ctx.chat.id;
    if (!c || (clientFor(chatId, only)?.id !== c.id && !isAdmin(chatId))) return ctx.answerCallbackQuery('Sem permissão.');
    const draft = state.drafts[c.id];
    await ctx.answerCallbackQuery();

    if (action === 'new') return produce(bot, chatId, c, {});
    if (!draft) return ctx.reply('Esse rascunho não existe mais.');

    if (action === 'adj') {
      state.drafts[c.id].awaitingFeedback = chatId; save();
      return ctx.reply('Me diga o que mudar (ex.: "troca o gancho por algo mais direto", "tira o slide 4").');
    }

    // aprovar e postar
    const ig = igOf(c);
    if (!ig.igUserId || !ig.token) return ctx.reply('✅ Aprovado! Mas o Instagram dessa marca ainda não está conectado, então não postei. Os arquivos estão salvos.');
    if (!draft.urls && !PUBLIC_URL) return ctx.reply('✅ Aprovado, mas falta PUBLIC_URL (ou DATABASE_URL) para o Instagram baixar as imagens.');
    try {
      await ctx.reply('📤 Postando no Instagram...');
      const imageUrls = draft.urls ?? draft.files.map((f) => `${PUBLIC_URL}/out/${path.relative(OUT, f).split(path.sep).join('/')}`);
      const link = await publishCarousel({ ...ig, imageUrls, caption: draft.captionFull });
      delete state.drafts[c.id]; save();
    deleteFiles(`${c.id}/${draft.id}/`).catch(() => {});
      await ctx.reply(`✅ Publicado: ${link}`);
      await notifyAdmins(bot, `✅ ${c.name} aprovou e foi publicado: ${link}`, chatId);
    } catch (e) {
      await ctx.reply(`❌ Falha ao postar: ${e.message}`);
      await notifyAdmins(bot, `❌ Falha ao postar (${c.name}): ${e.message}`, chatId);
    }
  });

  // ---------- texto livre: ajuste ou novo tema ----------
  bot.on('message:text', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return ctx.reply('Seu chat ainda não está liberado. Envie /start e passe o chat id para o administrador.');
    const draft = state.drafts[c.id];
    if (draft?.awaitingFeedback === ctx.chat.id) {
      delete draft.awaitingFeedback; save();
      return produce(bot, ctx.chat.id, c, { previous: draft, feedback: ctx.message.text });
    }
    produce(bot, ctx.chat.id, c, { theme: ctx.message.text });
  });

}
for (const { bot, only } of bots) setupBot(bot, only);

// ---------- rotina diária: 1 sugestão por dia para clientes com auto_daily ----------
setInterval(() => {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  for (const c of clients) {
    if (!c.auto_daily || state.lastAuto[c.id] === today || now.getHours() !== (c.auto_hour ?? 9)) continue;
    if (state.drafts[c.id]) continue; // já tem rascunho esperando
    state.lastAuto[c.id] = today; save();
    const chat = (c.telegram_chat_ids || [])[0] || ADMINS[0];
    const b = bots.find((x) => x.only === c.id)?.bot ?? mainBot;
    if (chat) produce(b, chat, c, {});
  }
}, 5 * 60 * 1000);

// renova tokens do Instagram (duram 60 dias) uma vez por dia
setInterval(() => refreshTokens(loadTenants()).then(reloadClients), 24 * 3600 * 1000);
refreshTokens(loadTenants()).then(reloadClients).catch(() => {});

// ---------- servidor de arquivos públicos (o Instagram baixa as imagens daqui) ----------
await mainBot.init();
const onConnected = (t, what) => {
  reloadClients();
  notifyAdmins(null, `🔗 ${t.name} conectou: ${what}${what === 'instagram' ? ` (@${t.ig_username})` : ''}`);
};
// Webhook: no servidor (URL https) o Telegram chama /tg/<n> e acorda o serviço grátis que estiver dormindo.
// No PC (sem https) usa polling.
const USE_WEBHOOK = /^https:/.test(PUBLIC_URL || '') && process.env.TELEGRAM_MODE !== 'polling';
const WH_SECRET = crypto.createHash('sha256').update(String(TELEGRAM_BOT_TOKEN)).digest('hex').slice(0, 32);
const webhooks = new Map(!USE_WEBHOOK ? [] : bots.map(({ bot }, i) => [`/tg/${i}`, webhookCallback(bot, 'http', {
  secretToken: WH_SECRET, onTimeout: 'return', timeoutMilliseconds: 9000,
})]));

http.createServer(async (req, res) => {
  const wh = req.method === 'POST' && webhooks.get((req.url || '').split('?')[0]);
  if (wh) return wh(req, res);
  // imagens guardadas no banco (o Instagram baixa daqui)
  if (req.method === 'GET' && (req.url || '').startsWith('/f/')) {
    const f = await readFile(decodeURIComponent(req.url.slice(3).split('?')[0])).catch(() => null);
    if (!f) { res.statusCode = 404; return res.end(); }
    res.writeHead(200, { 'Content-Type': f.type, 'Cache-Control': 'public, max-age=86400' });
    return res.end(f.data);
  }
  try {
    if (await handleOnboarding(req, res, { botUsername: mainBot.botInfo?.username, onConnected })) return;
  } catch (e) { console.error(e); res.statusCode = 500; return res.end('erro'); }
  const url = decodeURIComponent((req.url || '').split('?')[0]);
  if (url === '/privacidade' || url === '/exclusao-de-dados') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(privacy()); }
  if (url === '/health') return res.end('ok');
  const file = path.resolve(OUT, '.' + url.replace(/^\/out/, ''));
  if (!url.startsWith('/out/') || !file.startsWith(OUT + path.sep) || !/\.(png|jpe?g|mp4)$/i.test(file) || !fs.existsSync(file)) {
    res.statusCode = 404; return res.end();
  }
  res.setHeader('Content-Type', file.endsWith('.mp4') ? 'video/mp4' : file.endsWith('.png') ? 'image/png' : 'image/jpeg');
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Arquivos em :${PORT}/out`));

for (const [i, { bot, only }] of bots.entries()) {
  bot.catch((err) => console.error(`Bot ${only ?? 'principal'}:`, err.error));
  const label = only ?? 'principal/admin';
  if (USE_WEBHOOK) {
    await bot.init();
    await bot.api.setWebhook(`${PUBLIC_URL}/tg/${i}`, { secret_token: WH_SECRET, drop_pending_updates: false });
    console.log(`Bot @${bot.botInfo.username} via webhook (${label})`);
  } else {
    bot.start({ onStart: (me) => console.log(`Bot @${me.username} rodando por polling (${label})`) });
  }
}

function privacy() { return "<!doctype html><html lang=pt-BR><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\"><title>Política de Privacidade · OPUS.NEX</title><body style=\"font-family:sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6\"><h1>Política de Privacidade – Agente de Conteúdo OPUS.NEX</h1><p>Este aplicativo cria e publica conteúdo no Instagram de clientes da OPUS.NEX, apenas com autorização expressa do titular da conta.</p><h2>Dados coletados</h2><p>Identificador e nome de usuário da conta profissional do Instagram, token de acesso concedido no login, métricas públicas de desempenho dos posts e o identificador do chat do Telegram usado para aprovar conteúdos.</p><h2>Uso</h2><p>Os dados são usados somente para gerar, enviar para aprovação e publicar conteúdo na conta autorizada e para medir resultados. Não vendemos nem compartilhamos dados com terceiros, exceto os provedores necessários ao serviço (Meta, Telegram, Anthropic, hospedagem).</p><h2>Exclusão de dados</h2><p>Para remover seus dados, revogue o acesso em Instagram → Configurações → Apps e sites, ou peça a exclusão pelo Telegram do agente ou pelo e-mail de contato da OPUS.NEX. Os dados são apagados em até 30 dias.</p><h2>Contato</h2><p>OPUS.NEX – responsável pelo tratamento dos dados.</p></body></html>"; }
