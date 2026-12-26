// Bot do Telegram: cliente e admin conversam com o agente, aprovam e o post vai pro Instagram.
// Rodar: node bot.mjs   (precisa do .env preenchido, ver .env.example)
import 'dotenv/config';
import { Bot, InlineKeyboard, InputFile, InputMediaBuilder, webhookCallback } from 'grammy';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { generateCarousel } from './pipeline.mjs';
import { publishCarousel, publishReel, accountStats, recentPerformance, performanceReport } from './instagram.mjs';
import { researchNiche } from './research.mjs';
import { PLANS, STYLES, nextSlot, fmtSlot, parseTime, styleForSlot, todayAt } from './schedule.mjs';
import { critiqueReel } from './qa.mjs';
import { inspect, telegramMeta } from './enquadro.mjs';
import { themeFromVirals, analyzeViral, viralList, clearVirals, viralText, ingestTrends } from './viral.mjs';
import { bankOf, saveBank, generateThemeBatch, takeApproved, approvedLeft, pendingCount, LOW as THEMES_LOW, THEMES_V, fillChallenge } from './themes.mjs';
import { generateReelScript, generateStoryScript, generateMascotScript, scriptText, brandForVideo, newJobToken, dispatchRender } from './reel.mjs';
import { assertCanSpend, assertPostsToday, countPost, summary, BudgetError, record } from './budget.mjs';
import { loadTenants, createTenant, tenantByInvite, updateTenant } from './store.mjs';
import { handleOnboarding, refreshTokens } from './onboarding.mjs';
import { OUT, hasBrand as hasBrandFile, brandWriteDir, brandDir, syncBrandAssets } from './paths.mjs';
import { initKV, kvGet, kvSet, kvKeys, storageEnabled, uploadPublic, uploadBuffer, readFile, deleteFiles } from './kv.mjs';

const MAX_ADJUSTS = Number(process.env.MAX_ADJUSTS_PER_POST ?? 3);

const { TELEGRAM_BOT_TOKEN, PUBLIC_URL, PORT = 3000 } = process.env;
const ADMINS = (process.env.ADMIN_CHAT_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
await initKV();
const staticClients = JSON.parse(fs.readFileSync('clients.json', 'utf8'));
// clientes fixos (clients.json) + cadastrados pelo site (data/tenants.json)
let clients = [];
const reloadClients = () => { clients = [...staticClients, ...loadTenants()]; };
// Chat que ainda não foi ligado a nenhuma marca (cliente abriu o bot direto, sem o botão do link de cadastro).
// Antes recebia "passe o chat id para o administrador" e o admin não ficava sabendo de nada.
const NOT_LINKED = '🔗 Este chat ainda não está ligado à sua conta. Abra o link de cadastro que você recebeu e toque em "Abrir no Telegram" (passo 2). Se preferir, já avisei o responsável e ele liga para você.';
function notLinked(ctx) {
  const u = ctx.from || {};
  const who = [u.first_name, u.last_name].filter(Boolean).join(' ') + (u.username ? ` (@${u.username})` : '');
  const txt = ctx.message?.text ? `: ${ctx.message.text.slice(0, 300)}` : '';
  notifyAdmins(mainBot, `❓ Chat não ligado ${ctx.chat.id} ${who} escreveu no bot${txt}\nPara ligar: /ligar <id-do-cliente> ${ctx.chat.id}`, ctx.chat.id).catch(() => {});
  return ctx.reply(NOT_LINKED);
}
reloadClients();


// ---------- estado persistido ----------
// marcas cadastradas pelo site: recria os arquivos a partir do kv (o disco do servidor grátis é apagado ao dormir)
for (const k of kvKeys('brand:')) {
  const dir = brandWriteDir(k.slice(6));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'brand.json'), JSON.stringify(kvGet(k), null, 2));
  syncBrandAssets(k.slice(6)); // logo da marca do repositório (o disco do servidor não guarda)
}
const state = kvGet('state', { drafts: {}, adminCtx: {}, lastAuto: {} });
state.reels ??= {};
state.voiceJobs ??= {};
state.customJobs ??= {}; // vídeo sob medida em andamento (token -> chat, nome, voz)
state.viralJobs ??= {}; // análise de viral em andamento (token -> chat, arquivo ou link)
state.doneSlots ??= {}; // último horário da agenda já resolvido (postado, pulado ou descartado) por cliente // comparação de vozes em andamento (token -> chat) // reel em andamento por cliente: roteiro -> render -> postagem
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
// cliente fixo sem Instagram próprio (ex.: "opus" do clients.json) usa a conta conectada pelo link de cadastro
// que tem o mesmo @ da marca (brand.json handle)
function igOf(c) {
  const own = { igUserId: c.ig_user_id, token: c.ig_token || process.env[c.ig_token_env] };
  if (own.igUserId && own.token) return own;
  let handle = '';
  try { handle = (JSON.parse(fs.readFileSync(path.join(brandDir(c.brand), 'brand.json'), 'utf8')).handle || '').replace(/^@/, '').toLowerCase(); } catch {}
  const twin = handle && clients.find((x) => x.id !== c.id && x.ig_user_id && x.ig_token && (x.ig_username || '').toLowerCase() === handle);
  return twin ? { igUserId: twin.ig_user_id, token: twin.ig_token } : own;
}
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
    if (status) bot.api.deleteMessage(chatId, status.message_id).catch(() => {});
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

// ---------- reels ----------
const REEL_WORDS = /\b(reels?|v[íi]deos?)\b/i;
const CLIENT_OOPS = '⚠️ Tive um problema técnico com este vídeo. Nossa equipe já foi avisada e resolve em seguida.';
// cliente não manda comando nem tema: os vídeos chegam sozinhos pela agenda (decisão do Davi, 10/12)
const CLIENT_INFO = '🤖 Eu cuido dos seus posts sozinho: os vídeos chegam aqui prontos e você só aprova ou descarta pelos botões. Se quiser mudar algo num vídeo, toque em "Ajustar roteiro" na mensagem dele.';
// render que nunca voltou (Actions caiu): libera depois de 20 min
const stale = (r) => r.status === 'rendering' && Date.now() - (r.job?.startedAt ?? 0) > (['historia', 'mascote'].includes(r.kind) || r.job?.auto ? 45 : 20) * 60e3; // clipes de IA demoram mais
const botFor = (only) => bots.find((b) => b.only === only)?.bot ?? mainBot;

async function produceReel(bot, chatId, client, opts, only) {
  const key = `reel:${client.id}`;
  if (busy.has(key)) return bot.api.sendMessage(chatId, '⏳ Já estou escrevendo um roteiro para essa marca.');
  if (!hasBrand(client)) return bot.api.sendMessage(chatId, '📝 Falta preencher os dados da marca no link de cadastro antes do primeiro reel.');
  const cur = state.reels[client.id];
  if (!opts.previous && cur && ['rendering', 'publishing'].includes(cur.status) && !stale(cur))
    return bot.api.sendMessage(chatId, '⏳ Ainda estou terminando o reel anterior dessa marca. Espere ele chegar e aprove ou descarte.');
  // reel manual não pode apagar o reel da agenda já pronto/agendado (cada marca guarda 1 reel por vez)
  if (!opts.previous && !opts.slot && cur?.slot && ['ready', 'scheduled'].includes(cur.status))
    return bot.api.sendMessage(chatId, `📅 Essa marca tem o reel da agenda de ${fmtSlot(cur.slot)} esperando a postagem. Faça o reel manual em outro cliente (/cliente) ou depois que ele for postado.`);
  try {
    assertCanSpend();
    if (opts.previous) {
      if ((opts.previous.adjusts ?? 0) >= MAX_ADJUSTS) throw new BudgetError(`Esse roteiro já teve ${MAX_ADJUSTS} ajustes. Aprove ou peça outro tema.`);
    } else if (!isAdmin(chatId) && !opts.slot) assertPostsToday(client.id);
  } catch (e) {
    if (!(e instanceof BudgetError)) throw e;
    return bot.api.sendMessage(chatId, `🛑 ${e.message}`);
  }
  busy.add(key);
  let status;
  try {
    status = await bot.api.sendMessage(chatId, opts.previous ? '✍️ Ajustando o roteiro...' : `✍️ Escrevendo o roteiro do reel para ${client.name}...`);
    // estilo: o da agenda (plano que alterna estilos) > o do reel que está sendo ajustado > o padrão do cliente (/estilo)
    const st = opts.style ?? opts.previous?.style ?? kvGet(`style:${client.id}`);
    const kind = opts.previous?.kind ?? (st === 'historia' ? 'historia' : st === 'mascote' ? 'mascote' : 'motion');
    const reel = await (kind === 'historia' ? generateStoryScript : kind === 'mascote' ? generateMascotScript : generateReelScript)({
      mascot: kvGet(`mascot:${client.id}`) || null,
      brand: client.brand, clientId: client.id, theme: opts.theme || '', previous: opts.previous, feedback: opts.feedback, short: opts.short ?? opts.previous?.short, fixed: opts.fixed || null,
      onBudgetAlert: () => notifyAdmins(bot, `⚠️ 80% do orçamento do mês já foi usado.\n${summary()}`),
    });
    if (reel.kind === 'mascote' && reel.mascot && !kvGet(`mascot:${client.id}`)) kvSet(`mascot:${client.id}`, reel.mascot); // mascote fixo da marca
    if (!opts.previous && !isAdmin(chatId) && !opts.slot) countPost(client.id);
    if (cur?.videoUrl) deleteFiles(`${client.id}/${cur.id}/`).catch(() => {});
    const slot = opts.slot ?? opts.previous?.slot ?? null, idea = opts.idea ?? opts.previous?.idea ?? null;
    const auto = !!(opts.auto ?? opts.previous?.auto);
    state.reels[client.id] = { ...reel, style: st || null, auto, chatId, only, status: 'script', slot, idea, adjusts: opts.previous ? (opts.previous.adjusts ?? 0) + 1 : 0 };
    save();
    if (slot) {
      // agenda: o cliente não aprova roteiro. O vídeo já é gerado e só a postagem pede aprovação (ou nem ela, no modo auto)
      await bot.api.sendMessage(chatId, `🎬 Preparando o reel do post de ${fmtSlot(slot)}: ${reel.title}\n${auto ? '🤖 Posto sozinho no horário.' : 'Te mando o vídeo pronto para você aprovar a postagem.'}`);
      startRender(bot, chatId, client, true).catch((e) => console.error('agenda render', e));
    } else if (opts.fixed) {
      // /roteiro: o texto já foi aprovado por quem escreveu, vai direto pro vídeo
      await bot.api.sendMessage(chatId, `🎬 Gerando o vídeo (${reel.kind}): ${reel.title}\nTe mando aqui quando ficar pronto.`);
      startRender(bot, chatId, client, true).catch((e) => console.error('roteiro render', e));
    } else await sendReelScript(bot, chatId, client, state.reels[client.id]);
    if (isAdmin(chatId)) await bot.api.sendMessage(chatId, `💰 roteiro: US$ ${reel.costUsd.toFixed(3)}`);
    else await notifyAdmins(bot, slot ? `📅 Reel da agenda de ${client.name} (${fmtSlot(slot)}) em produção: ${reel.title}` : `🎬 Roteiro de reel para ${client.name} aguardando aprovação do cliente.`, chatId);
  } catch (e) {
    console.error(e);
    // cliente não vê erro técnico (ex.: crédito da API): só o admin recebe o detalhe
    await bot.api.sendMessage(chatId, e instanceof BudgetError || isAdmin(chatId) ? `${e instanceof BudgetError ? '🛑' : '❌ Erro no roteiro:'} ${e.message}` : CLIENT_OOPS).catch(() => {});
    await notifyAdmins(bot, `❌ Erro no roteiro de reel (${client.name}): ${e.message}`, chatId).catch(() => {});
  } finally {
    busy.delete(key);
    bot.api.deleteMessage(chatId, status.message_id).catch(() => {});
  }
}

async function sendReelScript(bot, chatId, client, reel) {
  const kb = new InlineKeyboard()
    .text('✅ Aprovar roteiro e gerar vídeo', `rok:${client.id}`).row()
    .text('✏️ Ajustar roteiro', `radj:${client.id}`).text('🔁 Outro tema', `rnew:${client.id}`);
  const head = reel.slot ? `📅 Pauta da agenda para ${fmtSlot(reel.slot)}${reel.idea?.why ? `\nPor quê: ${reel.idea.why}` : ''}\n\n` : '';
  const text = head + scriptText(reel);
  const parts = text.match(/[\s\S]{1,3900}(\n|$)/g) || [text];
  for (let i = 0; i < parts.length; i++)
    await bot.api.sendMessage(chatId, parts[i], i === parts.length - 1 ? { reply_markup: kb } : {});
}

async function startRender(bot, chatId, client, quiet = false) {
  const reel = state.reels[client.id];
  if (!PUBLIC_URL) return bot.api.sendMessage(chatId, 'Falta PUBLIC_URL no servidor.');
  if (['historia', 'mascote'].includes(reel.kind) && !process.env.FAL_KEY) return bot.api.sendMessage(chatId, '⚠️ A história animada precisa da chave FAL_KEY (fal.ai) no servidor. Peça ao suporte para configurar.');
  reel.job = { token: newJobToken(), startedAt: Date.now(), auto: !!autoFor(client) };
  reel.renders = (reel.renders ?? 0) + 1;
  reel.status = 'rendering'; reel.chatId = chatId; save();
  const jobUrl = `${PUBLIC_URL}/reel/job/${encodeURIComponent(client.id)}?t=${reel.job.token}`;
  try {
    await dispatchRender(jobUrl);
    if (!quiet) await bot.api.sendMessage(chatId, '🎬 Roteiro aprovado! Gerando narração e vídeo. Leva uns 4 a 7 minutos, te mando aqui quando ficar pronto.');
  } catch (e) {
    reel.status = 'script'; save();
    await bot.api.sendMessage(chatId, isAdmin(chatId) ? `❌ Não consegui iniciar o vídeo: ${e.message}` : CLIENT_OOPS);
    await notifyAdmins(bot, `❌ Render do reel (${client.name}): ${e.message}`, chatId);
  }
}

async function sendReelVideo(client, reel, buf) {
  const bot = botFor(reel.only);
  // sem estas medidas o Telegram mostra quadrado/esticado todo vídeo acima de ~10 MB
  const { thumb, ...size } = await telegramMeta(buf).catch((e) => { console.error('telegramMeta', e.message); return { width: 1080, height: 1920 }; });
  const video = { supports_streaming: true, ...size, ...(thumb ? { thumbnail: new InputFile(thumb, 'capa.jpg') } : {}) };
  if (reel.auto && reel.slot) { // agenda automática: sem botões, posta sozinho no horário
    await bot.api.sendVideo(reel.chatId, new InputFile(buf, 'reel.mp4'), video);
    if (reel.slot - 5 * 60e3 > Date.now()) {
      reel.status = 'scheduled'; reel.scheduledBy = reel.chatId; save();
      return bot.api.sendMessage(reel.chatId, `✅ Vídeo pronto: ${reel.title}\n🤖 Posto sozinho ${fmtSlot(reel.slot)}.`, { reply_markup: new InlineKeyboard().text('📤 Postar agora', `rpub:${client.id}`).text('🗑️ Descartar', `rdel:${client.id}`) });
    }
    return publishReelFor(bot, reel.chatId, client);
  }
  const kb = new InlineKeyboard();
  if (reel.slot && reel.slot > Date.now()) kb.text(`✅ Postar ${fmtSlot(reel.slot)}`, `rsch:${client.id}`).row().text('📤 Postar agora', `rpub:${client.id}`).row();
  else kb.text('📤 Postar no Instagram', `rpub:${client.id}`).row();
  kb.text(reel.manual ? '✏️ Pedir ajuste' : '✏️ Ajustar roteiro', `radj:${client.id}`);
  kb.text('🗑️ Descartar', `rdel:${client.id}`);
  await bot.api.sendVideo(reel.chatId, new InputFile(buf, 'reel.mp4'), video);
  await bot.api.sendMessage(reel.chatId, `✅ Vídeo pronto: ${reel.title}\n\nPosso postar no Instagram com esta legenda?\n\n${reel.captionFull}`, { reply_markup: kb });
  if (!isAdmin(reel.chatId)) await notifyAdmins(bot, `🎬 Vídeo do reel de ${client.name} pronto, aguardando o cliente autorizar a postagem.`, reel.chatId);
}

async function publishReelFor(bot, chatId, client) {
  const reel = state.reels[client.id];
  const ig = igOf(client);
  if (!ig.igUserId || !ig.token) {
    if (reel.status === 'scheduled') { reel.status = 'ready'; save(); }
    return bot.api.sendMessage(chatId, '✅ Aprovado! Mas o Instagram dessa marca ainda não está conectado, então não postei.');
  }
  const wasScheduled = reel.status === 'scheduled';
  reel.status = 'publishing'; save();
  await bot.api.sendMessage(chatId, '📤 Postando o reel no Instagram (o Instagram processa o vídeo, leva 1 a 3 minutos)...');
  try {
    const link = await publishReel({ ...ig, videoUrl: reel.videoUrl, caption: reel.captionFull });
    if (reel.slot) state.doneSlots[client.id] = Math.max(state.doneSlots[client.id] ?? 0, reel.slot);
    delete state.reels[client.id]; save();
    deleteFiles(`${client.id}/${reel.id}/`).catch(() => {});
    await bot.api.sendMessage(chatId, `✅ Reel publicado: ${link}`);
    await notifyAdmins(bot, `✅ Reel de ${client.name} publicado: ${link}`, chatId);
  } catch (e) {
    console.error(e);
    reel.fails = (reel.fails ?? 0) + 1; reel.failedAt = Date.now();
    reel.status = wasScheduled && reel.fails < 3 ? 'scheduled' : 'ready'; // agendado: tenta de novo em ~1h (até 3 vezes)
    save();
    await bot.api.sendMessage(chatId, `❌ Falha ao postar o reel: ${e.message}\nO vídeo continua salvo, pode tentar de novo no botão.`);
    await notifyAdmins(bot, `❌ Falha ao postar reel (${client.name}): ${e.message}`, chatId);
  }
}

// ---------- voz da narração ----------
// Por cliente no kv (voice:<id>) ou padrão do servidor. A chave vai junto no job (fica só no Render, nunca no git).
// voz padrão de todos os clientes: a última voz clonada no Fish (kv voice:default); cliente com voz própria (/voz) usa a dele
function fishDefault() {
  const d = kvGet('voice:default');
  if (d?.voice) return d;
  const any = kvKeys('voice:').map((k) => kvGet(k)).find((x) => x?.provider === 'fish' && x.voice);
  return any || null;
}
function voiceFor(c) {
  const v = kvGet(`voice:${c.id}`) || (process.env.FISH_API_KEY && fishDefault()) || {};
  const provider = v.provider || process.env.TTS_PROVIDER || (process.env.FISH_API_KEY && process.env.FISH_VOICE_ID ? 'fish' : 'edge');
  if (provider === 'fish') return { provider, key: process.env.FISH_API_KEY, voice: v.voice || process.env.FISH_VOICE_ID || null, model: process.env.FISH_MODEL || 's3-pro' };
  if (provider === 'eleven') return { provider, key: process.env.ELEVEN_API_KEY, voice: v.voice || process.env.ELEVEN_VOICE_ID || null, model: process.env.ELEVEN_MODEL || 'eleven_multilingual_v2' };
  return { provider: 'edge', voice: v.voice || c.reel_voice || process.env.REEL_VOICE || 'pt-BR-AntonioNeural' };
}
const voiceLabel = (v) => `${v.provider}${v.voice ? ` (${v.voice})` : ''}`;

/** Clona uma voz no Fish Audio a partir de um áudio do Telegram (ogg, mp3, m4a...). */
async function cloneVoice(bot, fileId, name) {
  if (!process.env.FISH_API_KEY) throw new Error('falta FISH_API_KEY no Render');
  const f = await bot.api.getFile(fileId);
  const res = await fetch(`https://api.telegram.org/file/bot${bot.token}/${f.file_path}`);
  if (!res.ok) throw new Error(`não consegui baixar o áudio (${res.status})`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-'));
  const src = path.join(dir, 'in'), mp3 = path.join(dir, 'voz.mp3');
  fs.writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', src, '-ac', '1', '-ar', '44100', '-b:a', '128k', mp3]);
  const form = new FormData();
  form.append('type', 'tts'); form.append('title', name); form.append('train_mode', 'fast'); form.append('visibility', 'private');
  form.append('voices', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), 'voz.mp3');
  const r = await fetch('https://api.fish.audio/model', { method: 'POST', headers: { authorization: `Bearer ${process.env.FISH_API_KEY}` }, body: form });
  fs.rmSync(dir, { recursive: true, force: true });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j._id) throw new Error(`Fish Audio recusou (${r.status}): ${j.message || JSON.stringify(j).slice(0, 150)}`);
  return j._id;
}

async function startVoiceSamples(bot, chatId, c, text, only) {
  if (!PUBLIC_URL) return bot.api.sendMessage(chatId, 'Falta PUBLIC_URL no servidor.');
  const providers = [{ provider: 'edge', label: 'edge-gratis', voice: process.env.REEL_VOICE || 'pt-BR-AntonioNeural' }];
  const mine = kvGet(`voice:${c.id}`);
  if (process.env.FISH_API_KEY) {
    const fv = (mine?.provider === 'fish' && mine.voice) || process.env.FISH_VOICE_ID;
    providers.push({ provider: 'fish', label: fv ? 'fish-voz-clonada' : 'fish-padrao', key: process.env.FISH_API_KEY, voice: fv || null, model: process.env.FISH_MODEL || 's3-pro' });
  }
  if (process.env.ELEVEN_API_KEY) {
    const ev = (mine?.provider === 'eleven' && mine.voice) || process.env.ELEVEN_VOICE_ID;
    providers.push({ provider: 'eleven', label: 'elevenlabs', key: process.env.ELEVEN_API_KEY, voice: ev || null, model: process.env.ELEVEN_MODEL || 'eleven_multilingual_v2' });
  }
  const token = newJobToken();
  state.voiceJobs[token] = { chatId, only, clientId: c.id, text, providers, startedAt: Date.now() }; save();
  await dispatchRender(`${PUBLIC_URL}/reel/voices/${token}?t=${token}`);
  await bot.api.sendMessage(chatId, `🎙️ Gerando a mesma frase em ${providers.length} voz(es): ${providers.map((p) => p.label).join(', ')}. Chega em 1 a 2 minutos.`);
}

async function handleVoiceJob(req, res) {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/reel\/voices\/([^/]+)$/);
  if (!m) return false;
  const job = state.voiceJobs[m[1]];
  if (!job || u.searchParams.get('t') !== m[1]) { res.statusCode = 404; res.end('job not found'); return true; }
  if (req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ mode: 'voices', text: job.text, providers: job.providers }));
    return true;
  }
  const chunks = []; let size = 0;
  for await (const ch of req) { size += ch.length; if (size > 20e6) { res.statusCode = 413; res.end(); return true; } chunks.push(ch); }
  res.end('ok');
  const bot = botFor(job.only);
  if (u.searchParams.get('done') || u.searchParams.get('fail')) {
    delete state.voiceJobs[m[1]]; save();
    const msg = u.searchParams.get('fail') ? `❌ Comparação de vozes falhou: ${Buffer.concat(chunks).toString().slice(0, 300)}` : '✅ Pronto. Para usar uma: /voz edge, /voz fish ou /voz eleven';
    await bot.api.sendMessage(job.chatId, msg).catch(() => {});
    return true;
  }
  if (u.searchParams.get('warn')) {
    await bot.api.sendMessage(job.chatId, `⚠️ ${Buffer.concat(chunks).toString().slice(0, 600)}`).catch(() => {});
    return true;
  }
  const name = u.searchParams.get('sample') || 'voz';
  await bot.api.sendAudio(job.chatId, new InputFile(Buffer.concat(chunks), `${name}.mp3`), { title: name, performer: 'amostra' }).catch((e) => console.error('sendAudio', e.message));
  return true;
}

// ---------- vídeo sob medida (composição escrita para um roteiro: video/custom/<nome>/ + video/src/custom/) ----------
// /sobmedida <nome> [eleven|fish|edge]: gera a voz, sincroniza e renderiza no GitHub Actions; o MP4 volta aqui (não posta).
async function startCustom(bot, chatId, c, only, name, provider) {
  if (!PUBLIC_URL) return bot.api.sendMessage(chatId, 'Falta PUBLIC_URL no servidor.');
  const base = voiceFor(c);
  let tts = base;
  if (provider === 'eleven') {
    if (!process.env.ELEVEN_API_KEY) return bot.api.sendMessage(chatId, '⚠️ Falta ELEVEN_API_KEY no Render (e, de preferência, ELEVEN_VOICE_ID com a voz escolhida).');
    const mine = kvGet(`voice:${c.id}`);
    tts = { provider: 'eleven', key: process.env.ELEVEN_API_KEY, voice: (mine?.provider === 'eleven' && mine.voice) || process.env.ELEVEN_VOICE_ID || null, model: process.env.ELEVEN_MODEL || 'eleven_multilingual_v2' };
  } else if (provider === 'fish' && process.env.FISH_API_KEY) tts = base.provider === 'fish' ? base : { provider: 'fish', key: process.env.FISH_API_KEY, voice: (kvGet('voice:default') || {}).voice || process.env.FISH_VOICE_ID || null, model: process.env.FISH_MODEL || 's3-pro' };
  else if (provider === 'edge') tts = { provider: 'edge', voice: 'pt-BR-AntonioNeural' };
  const token = newJobToken();
  state.customJobs[token] = { chatId, only, clientId: c.id, name, tts, startedAt: Date.now() }; save();
  await dispatchRender(`${PUBLIC_URL}/reel/custom/${token}?t=${token}`);
  await bot.api.sendMessage(chatId, `🎬 Vídeo sob medida "${name}" com voz ${voiceLabel(tts)}. Leva uns 8 a 12 minutos, te mando aqui.`);
}

async function handleCustomJob(req, res) {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/reel\/custom\/([^/]+)$/);
  if (!m) return false;
  const job = state.customJobs[m[1]];
  if (!job || u.searchParams.get('t') !== m[1]) { res.statusCode = 404; res.end('job not found'); return true; }
  if (req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ mode: 'custom', name: job.name, tts: job.tts }));
    return true;
  }
  const chunks = []; let size = 0;
  for await (const ch of req) { size += ch.length; if (size > 80e6) { res.statusCode = 413; res.end(); return true; } chunks.push(ch); }
  res.end('ok');
  delete state.customJobs[m[1]]; save();
  const bot = botFor(job.only);
  const body = Buffer.concat(chunks);
  if (u.searchParams.get('fail')) return bot.api.sendMessage(job.chatId, `❌ Vídeo sob medida falhou: ${body.toString().slice(0, 300)}`).catch(() => {});
  const warn = u.searchParams.get('warn');
  if (warn) await bot.api.sendMessage(job.chatId, `⚠️ ${warn}`).catch(() => {});
  await bot.api.sendVideo(job.chatId, new InputFile(body, `${job.name}.mp4`), { supports_streaming: true, width: 1080, height: 1920, caption: `🎬 ${job.name} · voz ${voiceLabel(job.tts)}` })
    .catch((e) => bot.api.sendMessage(job.chatId, `❌ Não consegui mandar o vídeo: ${e.message}`));
  return true;
}

// ---------- análise de reels virais (molde de roteiro) ----------
// O vídeo vai para o GitHub Actions (transcrição com Whisper + quadros); a análise roda aqui com o Claude.
async function startViral(bot, chatId, c, only, { fileId = null, link = null, quiet = false }) {
  if (!PUBLIC_URL) return bot.api.sendMessage(chatId, 'Falta PUBLIC_URL no servidor.');
  const token = newJobToken();
  state.viralJobs[token] = { chatId, only, clientId: c.id, fileId, link, quiet, startedAt: Date.now() }; save();
  await dispatchRender(`${PUBLIC_URL}/reel/viral/${token}?t=${token}`);
  if (!quiet) await bot.api.sendMessage(chatId, '🔎 Analisando o viral: transcrevendo a fala e olhando os cortes. Chega em 2 a 4 minutos.');
}

async function handleViralJob(req, res) {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/reel\/viral\/([^/]+)(\/video)?$/);
  if (!m) return false;
  const job = state.viralJobs[m[1]];
  if (!job || u.searchParams.get('t') !== m[1]) { res.statusCode = 404; res.end('job not found'); return true; }
  const bot = botFor(job.only);
  if (req.method === 'GET' && m[2]) { // o Actions baixa o vídeo por aqui (o token do bot não sai do servidor)
    const f = await bot.api.getFile(job.fileId);
    const r = await fetch(`https://api.telegram.org/file/bot${bot.token}/${f.file_path}`);
    if (!r.ok) { res.statusCode = 502; res.end('telegram'); return true; }
    res.writeHead(200, { 'content-type': 'video/mp4' });
    res.end(Buffer.from(await r.arrayBuffer()));
    return true;
  }
  if (req.method === 'GET') {
    const video = job.fileId ? `${PUBLIC_URL}/reel/viral/${m[1]}/video?t=${m[1]}` : job.link;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ mode: 'viral', video, link: !job.fileId }));
    return true;
  }
  const chunks = []; let size = 0;
  for await (const ch of req) { size += ch.length; if (size > 15e6) { res.statusCode = 413; res.end(); return true; } chunks.push(ch); }
  res.end('ok');
  delete state.viralJobs[m[1]]; save();
  const body = Buffer.concat(chunks).toString();
  if (u.searchParams.get('fail')) {
    const why = job.quiet ? `ℹ️ Não consegui baixar o vídeo ${job.link} (o Instagram às vezes bloqueia). Mantive o molde feito pelo texto.` : `❌ Não consegui analisar o vídeo: ${body.slice(0, 300)}`;
    return bot.api.sendMessage(job.chatId, why).catch(() => {}), true;
  }
  try {
    const data = JSON.parse(body);
    const { v, costUsd } = await analyzeViral({ clientId: job.clientId, source: job.link, ...data });
    await bot.api.sendMessage(job.chatId, job.quiet ? `🎬 Vídeo analisado, molde atualizado: ${v.topic}\nGancho: "${v.hook}"` : `${viralText(v)}\n\n(custo ~US$ ${costUsd})`);
  } catch (e) {
    console.error('viral', e);
    await bot.api.sendMessage(job.chatId, `❌ A análise falhou: ${e.message.slice(0, 200)}`).catch(() => {});
  }
  return true;
}

// ---------- agenda por plano ----------
// kv plan:<id> = { freq: diario|3x|semanal, time: 'HH:MM', active }, research:<id> = pesquisa do nicho, competitors:<id> = [@...]
const LEAD_H = Number(process.env.AGENDA_LEAD_HOURS ?? 20); // quantas horas antes do horário o roteiro é enviado
const planOf = (c) => kvGet(`plan:${c.id}`);
const chatOf = (c) => (c.telegram_chat_ids || [])[0] || ADMINS[0];
const ownBotOf = (c) => (ownBot.has(c.id) ? c.id : null);
const preparing = new Set();
const lastPrep = new Map();

async function ensureResearch(c, force = false) {
  const r = kvGet(`research:${c.id}`);
  const fresh = r && Date.now() - r.updatedAt < 7 * 24 * 3600e3 && r.ideas.some((x) => !x.used);
  if (fresh && !force) return r;
  const res = await researchNiche({
    client: { ...c, competitors: kvGet(`competitors:${c.id}`, []) }, ig: igOf(c), log: console.log,
    onBudgetAlert: () => notifyAdmins(null, `⚠️ 80% do orçamento do mês já foi usado.\n${summary()}`),
  });
  kvSet(`research:${c.id}`, res);
  return res;
}

async function nextIdeaReel(c, { slot, replaceSlot, chatId, bot, only, style } = {}) {
  let idea = null;
  const st = style ?? styleForSlot(planOf(c), replaceSlot ?? slot);
  // 0º: banco de temas aprovados pelo admin (/temas). Com banco criado, só usa tema de fora se não houver aprovado.
  if (bankOf(c.id)) {
    idea = takeApproved(c.id);
    if (idea) {
      const ig = igOf(c);
      const stats = ig.igUserId && ig.token ? await accountStats(ig).catch(() => null) : null;
      idea = fillChallenge(c.id, idea, stats);
      console.log(`agenda ${c.id}: tema do banco: ${idea.hook}`);
    }
    else await notifyAdmins(null, `⚠️ ${c.name}: nenhum tema aprovado no banco, usei um tema automático neste post. Aprove o lote de temas (ou mande /temas).`);
    const bk = bankOf(c.id);
    if (approvedLeft(bk) <= THEMES_LOW && !pendingCount(bk)) refillThemes(c);
  }
  // 1º: tema adaptado de um viral do nicho (moldes do /tendencias e /viral); 2º: fila da pesquisa semanal
  if (!idea) try {
    const brandJson = fs.readFileSync(path.join(brandDir(c.brand), 'brand.json'), 'utf8');
    idea = await themeFromVirals({ clientId: c.id, brandJson, kind: st || 'motion' });
    if (idea) console.log(`agenda ${c.id}: tema do viral (${idea.from}): ${idea.theme}`);
  } catch (e) { console.error('tema do viral', c.id, e.message); }
  if (!idea) try {
    const r = await ensureResearch(c);
    idea = r.ideas.find((x) => !x.used);
    if (idea) { idea.used = true; kvSet(`research:${c.id}`, r); }
  } catch (e) {
    // sem pesquisa o post não para: o roteiro sai com um tema escolhido pela IA dentro da marca
    console.error('pesquisa', c.id, e);
    await notifyAdmins(null, `⚠️ Pesquisa do nicho falhou (${c.name}): ${e.message}. Segui com tema livre.`);
  }
  const s = replaceSlot ?? slot;
  const b = bot ?? botFor(ownBotOf(c));
  const theme = idea ? `${idea.theme}. Gancho: ${idea.hook}. Formato: ${idea.format}` : '';
  return produceReel(b, chatId ?? chatOf(c), c, { theme, slot: s, idea, style: style ?? styleForSlot(planOf(c), s) ?? undefined, auto: !!planOf(c)?.auto }, only ?? ownBotOf(c));
}

async function agendaTick() {
  const now = Date.now();
  for (const c of clients) {
    const plan = planOf(c);
    if (!plan?.active || !PLANS[plan.freq]) continue;
    const bk = bankOf(c.id);
    if ((!bk || bk.v !== THEMES_V || now - (bk.batchAt ?? 0) > 7 * 24 * 3600e3) && hasBrand(c)) refillThemes(c); // lote semanal de temas para o admin
    const reel = state.reels[c.id];
    const b = botFor(reel?.only ?? ownBotOf(c));
    try {
      if (reel && stale(reel)) { reel.status = 'script'; save(); }
      // agenda: render que falhou (ou roteiro ajustado) gera o vídeo sozinho, até 2 tentativas
      if (reel?.slot && reel.status === 'script' && (reel.renders ?? 0) < 2 && now < reel.slot + 3600e3) { await startRender(b, reel.chatId, c, true); continue; }
      if (reel?.slot) {
        if (reel.status === 'scheduled' && now >= reel.slot - 4 * 60e3 && (!reel.failedAt || now - reel.failedAt > 20 * 60e3)) {
          await publishReelFor(b, reel.scheduledBy || reel.chatId, c);
        } else if (['script', 'ready'].includes(reel.status) && now > reel.slot + 3 * 3600e3) {
          state.doneSlots[c.id] = Math.max(state.doneSlots[c.id] ?? 0, reel.slot);
          if (reel.videoUrl) deleteFiles(`${c.id}/${reel.id}/`).catch(() => {});
          delete state.reels[c.id]; save();
          await b.api.sendMessage(reel.chatId, `⏭️ O post de ${fmtSlot(reel.slot)} foi pulado porque não foi aprovado a tempo.`).catch(() => {});
          await notifyAdmins(b, `⏭️ ${c.name}: post de ${fmtSlot(reel.slot)} pulado (sem aprovação).`, reel.chatId);
        } else if (['script', 'ready'].includes(reel.status) && now >= reel.slot - 2 * 3600e3 && !reel.reminded) {
          reel.reminded = true; save();
          const what = reel.status === 'script' ? 'o roteiro' : 'o vídeo';
          await b.api.sendMessage(reel.chatId, `⏰ Lembrete: ${what} do post de ${fmtSlot(reel.slot)} está esperando sua aprovação (botões na mensagem acima).`).catch(() => {});
        }
        continue;
      }
      if (reel || preparing.has(c.id)) continue; // reel manual em andamento: espera terminar
      if (now - (lastPrep.get(c.id) ?? 0) < 60 * 60e3) continue; // se a preparação falhou, tenta de novo só em 1h
      const slot = nextSlot(plan, Math.max(now - 60e3, state.doneSlots[c.id] ?? 0));
      if (!slot || now < slot - LEAD_H * 3600e3) continue;
      preparing.add(c.id); lastPrep.set(c.id, now);
      try { await nextIdeaReel(c, { slot }); } finally { preparing.delete(c.id); if (state.reels[c.id]) lastPrep.delete(c.id); } // deu certo: o próximo horário pode começar logo
    } catch (e) {
      console.error('agenda', c.id, e);
      await notifyAdmins(null, `❌ Agenda (${c.name}): ${e.message}`);
    }
  }
}
// resumo da agenda de todos os clientes (log no boot e comando /agenda do admin)
function agendaStatus() {
  return clients.map((c) => {
    const plan = planOf(c), reel = state.reels[c.id], ig = igOf(c);
    const next = plan?.active && PLANS[plan.freq] ? nextSlot(plan, Math.max(Date.now() - 60e3, state.doneSlots[c.id] ?? 0)) : null;
    return [`• ${c.id} (${c.name})`,
      `plano: ${plan?.active ? `${plan.freq} ${plan.slots ? plan.slots.map((x) => fmtSlot(x).split(' às ')[1]).join(',') : plan.time}${plan.auto ? ' auto' : ''}${plan.styles?.length ? ` (${plan.styles.join(' > ')})` : ''}` : 'desligado'}`,
      `IG: ${ig.igUserId && ig.token ? 'ok' : 'SEM INSTAGRAM'}`,
      `marca: ${hasBrand(c) ? 'ok' : 'SEM CADASTRO'}`,
      `estilo: ${kvGet(`style:${c.id}`) || 'tech'}`,
      `chat: ${(c.telegram_chat_ids || [])[0] ? 'cliente' : 'admin'}`,
      reel ? `agora: ${reel.status}${reel.slot ? ` p/ ${fmtSlot(reel.slot)}` : ''}` : '',
      next && !reel?.slot ? `próximo: ${fmtSlot(next)}` : ''].filter(Boolean).join(' | ');
  }).join('\n');
}
// ---------- banco de temas (admin aprova, agenda usa) ----------
const themesBusy = new Set();
const themesLastTry = new Map();
function themesMsg(c, bank) {
  const rev = bank.review || [];
  const lines = rev.map((i, n) => { const x = bank.items[i]; return `${x.status === 'cut' ? '❌' : '✅'} ${n + 1}. ${x.hook_score != null ? `(${x.hook_score}/${x.value_score}) ` : ''}${x.kind ? `[${x.kind}] ` : ''}"${x.hook}"\n      ${x.theme}${x.value ? `\n      💡 ${x.value}` : ''}${x.overlay ? `\n      📺 ${x.overlay}` : ''}${x.source ? `\n      🔎 ${x.source}` : ''}`; });
  const warn = bank.noResults ? `\n⚠️ ${c.name} não tem resultados próprios: o desafio usa os números reais da conta na hora de postar, e os casos são de terceiros (confira a fonte 🔎). Quando a marca tiver um resultado real: /resultados <resultado>.` : '';
  return `🗂️ Temas de ${c.name} para a agenda (${rev.length})${warn}\nToque no número para cortar (❌) ou trazer de volta (✅). Depois toque em Aprovar: a agenda só usa os aprovados, nesta ordem.\n\n${lines.join('\n\n')}`;
}
function themesKb(c, bank) {
  const btns = (bank.review || []).map((i, n) => InlineKeyboard.text(`${bank.items[i].status === 'cut' ? '❌' : '✅'} ${n + 1}`, `tmx:${c.id}:${i}`));
  const rows = [];
  for (let k = 0; k < btns.length; k += 5) rows.push(btns.slice(k, k + 5));
  rows.push([InlineKeyboard.text('✅ Aprovar os marcados', `tmok:${c.id}`)]);
  return InlineKeyboard.from(rows);
}
async function sendThemeBatch(c, chatIds = ADMINS) {
  const brandJson = fs.readFileSync(path.join(brandDir(c.brand), 'brand.json'), 'utf8');
  const ig = igOf(c);
  const stats = ig.igUserId && ig.token ? await accountStats(ig).catch((e) => { console.error('stats', c.id, e.message); return null; }) : null;
  const { bank, costUsd } = await generateThemeBatch({ clientId: c.id, brandJson, stats, onBudgetAlert: () => notifyAdmins(null, `⚠️ 80% do orçamento do mês já foi usado.\n${summary()}`) });
  const text = themesMsg(c, bank).slice(0, 4000);
  for (const a of chatIds) await mainBot.api.sendMessage(a, text, { reply_markup: themesKb(c, bank) }).catch((e) => console.error('temas', e.message));
  console.log(`temas ${c.id}: lote de ${bank.review.length} enviado (US$ ${costUsd.toFixed(3)})`);
  return bank;
}
// gera e manda um lote novo sem travar a agenda; se falhar, tenta de novo só em 6h
function refillThemes(c) {
  if (themesBusy.has(c.id) || Date.now() - (themesLastTry.get(c.id) ?? 0) < 6 * 3600e3) return;
  themesBusy.add(c.id); themesLastTry.set(c.id, Date.now());
  sendThemeBatch(c).catch((e) => { console.error('temas', c.id, e); notifyAdmins(null, `❌ Banco de temas (${c.name}): ${e.message}`); }).finally(() => themesBusy.delete(c.id));
}

let lastTick = 0;
const tickSoon = () => { if (Date.now() - lastTick < 60e3) return; lastTick = Date.now(); agendaTick().catch((e) => console.error('agendaTick', e)); };

// rotas chamadas pelo GitHub Actions: GET devolve o roteiro, POST recebe o MP4 (ou o erro com &fail=1)
// ---------- sob medida automático (por cliente, kv sobmedida:<id>, desligado por padrão) ----------
// Ligado: todo reel do cliente (manual, /roteiro ou agenda) ganha a camada escrita pelo Claude para aquele vídeo,
// com revisão de quadros; se falhar, o Actions entrega o molde fixo. Comando admin: /sobmedida on|off.
function autoFor(c) {
  if (!kvGet(`sobmedida:${c.id}`)?.on || !process.env.ANTHROPIC_API_KEY) return null;
  return { key: process.env.ANTHROPIC_API_KEY, workspace: process.env.ANTHROPIC_WORKSPACE_ID || null, model: process.env.AUTO_MODEL || 'claude-opus-5-5', effort: process.env.AUTO_EFFORT || 'high' };
}
function autoReport(bot, c, raw) {
  if (!raw) return;
  try {
    const a = JSON.parse(raw);
    if (a.fail) return notifyAdmins(bot, `⚠️ Sob medida (${c.name}) falhou e saiu o molde fixo: ${a.fail}`).catch(() => {});
    if (a.u) record(c.id, a.model || 'claude-opus-5-5', { input_tokens: a.u[0], output_tokens: a.u[1], cache_creation_input_tokens: a.u[2], cache_read_input_tokens: a.u[3] });
    notifyAdmins(bot, `🎬 Sob medida (${c.name}): Claude US$ ${Number(a.usd).toFixed(2)} em ${a.calls} chamadas${a.left?.length ? `\nO revisor ainda apontou: ${a.left.join(' | ')}` : '\nRevisão de quadros: ok'}`).catch(() => {});
  } catch (e) { console.error('auto report', e.message); }
}

async function handleReelJob(req, res) {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/reel\/job\/([^/]+)$/);
  if (!m) return false;
  const c = clientById(decodeURIComponent(m[1]));
  const reel = c && state.reels[c.id];
  if (!reel?.job || u.searchParams.get('t') !== reel.job.token || reel.status !== 'rendering') {
    res.statusCode = 404; res.end('job not found'); return true;
  }
  if (req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      script: reel.kind === 'historia'
        ? { kind: 'historia', molde: reel.molde || '', title: reel.title, characters: reel.characters, shots: reel.shots, minSeconds: 0 }
        : reel.kind === 'mascote'
        ? { kind: 'mascote', title: reel.title, mascot: reel.mascot, palette: reel.palette, cta_word: reel.cta_word, set: reel.set || '', look: reel.look || 'oficina', shots: reel.shots, render3d: process.env.MASCOT_3D === 'on', mascotSeed: Number(String(c.id).split('').reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 99991, 7)) }
        : { title: reel.title, scenes: reel.scenes },
      brand: { ...brandForVideo(c.brand), style: reel.style === 'tech' ? 'tech' : 'creme', look: null }, // motion: sempre creme (aprovado); tech só se o reel pedir; sem paleta aleatória
      clientId: c.id,
      brandId: c.brand,
      qa: process.env.REEL_QA !== 'off',
      tts: voiceFor(c),
      // sob medida automático (/sobmedida on): o Claude escreve a camada deste vídeo no Actions; a chave vai só no job
      auto: autoFor(c),
      // imagens das cenas: Pexels (foto, chave grátis), fal.ai FLUX (IA, pago); sem chave o render usa fontes grátis
      images: { pexels: process.env.PEXELS_API_KEY || null, fal: process.env.FAL_KEY || null, falModel: process.env.FAL_MODEL || 'fal-ai/flux/schnell',
        storyImage: process.env.FAL_STORY_IMAGE || 'fal-ai/nano-banana', storyEdit: process.env.FAL_STORY_EDIT || 'fal-ai/nano-banana/edit',
        storyVideo: process.env.FAL_STORY_VIDEO || 'fal-ai/veo3.1/lite/image-to-video',
        maxUsdStory: Number(process.env.FAL_MAX_USD_STORY) || null, maxUsdMascot: Number(process.env.FAL_MAX_USD_MASCOT) || null },
    }));
    return true;
  }
  if (req.method !== 'POST') { res.statusCode = 405; res.end(); return true; }
  const chunks = []; let size = 0;
  for await (const ch of req) { size += ch.length; if (size > 80e6) { res.statusCode = 413; res.end(); return true; } chunks.push(ch); }
  const body = Buffer.concat(chunks);
  const bot = botFor(reel.only);
  if (u.searchParams.get('fail')) {
    reel.status = 'script'; save();
    res.end('ok');
    await bot.api.sendMessage(reel.chatId, isAdmin(reel.chatId) ? `❌ O vídeo falhou: ${body.toString().slice(0, 300)}\nPode aprovar o roteiro de novo para tentar outra vez.` : CLIENT_OOPS).catch(() => {});
    await notifyAdmins(bot, `❌ Render do reel falhou (${c.name}): ${body.toString().slice(0, 300)}`, reel.chatId);
    return true;
  }
  // folha de quadros pra revisão de qualidade (só admin): chega antes do vídeo
  if (u.searchParams.get('sheet')) {
    reelSheets.set(reel.id, body.toString('base64'));
    res.end('ok'); return true;
  }
  reel.videoUrl = await uploadBuffer(body, `${c.id}/${reel.id}/reel.mp4`, 'video/mp4');
  reel.status = 'ready'; delete reel.job; save();
  res.end('ok');
  const warn = u.searchParams.get('warn');
  if (warn) { // aviso técnico do render (imagem que caiu no reserva etc.): só admin
    if (isAdmin(reel.chatId)) bot.api.sendMessage(reel.chatId, `⚠️ ${warn}`).catch(() => {});
    else notifyAdmins(bot, `⚠️ Render de ${c.name}: ${warn}`).catch(() => {});
  }
  autoReport(bot, c, u.searchParams.get('auto'));
  sendReelVideo(c, reel, body).catch((e) => console.error('sendReelVideo', e));
  const sheet = reelSheets.get(reel.id); reelSheets.delete(reel.id);
  if (sheet) critiqueReel({ clientId: c.id, sheet, kind: reel.kind || reel.style, script: { shots: reel.shots, scenes: reel.scenes } })
    .then((r) => notifyAdmins(bot, `${r.text}\n(${c.name} · "${reel.title}" · US$ ${r.costUsd})`))
    .catch((e) => console.error('qa reel', e.message));
  return true;
}
const reelSheets = new Map(); // reel.id -> JPEG base64 (memória; se o servidor reiniciar no meio, só pula a revisão)

// ---------- entrega de vídeo feito na mão (/entregar) ----------
// Link de compartilhamento -> link de download direto
function directVideoUrl(u) {
  const drive = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/);
  if (drive) return `https://drive.usercontent.google.com/download?id=${drive[1]}&export=download&confirm=t`;
  if (/dropbox\.com/.test(u)) { const v = u.replace(/([?&])dl=0/, '$1dl=1'); return /[?&]dl=1/.test(v) ? v : v + (v.includes('?') ? '&dl=1' : '?dl=1'); }
  return u;
}
async function downloadVideoLink(url) {
  let r;
  for (let i = 0; i < 3; i++) {
    try { r = await fetch(directVideoUrl(url), { redirect: 'follow', signal: AbortSignal.timeout(180e3) }); if (r.ok) break; }
    catch (e) { if (i === 2) throw e; }
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  if (!r?.ok) throw new Error(`o link respondeu ${r?.status}`);
  const len = Number(r.headers.get('content-length') || 0);
  if (len > 200e6) throw new Error('arquivo passa de 200 MB');
  const buf = Buffer.from(await r.arrayBuffer());
  // MP4 começa com a caixa "ftyp" nos bytes 4-8; se não, o link entregou uma página (ex.: Drive sem acesso público)
  if (buf.subarray(4, 8).toString() !== 'ftyp') throw new Error('o link não devolveu um MP4. No Drive, deixe "Qualquer pessoa com o link" e mande o link do arquivo.');
  return buf;
}
// Bot só envia arquivo até 50 MB pelo Telegram: acima disso o cliente recebe uma prévia comprimida;
// o Instagram continua recebendo o arquivo original (videoUrl).
function telegramPreview(buf) {
  if (buf.length <= 48e6) return buf;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prev-'));
  try {
    fs.writeFileSync(path.join(dir, 'in.mp4'), buf);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, 'in.mp4'), '-vf', 'scale=720:-2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', path.join(dir, 'out.mp4')], { timeout: 600e3 });
    return fs.readFileSync(path.join(dir, 'out.mp4'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// A entrega para primeiro no admin: confere formato/qualidade e mostra o que o celular corta e o Instagram cobre.
// Só vai para o cliente quando o admin toca em "Mandar para o cliente" (rsend).
async function deliverManual(ctx, c, raw, caption, cur, chatId) {
  await ctx.reply('🔎 Conferindo formato e enquadramento...');
  const { buf, info, errors, warnings, sheet } = await inspect(raw);
  if (errors.length) return ctx.reply(`❌ Não entreguei para ${c.name}. O vídeo sairia errado no Instagram:\n\n${errors.map((e) => `• ${e}`).join('\n')}`);
  const id = crypto.randomUUID().slice(0, 8);
  const title = caption.split('\n')[0].slice(0, 80);
  const videoUrl = await uploadBuffer(buf, `${c.id}/${id}/reel.mp4`, 'video/mp4');
  if (cur?.videoUrl) deleteFiles(`${c.id}/${cur.id}/`).catch(() => {});
  state.reels[c.id] = { id, title, captionFull: caption, videoUrl, chatId, only: ownBotOf(c), status: 'review', manual: true, slot: null };
  save();
  const text = `📐 ${c.name}: ${info.width}x${info.height}, ${Math.round(info.duration)}s, ${info.mbps.toFixed(1)} Mbps\n\n`
    + (sheet ? 'Vermelho = o celular corta. Amarelo = fica embaixo dos botões e da legenda do Instagram. Se tiver texto ou rosto importante nessas faixas, corrija antes de mandar.' : '⚠️ Não consegui montar a imagem de conferência. Confira o enquadramento no vídeo.')
    + warnings.map((w) => `\n\n⚠️ ${w}`).join('');
  const reply_markup = new InlineKeyboard().text('✅ Mandar para o cliente', `rsend:${c.id}:${id}`).row().text('🗑️ Descartar', `rdel:${c.id}`);
  return sheet ? ctx.replyWithPhoto(new InputFile(sheet, 'enquadramento.jpg'), { caption: text, reply_markup }) : ctx.reply(text, { reply_markup });
}
async function sendReviewed(ctx, c, reel) {
  reel.status = 'ready'; save(); // antes do envio: o segundo toque no botão não manda duas vezes
  try {
    const r = await fetch(reel.videoUrl, { signal: AbortSignal.timeout(120e3) });
    if (!r.ok) throw new Error(`arquivo do vídeo respondeu ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    const big = buf.length > 48e6;
    if (big) await ctx.reply(`🗜️ Vídeo com ${Math.round(buf.length / 1e6)} MB: o cliente recebe uma prévia comprimida no Telegram; o Instagram recebe o original.`);
    await sendReelVideo(c, reel, telegramPreview(buf));
    return ctx.reply(`✅ Entregue para ${c.name} (${Math.round(buf.length / 1e6)} MB${big ? ', prévia comprimida no Telegram' : ''}). Te aviso quando aprovar ou descartar.`);
  } catch (e) {
    console.error('rsend', e);
    if (state.reels[c.id] === reel && reel.status === 'ready') { reel.status = 'review'; save(); }
    return ctx.reply(`❌ Não consegui mandar para o cliente: ${e.message.slice(0, 200)}\nPode tocar no botão de novo.`);
  }
}

function setupBot(bot, only) {
  // Servidor acordando (plano grátis do Render) demora mais que o prazo do Telegram para responder o toque no botão.
  // A resposta ao toque falhava ("query is too old"), a exceção parava o handler e o botão parecia não fazer nada.
  // Agora a falha dessa confirmação visual é ignorada e a ação do botão segue normalmente.
  bot.use((ctx, next) => {
    if (ctx.callbackQuery) { const ans = ctx.answerCallbackQuery.bind(ctx); ctx.answerCallbackQuery = (...a) => ans(...a).catch(() => {}); }
    return next();
  });
  // Comando colado sem a marcação de comando do Telegram (ex.: copiado de um bloco de código) ou vários comandos
  // numa mensagem só: antes caía no texto livre e virava carrossel. Agora cada linha "/..." roda como comando.
  bot.on('message:text', async (ctx, next) => {
    const t = ctx.message.text;
    const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
    const isCmd = (l) => /^\/[a-z_]+(@\w+)?(\s|$)/i.test(l);
    const hasEntity = ctx.message.entities?.some((e) => e.type === 'bot_command' && e.offset === 0);
    const asCmd = (text) => ({ ...ctx.message, text, entities: [{ type: 'bot_command', offset: 0, length: text.split(/\s/)[0].length }] });
    if (lines.length > 1 && lines.every(isCmd)) {
      for (const l of lines) await bot.handleUpdate({ update_id: ctx.update.update_id, message: asCmd(l) });
      return;
    }
    if (!hasEntity && isCmd(t.trimStart())) return bot.handleUpdate({ update_id: ctx.update.update_id, message: asCmd(t.trimStart()) });
    return next();
  });
  // Vídeo feito na mão: o admin manda o MP4 com a legenda "/entregar [id-do-cliente]" + texto do post.
  // O bot repassa ao chat do cliente com Postar/Descartar; aprovado, posta no Instagram da marca.
  bot.on(['message:video', 'message:document'], async (ctx, next) => {
    const cap = ctx.message.caption || '';
    const m = cap.match(/^\s*\/entregar(?:@\w+)?[ \t]*([a-z0-9-]*)[ \t]*(?:\n([\s\S]*))?$/i);
    if (!m || !isAdmin(ctx.chat.id)) return next();
    const c = m[1] ? clientById(m[1]) : clientFor(ctx.chat.id, only);
    if (!c) return ctx.reply('Cliente não encontrado. Use /entregar <id> (ids em /clientes).');
    const file = ctx.message.video || (ctx.message.document?.mime_type?.startsWith('video/') ? ctx.message.document : null);
    if (!file) return ctx.reply('Mande o vídeo (MP4) com /entregar na legenda.');
    if (file.file_size > 20e6) return ctx.reply('Esse vídeo passa de 20 MB (limite do Telegram para bots baixarem). Mande a versão comprimida.');
    const caption = (m[2] || '').trim();
    if (!caption) return ctx.reply('Falta a legenda do post: escreva na linha de baixo do /entregar.');
    const cur = state.reels[c.id];
    // vídeo manual pendente (inclusive um que ficou 'ready' sem chegar ao cliente) é substituído pela nova entrega
    if (cur && (cur.manual ? cur.status === 'publishing' : ['ready', 'scheduled', 'publishing', 'rendering'].includes(cur.status))) return ctx.reply(`${c.name} já tem um vídeo esperando ("${cur.title || 'sem título'}", ${cur.status}). Espere o cliente postar ou descartar.`);
    const chatId = (c.telegram_chat_ids || [])[0];
    if (!chatId) return ctx.reply(`${c.name} ainda não ligou o Telegram. Mande o link de /convite ${c.id} ou use /ligar.`);
    try {
      const f = await ctx.api.getFile(file.file_id);
      // logo depois de o servidor acordar a rede às vezes falha na 1ª conexão (ETIMEDOUT): tenta até 3 vezes
      let r;
      for (let i = 0; i < 3; i++) {
        try { r = await fetch(`https://api.telegram.org/file/bot${bot.token}/${f.file_path}`, { signal: AbortSignal.timeout(60e3) }); if (r.ok) break; }
        catch (e) { if (i === 2) throw e; }
        await new Promise((ok) => setTimeout(ok, 3000));
      }
      if (!r?.ok) throw new Error(`download ${r?.status}`);
      return await deliverManual(ctx, c, Buffer.from(await r.arrayBuffer()), caption, cur, chatId);
    } catch (e) {
      console.error('entregar', e);
      return ctx.reply(`❌ Não consegui entregar: ${e.message.slice(0, 200)}`);
    }
  });
  // Mesma entrega, mas por LINK do arquivo em qualidade cheia (o Telegram só deixa o bot baixar anexo até 20 MB):
  // "/entregar insert-media https://link-do-mp4" e a legenda nas linhas de baixo. Aceita Google Drive, Dropbox e link direto.
  bot.command('entregar', async (ctx) => {
    if (!isAdmin(ctx.chat.id)) return;
    const [first, ...rest] = ctx.match.split('\n');
    const [id, url] = first.trim().split(/\s+/);
    const c = clientById(id || '');
    if (!c || !/^https?:\/\//.test(url || '')) return ctx.reply('Use:\n/entregar <id-do-cliente> <link do MP4>\nLegenda do post nas linhas de baixo.\n\nOu mande o vídeo (até 20 MB) com /entregar <id> na legenda.');
    const caption = rest.join('\n').trim();
    if (!caption) return ctx.reply('Falta a legenda do post: escreva na linha de baixo do /entregar.');
    const cur = state.reels[c.id];
    if (cur && (cur.manual ? cur.status === 'publishing' : ['ready', 'scheduled', 'publishing', 'rendering'].includes(cur.status))) return ctx.reply(`${c.name} já tem um vídeo esperando ("${cur.title || 'sem título'}", ${cur.status}). Espere o cliente postar ou descartar.`);
    const chatId = (c.telegram_chat_ids || [])[0];
    if (!chatId) return ctx.reply(`${c.name} ainda não ligou o Telegram. Mande o link de /convite ${c.id} ou use /ligar.`);
    await ctx.reply('⬇️ Baixando o vídeo do link...');
    try {
      const buf = await downloadVideoLink(url);
      return await deliverManual(ctx, c, buf, caption, cur, chatId);
    } catch (e) {
      console.error('entregar link', e);
      return ctx.reply(`❌ Não consegui entregar: ${e.message.slice(0, 300)}`);
    }
  });

  // ---------- comandos ----------
  bot.command('start', async (ctx) => {
    const code = ctx.match.trim();
    if (code && !only) {
      const t = tenantByInvite(code);
      if (t) {
        const ids = [...new Set([...t.telegram_chat_ids, String(ctx.chat.id)])];
        updateTenant(t.id, { telegram_chat_ids: ids }); reloadClients();
        await ctx.reply(`✅ Pronto, ${t.name}! Seu Telegram está conectado ao agente de conteúdo.

Volte ao link de cadastro para terminar os outros passos. Daqui pra frente os vídeos chegam aqui prontos e você só aprova ou descarta a postagem.`);
        return notifyAdmins(bot, `🔗 ${t.name} conectou o Telegram.`, ctx.chat.id);
      }
    }
    if (!isAdmin(ctx.chat.id) && clientFor(ctx.chat.id, only)) return ctx.reply(CLIENT_INFO);
    if (!isAdmin(ctx.chat.id)) return notLinked(ctx);
    return ctx.reply(
    `Olá! Sou o agente de conteúdo.\nSeu chat id: ${ctx.chat.id}\n\n` +
    `/post [tema]: crio um carrossel (sem tema eu escolho)\n/reel [tema]: crio um reel (roteiro, vídeo e postagem)\n/desempenho: como estão os últimos posts\n` +
    `Ou só me mande um tema em texto.` +
    (isAdmin(ctx.chat.id) ? `\n\nAdmin:\n/clientes: lista marcas\n/cliente <id>: trabalhar em outra marca\n/gastos: quanto já foi gasto da API no mês
/convidar <nome da empresa>: gera o link de cadastro de um cliente novo
/voz: voz da narração dos reels (e /vozes para comparar)
/plano: agenda automática (diario, 3x, semanal)
/concorrentes, /pesquisa: análise do nicho
/agendados: o que está programado
/temas: lote de temas para aprovar (a agenda só usa os aprovados); /temas ver: fila aprovada
/resultados: resultados reais da marca (números dos ganchos)
/estilo: visual dos reels (tech, creme, historia ou mascote)` : ''));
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

  bot.command('convite', (ctx) => {
    if (!isAdmin(ctx.chat.id) || only) return;
    const t = loadTenants().find((x) => x.id === ctx.match.trim());
    if (!t) return ctx.reply('Use: /convite <id> (ids em /clientes; só clientes cadastrados pelo link)');
    ctx.reply(`Link de cadastro de ${t.name} (conectar Instagram e Telegram):\n${PUBLIC_URL}/convite/${t.invite}`);
  });

  // liga um chat a uma marca na mão (quando o cliente abriu o bot sem o botão do link de cadastro)
  bot.command('ligar', async (ctx) => {
    if (!isAdmin(ctx.chat.id) || only) return;
    const [id, chat] = ctx.match.trim().split(/\s+/);
    const t = loadTenants().find((x) => x.id === id);
    if (!t || !/^-?\d+$/.test(chat || '')) return ctx.reply('Use: /ligar <id-do-cliente> <chat id> (ids em /clientes)');
    updateTenant(t.id, { telegram_chat_ids: [...new Set([...t.telegram_chat_ids, chat])] }); reloadClients();
    await ctx.reply(`✅ Chat ${chat} ligado a ${t.name}.`);
    return ctx.api.sendMessage(chat, `✅ Pronto, ${t.name}! Seu Telegram está conectado ao agente de conteúdo.\n\n${CLIENT_INFO}`).catch((e) => ctx.reply(`(não consegui avisar o cliente: ${e.message})`));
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
    if (!c) return notLinked(ctx);
    if (!isAdmin(ctx.chat.id)) return ctx.reply(CLIENT_INFO);
    produce(bot, ctx.chat.id, c, { theme: ctx.match.trim() });
  });

  bot.command('reel', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return notLinked(ctx);
    if (!isAdmin(ctx.chat.id)) return ctx.reply(CLIENT_INFO);
    // "/reel curto <tema>": versão de teste de 15 a 20s (história animada)
    const m = ctx.match.trim().match(/^(curto|teste)\b\s*(.*)$/i);
    produceReel(bot, ctx.chat.id, c, m ? { theme: m[2], short: true } : { theme: ctx.match.trim() }, only);
  });

  // /roteiro mascote|creme: roteiro pronto (admin). A IA só monta o visual; a fala fica exatamente a escrita.
  // Aceita: tudo na mesma mensagem, várias mensagens até "pronto", ou um arquivo .txt. Uma linha = uma cena;
  // número na frente e o visual depois de → ou | são opcionais ("fala | o que aparece").
  const ROT_STYLES = /^\s*\/?(?:roteiro\s+)?(mascote|creme|tech|motion)\b/i;
  const parseRoteiro = (txt) => txt.split('\n').map((l) => l.trim())
    .filter((l) => l && !ROT_STYLES.test(l) && !/^(pronto|fim|ok)$/i.test(l))
    .map((l) => l.replace(/^(?:\d+\s*[.)\-:]|[-•*])\s*/, ''))
    .map((l) => { const [fala, ...vis] = l.split(/\s*(?:→|->|=>|\|)\s*/); return { text: fala, visual: vis.join(' ').trim() }; })
    .map((x) => ({ text: x.text.replace(/^["“]|["”]$/g, '').replace(/["“”]/g, (q) => (q === '"' ? "'" : q)).trim(), visual: x.visual }))
    .filter((x) => x.text.length > 1);
  state.rotBuf ??= {};
  const rotBuf = { get: (k) => state.rotBuf[k], set: (k, v) => { state.rotBuf[k] = v; save(); }, delete: (k) => { delete state.rotBuf[k]; save(); } };
  const runRoteiro = (ctx, c, st, txt) => {
    const fixed = parseRoteiro(txt);
    if (fixed.length < 2) return ctx.reply('Não achei as cenas. Mande uma fala por linha (o visual depois de | é opcional) e termine com: pronto');
    // não espera o roteiro dentro do webhook: se algo falhar no meio, o Telegram não reenvia a mensagem (antes o reenvio do "pronto" virava carrossel)
    ctx.reply(`📝 ${fixed.length} cenas recebidas. A fala sai exatamente assim, eu só monto o visual.`).catch(() => {});
    produceReel(bot, ctx.chat.id, c, { theme: fixed[0].text, style: st === 'motion' ? 'creme' : st, fixed }, only)
      .catch((e) => { console.error('roteiro', e); bot.api.sendMessage(ctx.chat.id, `❌ Erro no /roteiro: ${e.message}. Mande de novo.`).catch(() => {}); });
  };
  const ROT_HELP = 'Use:\n/roteiro mascote (ou /roteiro creme)\nDepois cole as falas, uma cena por linha, em uma ou várias mensagens. Pode pôr o visual depois de |, ex.:\nVocê sabia que dá pra vender moto pelo Instagram? | mascote segurando celular\nQuando terminar, mande: pronto\n\nTambém aceito um arquivo .txt com legenda /roteiro mascote.';
  bot.command('roteiro', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const txt = ctx.match || '';
    const st = (txt.match(ROT_STYLES)?.[1] || '').toLowerCase();
    if (!st) return ctx.reply(ROT_HELP);
    if (parseRoteiro(txt).length >= 2) return runRoteiro(ctx, c, st, txt); // tudo numa mensagem só
    rotBuf.set(ctx.chat.id, { st, text: '', until: Date.now() + 30 * 60e3, clientId: c.id });
    ctx.reply(`📥 Roteiro ${st} para ${c.name}. Cole as falas (uma cena por linha, pode ser em várias mensagens). Quando terminar, mande: pronto`);
  });
  bot.on('message:text', (ctx, next) => {
    const buf = rotBuf.get(ctx.chat.id);
    if (!buf || buf.until < Date.now() || ctx.message.text.startsWith('/')) return next();
    if (!/^\s*(pronto|fim|ok)\s*$/i.test(ctx.message.text)) {
      buf.text += `\n${ctx.message.text}`; save();
      return ctx.react('👀').catch(() => {});
    }
    rotBuf.delete(ctx.chat.id);
    return runRoteiro(ctx, clientById(buf.clientId) || clientFor(ctx.chat.id, only), buf.st, buf.text);
  });
  bot.on('message:document', async (ctx, next) => {
    const d = ctx.message.document;
    const isTxt = /^text\//.test(d?.mime_type || '') || /\.(txt|md)$/i.test(d?.file_name || '');
    const buf = rotBuf.get(ctx.chat.id);
    const st = ((ctx.message.caption || '').match(ROT_STYLES)?.[1] || (buf && buf.until > Date.now() ? buf.st : '')).toLowerCase();
    const c = clientFor(ctx.chat.id, only);
    if (!isTxt || !st || !c || !isAdmin(ctx.chat.id)) return next();
    try {
      const f = await bot.api.getFile(d.file_id);
      const res = await fetch(`https://api.telegram.org/file/bot${bot.token}/${f.file_path}`);
      if (!res.ok) throw new Error(`download ${res.status}`);
      rotBuf.delete(ctx.chat.id);
      return runRoteiro(ctx, buf ? clientById(buf.clientId) || c : c, st, await res.text());
    } catch (e) { return ctx.reply(`❌ Não consegui ler o arquivo: ${e.message}`); }
  });

  // /voz -> mostra a voz atual; /voz edge|fish|eleven [id] -> troca; mande um áudio com legenda /clonar para clonar no Fish
  bot.command('voz', async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const [prov, id] = ctx.match.trim().split(/\s+/);
    if (!prov) return ctx.reply(`Voz de ${c.name}: ${voiceLabel(voiceFor(c))}\n\n/voz edge | /voz fish [id] | /voz eleven [id]\n/vozes [frase]: compara as vozes\n/clonar: depois mande um áudio de 20 a 60s para clonar uma voz (Fish Audio).`);
    if (!['edge', 'fish', 'eleven'].includes(prov)) return ctx.reply('Use edge, fish ou eleven.');
    const cur = kvGet(`voice:${c.id}`) || {};
    kvSet(`voice:${c.id}`, { provider: prov, voice: id || (cur.provider === prov ? cur.voice : null) });
    ctx.reply(`🎙️ Voz de ${c.name}: ${voiceLabel(voiceFor(c))}`);
  });

  bot.command('sobmedida', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const [name, prov] = ctx.match.trim().split(/\s+/);
    if (['on', 'off', 'status', ''].includes(name || '')) {
      if (name === 'on' || name === 'off') kvSet(`sobmedida:${c.id}`, { on: name === 'on', at: Date.now() });
      const on = !!kvGet(`sobmedida:${c.id}`)?.on;
      return ctx.reply(`🎬 Sob medida automático para ${c.name}: ${on ? 'LIGADO' : 'desligado'}${on && !process.env.ANTHROPIC_API_KEY ? ' (mas falta ANTHROPIC_API_KEY no servidor)' : ''}.\n` +
        `Ligado, todo reel desse cliente (/reel, /roteiro e agenda) ganha a camada escrita pelo Claude para aquele vídeo, com revisão de quadros. Se falhar, sai o molde fixo.\n/sobmedida on | /sobmedida off\n/sobmedida <nome> [eleven|fish|edge]: vídeo da pasta video/custom/<nome>`);
    }
    if (!name || !/^[a-z0-9-]+$/.test(name)) return ctx.reply('Use: /sobmedida <nome> [eleven|fish|edge]\nEx.: /sobmedida creme-filme eleven\n(nome = pasta video/custom/<nome> no repositório)');
    startCustom(bot, ctx.chat.id, c, only, name, (prov || '').toLowerCase()).catch((e) => ctx.reply(`❌ ${e.message}`));
  });

  bot.command('vozes', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const text = ctx.match.trim() || 'Sua equipe perde dez horas por semana com tarefas repetitivas. Um agente de IA faz isso sozinho, e você só aprova.';
    startVoiceSamples(bot, ctx.chat.id, c, text, only).catch((e) => ctx.reply(`❌ ${e.message}`));
  });

  // clonar voz: (1) /clonar e depois o áudio, (2) responder a um áudio com /clonar, ou (3) áudio com legenda /clonar
  const doClone = async (ctx, c, file) => {
    try {
      await ctx.reply('🎙️ Clonando a voz no Fish Audio...');
      const id = await cloneVoice(bot, file.file_id, `${c.name} ${new Date().toISOString().slice(0, 10)}`);
      kvSet(`voice:${c.id}`, { provider: 'fish', voice: id });
      kvSet('voice:default', { provider: 'fish', voice: id }); // vira a voz padrão de todos os clientes
      await ctx.reply(`✅ Voz clonada e ativada para ${c.name} (id ${id}).\nTeste com /vozes ou peça um /reel.`);
    } catch (e) { await ctx.reply(`❌ Não consegui clonar: ${e.message}`); }
  };
  const awaitingClone = new Map(); // chatId -> expira em
  bot.command('clonar', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const r = ctx.message.reply_to_message;
    const file = r && (r.voice || r.audio || r.document);
    if (file) return doClone(ctx, c, file);
    awaitingClone.set(ctx.chat.id, Date.now() + 10 * 60e3);
    ctx.reply(`🎙️ Agora grave ou envie o áudio (20 a 60s, só a voz, sem música) e eu clono para ${c.name}.`);
  });
  // /viral -> manda um reel que bombou (arquivo de vídeo ou link) e ele vira molde de roteiro; /virais lista; /virais limpar apaga
  const awaitingViral = new Map(); // chatId -> expira em
  bot.command('viral', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const link = ctx.match.trim().match(/https?:\/\/\S+/)?.[0];
    if (link) return startViral(bot, ctx.chat.id, c, only, { link }).catch((e) => ctx.reply(`❌ ${e.message}`));
    awaitingViral.set(ctx.chat.id, Date.now() + 10 * 60e3);
    ctx.reply('🔥 Me manda o reel que viralizou (o arquivo de vídeo, até 20 MB) ou o link dele. Eu tiro o gancho, a estrutura e os re-ganchos, e os próximos roteiros copiam o formato.');
  });
  bot.command('virais', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    if (/limpar/i.test(ctx.match)) { clearVirals(c.id); return ctx.reply(`🗑️ Moldes de ${c.name} apagados.`); }
    if (/todos/i.test(ctx.match)) { // quantos moldes cada cliente tem (para achar onde uma lista foi parar)
      const rows = clients.map((x) => `• ${x.id}: ${viralList(x.id).length} molde(s)`).join('\n');
      return ctx.reply(`Moldes por cliente:\n${rows}\n\nPara trazer os de outro cliente para ${c.name}: /virais copiar <id>`);
    }
    const cp = ctx.match.match(/copiar\s+(\S+)/i);
    if (cp) {
      const from = viralList(cp[1]);
      if (!from.length) return ctx.reply(`${cp[1]} não tem moldes. Veja /virais todos.`);
      const have = new Set(viralList(c.id).map((v) => v.source));
      kvSet(`viral:${c.id}`, [...from.filter((v) => !have.has(v.source)), ...viralList(c.id)].slice(0, 8));
      return ctx.reply(`✅ Copiei ${from.length} molde(s) de ${cp[1]} para ${c.name}. Confira com /virais.`);
    }
    const list = viralList(c.id);
    ctx.reply(list.length ? `Moldes de viral de ${c.name} [${c.id}] (os 3 primeiros entram nos roteiros):\n\n${list.map((v, i) => `${i + 1}. ${v.topic}\n   Gancho: ${v.hook_formula}`).join('\n')}\n\n/viral para adicionar, /virais limpar para apagar.` : `Nenhum molde em ${c.name} [${c.id}]. Veja em qual cliente estão com /virais todos.`);
  });
  // /tendencias -> cole a lista de reels virais (ex.: resposta do Muse), em uma ou várias mensagens, e mande "pronto"
  // guardado no state (banco) para não perder a colagem se o servidor reiniciar no meio
  state.trendBuf ??= {};
  const trendBuf = { get: (k) => state.trendBuf[k], set: (k, v) => { state.trendBuf[k] = v; save(); }, delete: (k) => { delete state.trendBuf[k]; save(); } };
  bot.command('tendencias', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    trendBuf.set(ctx.chat.id, { text: ctx.match.trim(), until: Date.now() + 20 * 60e3, clientId: c.id });
    ctx.reply(`📥 Cole a lista de reels virais para ${c.name} [${c.id}] (pode ser em várias mensagens). Quando terminar, mande: pronto`);
  });
  bot.on('message:text', async (ctx, next) => {
    const buf = trendBuf.get(ctx.chat.id);
    if (!buf || buf.until < Date.now() || ctx.message.text.startsWith('/')) return next();
    const c = clientById(buf.clientId) || clientFor(ctx.chat.id, only); // o cliente de quando o /tendencias começou
    if (!/^\s*(pronto|fim|ok)\s*$/i.test(ctx.message.text)) {
      buf.text += `\n${ctx.message.text}`; save();
      return ctx.react('👀').catch(() => {});
    }
    trendBuf.delete(ctx.chat.id);
    if (buf.text.trim().length < 50) return ctx.reply('Não recebi a lista. Mande /tendencias de novo e cole o texto.');
    await ctx.reply('🧠 Transformando em moldes...');
    try {
      const { items, links, costUsd } = await ingestTrends({ clientId: c.id, text: buf.text });
      await ctx.reply(`✅ ${items.length} moldes salvos para ${c.name} (custo ~US$ ${costUsd}):\n\n${items.map((v, i) => `${i + 1}. ${v.topic}\n   Gancho: ${v.hook_formula}`).join('\n')}` +
        (links.length ? `\n\n🎬 Baixando e analisando ${Math.min(links.length, 5)} vídeo(s) pelos links para deixar os moldes mais precisos.` : ''));
      for (const link of links.slice(0, 5)) await startViral(bot, ctx.chat.id, c, only, { link, quiet: true }).catch((e) => console.error('viral link', e.message));
    } catch (e) {
      console.error('tendencias', e);
      await ctx.reply(`❌ Não consegui ler a lista: ${e.message.slice(0, 200)}`);
    }
  });
  bot.on(['message:video', 'message:document'], async (ctx, next) => {
    const c = clientFor(ctx.chat.id, only);
    const file = ctx.message.video || (ctx.message.document?.mime_type?.startsWith('video/') ? ctx.message.document : null);
    const waiting = (awaitingViral.get(ctx.chat.id) ?? 0) > Date.now();
    if (!c || !isAdmin(ctx.chat.id) || !file || !(waiting || /\/?viral/i.test(ctx.message.caption || ''))) return next();
    awaitingViral.delete(ctx.chat.id);
    if (file.file_size > 20e6) return ctx.reply('Esse vídeo passa de 20 MB (limite do Telegram para bots). Mande uma versão menor ou o link.');
    return startViral(bot, ctx.chat.id, c, only, { fileId: file.file_id }).catch((e) => ctx.reply(`❌ ${e.message}`));
  });
  bot.on(['message:voice', 'message:audio', 'message:document'], async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const waiting = (awaitingClone.get(ctx.chat.id) ?? 0) > Date.now();
    if (!waiting && !/\/?clonar/i.test(ctx.message.caption || '')) return;
    awaitingClone.delete(ctx.chat.id);
    return doClone(ctx, c, ctx.message.voice || ctx.message.audio || ctx.message.document);
  });

  bot.command('estilo', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const st = ctx.match.trim().toLowerCase();
    if (!st) return ctx.reply(`Estilo dos reels de ${c.name}: ${kvGet(`style:${c.id}`) || 'tech'}\n\n/estilo tech: fundo da marca, brilho, visual de tecnologia\n/estilo creme: fundo creme pontilhado, cards com borda preta, legenda em caixa branca\n/estilo historia: história animada 3D com personagens (clipes de IA com fala, 1 minuto, ~US$4 por vídeo)\n/estilo mascote: mascote 3D da marca em massinha, título no topo, legenda palavra a palavra (1 minuto, ~US$2,5 por vídeo). /estilo mascote-novo troca o mascote`);
    if (st === 'mascote-novo') { kvSet(`mascot:${c.id}`, null); kvSet(`style:${c.id}`, 'mascote'); return ctx.reply('🧸 Ok, o próximo reel cria um mascote novo para a marca.'); }
    if (!['tech', 'creme', 'historia', 'mascote'].includes(st)) return ctx.reply('Use: /estilo tech, creme, historia ou mascote');
    kvSet(`style:${c.id}`, st);
    ctx.reply(`🎨 Estilo dos reels de ${c.name}: ${st}. Vale a partir do próximo vídeo.`);
  });

  // ---------- agenda ----------
  bot.command('plano', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const [freq, ...args] = ctx.match.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    const times = args.filter((x) => parseTime(x)), auto = args.includes('auto');
    const time = times[0];
    const styles = args.filter((x) => !parseTime(x) && x !== 'auto').map((x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    if (styles.some((x) => !STYLES.includes(x))) return ctx.reply(`Estilo inválido. Use: ${STYLES.join(', ')} (ex.: /plano 3x 12:00 historia motion mascote)`);
    const cur = planOf(c);
    if (!freq) return ctx.reply(`Plano de ${c.name}: ${cur?.active ? `${PLANS[cur.freq].label} às ${cur.time}` : 'desligado'}\n\n/plano diario 12:00\n/plano 3x 12:00 (seg, qua, sex)\n/plano semanal 12:00 (terça)\n/plano 3x 12:00 historia motion mascote (alterna estilos: seg, qua, sex)\n/plano hoje 12:00 15:00 18:00 historia motion mascote auto (teste: horários de hoje; auto = gera e posta sem aprovação)\n/plano off\n\nO roteiro chega ${LEAD_H}h antes de cada horário para aprovação.`);
    if (freq === 'off') { kvSet(`plan:${c.id}`, { ...(cur || {}), active: false }); return ctx.reply(`⏸️ Agenda de ${c.name} desligada.`); }
    if (!PLANS[freq]) return ctx.reply('Use: diario, 3x ou semanal (ex.: /plano 3x 12:00)');
    const t = time ? parseTime(time) : (cur?.time || '12:00');
    if (!t) return ctx.reply('Horário inválido. Ex.: 12:00 ou 18:30');
    if (freq === 'hoje' && !times.length) return ctx.reply('Use: /plano hoje 12:00 15:00 18:00 historia motion mascote auto');
    const slots = freq === 'hoje' ? times.map((x) => todayAt(parseTime(x))).filter((x) => x > Date.now()).sort((a, b) => a - b) : null;
    if (slots && !slots.length) return ctx.reply('Esses horários de hoje já passaram.');
    const plan = { freq, time: t, active: true, ...(styles.length ? { styles } : {}), ...(slots ? { slots } : {}), ...(auto ? { auto: true } : {}) };
    kvSet(`plan:${c.id}`, plan);
    // replanejou: o reel pendente de um horário que saiu do plano é descartado (senão ele segura a agenda)
    const old = state.reels[c.id];
    let dropped = '';
    if (old && old.status !== 'publishing' && (old.slot ? nextSlot(plan, old.slot - 1) !== old.slot : ['script', 'ready'].includes(old.status))) { // reel manual parado também sai: senão segura a agenda
      if (old.videoUrl) deleteFiles(`${c.id}/${old.id}/`).catch(() => {});
      delete state.reels[c.id]; dropped = `\n🗑️ Descartei o reel pendente${old.slot ? ` de ${fmtSlot(old.slot)}` : ''} (${old.title}).`;
    }
    state.doneSlots[c.id] = Math.min(state.doneSlots[c.id] ?? 0, Date.now()); save();
    const next = nextSlot(plan, Math.max(Date.now(), state.doneSlots[c.id] ?? 0));
    const rot = styles.length ? `\nEstilos alternados: ${(() => { const out = []; for (let s = next; s && out.length < 3; s = nextSlot(plan, s)) out.push(`${slots ? fmtSlot(s).split(' às ')[1] : fmtSlot(s).split(' às ')[0]} ${styleForSlot(plan, s)}`); return out.join(', '); })()}` : '';
    ctx.reply(`📅 ${c.name}: ${PLANS[freq].label} às ${t} (Brasília).\nPróximo post: ${fmtSlot(next)}. ${auto ? ' 🤖 Automático: gera e posta sem pedir aprovação.' : ` O roteiro chega ${LEAD_H}h antes para aprovação.`}${rot}${dropped}${state.reels[c.id] && !state.reels[c.id].slot ? `\n⚠️ Tem um reel manual pendente (${state.reels[c.id].title}). A agenda só começa depois que ele for postado ou descartado.` : ''}${hasBrand(c) ? '' : '\n⚠️ Essa marca ainda não tem cadastro (dados da marca), sem isso a agenda não consegue escrever o roteiro.'}`);
    tickSoon();
  });

  bot.command('concorrentes', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const list = ctx.match.trim().split(/[\s,]+/).map((x) => x.replace(/^@/, '')).filter(Boolean);
    if (!list.length) return ctx.reply(`Concorrentes/referências de ${c.name}: ${kvGet(`competitors:${c.id}`, []).map((x) => '@' + x).join(' ') || 'nenhum'}\n\nUse: /concorrentes @conta1 @conta2 (contas profissionais do Instagram, até 5)`);
    kvSet(`competitors:${c.id}`, list.slice(0, 5));
    ctx.reply(`✅ Referências salvas: ${list.slice(0, 5).map((x) => '@' + x).join(' ')}. Use /pesquisa para analisar agora.`);
  });

  bot.command('pesquisa', async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const st = await ctx.reply('🔎 Analisando o perfil, as referências e o nicho...');
    try {
      const r = await ensureResearch(c, true);
      const ideas = r.ideas.map((x, i) => `${i + 1}. ${x.theme} (${x.format})`).join('\n');
      await ctx.reply(`📊 ${c.name}\n\n${r.summary}\n\nIdeias na fila:\n${ideas}${r.notes.length ? `\n\nAvisos: ${r.notes.join('; ')}` : ''}\n\n💰 US$ ${r.costUsd.toFixed(3)}`);
    } catch (e) { await ctx.reply(`❌ Pesquisa falhou: ${e.message}`); }
    finally { ctx.api.deleteMessage(ctx.chat.id, st.message_id).catch(() => {}); }
  });

  bot.command('resultados', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const arg = ctx.match.trim(), list = kvGet(`results:${c.id}`, []);
    if (arg.toLowerCase() === 'limpar') { kvSet(`results:${c.id}`, []); return ctx.reply(`🧹 Resultados de ${c.name} apagados.`); }
    if (!arg) return ctx.reply(`📈 Resultados reais de ${c.name} (os temas só usam números daqui em 1ª pessoa):\n${list.map((r, i) => `${i + 1}. ${r}`).join('\n') || 'nenhum'}\n\nAdicione: /resultados Bati 1 milhão de views no reel X em 7 dias\nApagar todos: /resultados limpar\nDepois: /temas para gerar um lote novo.`);
    list.push(arg); kvSet(`results:${c.id}`, list.slice(-30));
    ctx.reply(`✅ Resultado salvo (${list.length}). Mande /temas para gerar um lote novo usando ele.`);
  });

  bot.command('temas', async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c || !isAdmin(ctx.chat.id)) return;
    const bank = bankOf(c.id);
    if (ctx.match.trim().toLowerCase() === 'ver') {
      const ok = (bank?.items || []).filter((x) => x.status === 'ok');
      return ctx.reply(`🗂️ ${c.name}: ${ok.length} tema(s) aprovado(s) na fila${pendingCount(bank) ? `, ${pendingCount(bank)} esperando revisão` : ''}.\n\n${ok.map((x, i) => `${i + 1}. ${x.theme}\n   🎣 "${x.hook}"`).join('\n\n') || 'Use /temas para gerar um lote.'}`);
    }
    if (!hasBrand(c)) return ctx.reply('Essa marca ainda não tem cadastro.');
    if (themesBusy.has(c.id)) return ctx.reply('⏳ Já estou gerando os temas dessa marca.');
    const st = await ctx.reply(`🗂️ Gerando ${c.name}: lote de temas a partir dos virais e da marca...`);
    themesBusy.add(c.id); themesLastTry.set(c.id, Date.now());
    try { await sendThemeBatch(c, [ctx.chat.id]); }
    catch (e) { await ctx.reply(`❌ Temas: ${e.message}`); }
    finally { themesBusy.delete(c.id); ctx.api.deleteMessage(ctx.chat.id, st.message_id).catch(() => {}); }
  });

  bot.callbackQuery(/^(tmx|tmok):([^:]+)(?::(\d+))?$/, async (ctx) => {
    if (!isAdmin(ctx.chat.id)) return ctx.answerCallbackQuery('Sem permissão.');
    const [, action, clientId, idx] = ctx.match;
    const c = clientById(clientId), bank = c && bankOf(c.id);
    if (!bank?.review?.length) return ctx.answerCallbackQuery('Esse lote já foi revisado.');
    if (action === 'tmx') {
      const it = bank.items[Number(idx)];
      if (!it || !bank.review.includes(Number(idx))) return ctx.answerCallbackQuery();
      it.status = it.status === 'cut' ? 'pending' : 'cut'; saveBank(c.id, bank);
      await ctx.answerCallbackQuery(it.status === 'cut' ? 'Cortado' : 'Mantido');
      return ctx.editMessageText(themesMsg(c, bank).slice(0, 4000), { reply_markup: themesKb(c, bank) }).catch(() => {});
    }
    let ok = 0, cut = 0;
    for (const i of bank.review) { const it = bank.items[i]; if (it.status === 'pending') { it.status = 'ok'; ok++; } else if (it.status === 'cut') cut++; }
    bank.review = null; saveBank(c.id, bank);
    await ctx.answerCallbackQuery('Aprovado');
    await ctx.editMessageText(`🗂️ ${c.name}: ${ok} tema(s) aprovado(s), ${cut} cortado(s). A agenda usa ${approvedLeft(bank)} tema(s) aprovado(s) na fila. /temas ver mostra a fila.`).catch(() => {});
  });

  bot.command('agenda', (ctx) => {
    if (!isAdmin(ctx.chat.id)) return;
    ctx.reply(`📅 Agenda de todos os clientes\n\n${agendaStatus()}\n\nPara ligar: /cliente <id> e depois /plano 3x 12:00`);
  });

  bot.command('agendados', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return;
    const plan = planOf(c), reel = state.reels[c.id], r = kvGet(`research:${c.id}`);
    const next = plan?.active ? nextSlot(plan, Math.max(Date.now() - 60e3, state.doneSlots[c.id] ?? 0)) : null;
    const st = { script: 'roteiro esperando aprovação', rendering: 'gerando vídeo', ready: 'vídeo esperando aprovação', scheduled: 'aprovado, vai postar sozinho', publishing: 'postando' };
    ctx.reply([
      `📅 ${c.name}`,
      `Plano: ${plan?.active ? `${PLANS[plan.freq].label} às ${plan.time}` : 'desligado (/plano)'}`,
      reel ? `Agora: ${reel.title} → ${st[reel.status] || reel.status}${reel.slot ? ` (${fmtSlot(reel.slot)})` : ''}` : 'Agora: nada em andamento',
      next && !reel?.slot ? `Próximo horário: ${fmtSlot(next)}` : '',
      r ? `Ideias na fila: ${r.ideas.filter((x) => !x.used).length} (pesquisa de ${new Date(r.updatedAt).toLocaleDateString('pt-BR')})` : 'Pesquisa do nicho: ainda não feita (/pesquisa)',
    ].filter(Boolean).join('\n'));
  });

  bot.command('desempenho', async (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return;
    const ig = igOf(c);
    if (!ig.igUserId || !ig.token) return ctx.reply('Instagram dessa marca ainda não conectado.');
    try { await ctx.reply(await performanceReport({ ...ig, name: c.name }), { link_preview_options: { is_disabled: true } }); }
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

  // Vídeo conferido pelo admin -> segue para o cliente
  bot.callbackQuery(/^rsend:([^:]+):(\w+)$/, async (ctx) => {
    if (!isAdmin(ctx.chat.id)) return ctx.answerCallbackQuery('Sem permissão.');
    await ctx.answerCallbackQuery();
    const c = clientById(ctx.match[1]), reel = c && state.reels[c.id];
    if (!reel || reel.id !== ctx.match[2]) return ctx.reply('Essa versão não existe mais. Use a entrega mais recente.');
    if (reel.status !== 'review') return ctx.reply('Esse vídeo já foi para o cliente.');
    return sendReviewed(ctx, c, reel);
  });

  bot.callbackQuery(/^(rok|radj|rnew|rpub|rdel|rsch):(.+)$/, async (ctx) => {
    const [, action, clientId] = ctx.match;
    const c = clientById(clientId);
    const chatId = ctx.chat.id;
    if (!c || (clientFor(chatId, only)?.id !== c.id && !isAdmin(chatId))) return ctx.answerCallbackQuery('Sem permissão.');
    await ctx.answerCallbackQuery();
    const reel = state.reels[c.id];
    if (action === 'rnew') {
      if (reel?.slot) return nextIdeaReel(c, { replaceSlot: reel.slot, chatId, bot, only }); // troca a pauta, mantém o horário
      return produceReel(bot, chatId, c, {}, only);
    }
    if (!reel) return ctx.reply(isAdmin(chatId) ? 'Esse reel não existe mais. Peça outro com /reel.' : 'Esse vídeo não está mais disponível. O próximo chega aqui sozinho.');
    // versão nova ainda na conferência do admin: botões da versão antiga, no chat do cliente, não mexem nela
    if (reel.status === 'review' && !(action === 'rdel' && isAdmin(chatId))) return ctx.reply(isAdmin(chatId) ? 'Esse vídeo está em conferência. Toque em "Mandar para o cliente" primeiro.' : 'A nova versão está em revisão e chega aqui em breve.');
    if (action === 'radj') {
      if (['rendering', 'publishing'].includes(reel.status) && !stale(reel)) return ctx.reply('⏳ Espere o vídeo atual terminar para pedir ajuste.');
      reel.awaitingFeedback = chatId; save();
      if (reel.manual) return ctx.reply('✏️ Escreva aqui o que você quer melhorar nesse vídeo (pode ser mais de uma coisa) e envie.');
      return ctx.reply('Me diga o que mudar no roteiro (ex.: "gancho mais direto", "tira a cena 4", "fala de preço").');
    }
    if (action === 'rdel') {
      if (reel.status === 'publishing') return ctx.reply('⏳ Já estou postando esse reel.');
      if (reel.slot) state.doneSlots[c.id] = Math.max(state.doneSlots[c.id] ?? 0, reel.slot);
      delete state.reels[c.id]; save();
      deleteFiles(`${c.id}/${reel.id}/`).catch(() => {});
      if (reel.manual && !isAdmin(chatId)) notifyAdmins(bot, `🗑️ ${c.name} descartou o vídeo "${reel.title}".`, chatId).catch(() => {});
      return ctx.reply(reel.slot ? `🗑️ Reel descartado. O horário de ${fmtSlot(reel.slot)} fica sem post.` : '🗑️ Reel descartado.');
    }
    if (action === 'rok') {
      if (stale(reel)) reel.status = 'script';
      if (reel.status === 'rendering') return ctx.reply('⏳ O vídeo já está sendo gerado.');
      if (reel.status !== 'script') return ctx.reply('Esse roteiro já virou vídeo. Use os botões da mensagem do vídeo.');
      return startRender(bot, chatId, c);
    }
    if (action === 'rsch') {
      if (reel.status !== 'ready') return ctx.reply(reel.status === 'scheduled' ? `Já está agendado para ${fmtSlot(reel.slot)}.` : 'O vídeo ainda não está pronto.');
      reel.status = 'scheduled'; reel.scheduledBy = chatId; save();
      await ctx.reply(`📅 Agendado! Posto sozinho ${fmtSlot(reel.slot)} e te mando o link.`);
      return notifyAdmins(bot, `📅 ${c.name} aprovou o reel para ${fmtSlot(reel.slot)}.`, chatId);
    }
    if (action === 'rpub') {
      if (reel.status === 'publishing') return ctx.reply('⏳ Já estou postando.');
      if (reel.status === 'adjusting') return ctx.reply('Esse vídeo está em ajuste. A nova versão chega aqui para você aprovar.');
      if (!['ready', 'scheduled'].includes(reel.status)) return ctx.reply('O vídeo ainda não está pronto.');
      publishReelFor(bot, chatId, c);
    }
  });

  // ---------- texto livre: ajuste ou novo tema ----------
  bot.on('message:text', (ctx) => {
    const c = clientFor(ctx.chat.id, only);
    if (!c) return notLinked(ctx);
    const reel = state.reels[c.id];
    if (reel?.awaitingFeedback === ctx.chat.id && reel.manual) {
      // vídeo feito na mão: o bot não refaz nada, só repassa o pedido ao admin, que entrega a nova versão com /entregar
      delete reel.awaitingFeedback; reel.status = 'adjusting'; save();
      notifyAdmins(bot, `✏️ ${c.name} pediu ajuste no vídeo "${reel.title}":\n\n${ctx.message.text.slice(0, 3500)}\n\nVídeo: ${reel.videoUrl}\nMande a nova versão com /entregar ${c.id} (substitui esta).`, ctx.chat.id).catch(() => {});
      return ctx.reply('✅ Recebido! Já passei para a equipe. A nova versão chega aqui para você aprovar.');
    }
    if (reel?.awaitingFeedback === ctx.chat.id) {
      delete reel.awaitingFeedback; save();
      return produceReel(bot, ctx.chat.id, c, { previous: reel, feedback: ctx.message.text }, only);
    }
    const draft = state.drafts[c.id];
    if (draft?.awaitingFeedback === ctx.chat.id) {
      delete draft.awaitingFeedback; save();
      return produce(bot, ctx.chat.id, c, { previous: draft, feedback: ctx.message.text });
    }
    // confirmação solta ("pronto", "ok") nunca vira tema de post
    if (!isAdmin(ctx.chat.id)) { // cliente: texto solto não gera post (gastaria API); o admin fica sabendo
      notifyAdmins(bot, `💬 ${c.name} escreveu no bot: ${ctx.message.text.slice(0, 500)}`, ctx.chat.id).catch(() => {});
      return ctx.reply(CLIENT_INFO);
    }
    if (/^\s*(pronto|fim|ok|beleza|blz|sim|valeu)[.!]*\s*$/i.test(ctx.message.text)) return ctx.reply('Não tinha nada esperando confirmação. Se era um /roteiro, mande o comando de novo.');
    if (/^\s*\//.test(ctx.message.text)) return ctx.reply('Comando não reconhecido, não gerei nada. Confira se digitou certo.');
    if (REEL_WORDS.test(ctx.message.text)) return produceReel(bot, ctx.chat.id, c, { theme: ctx.message.text }, only);
    produce(bot, ctx.chat.id, c, { theme: ctx.message.text });
  });

}
for (const { bot, only } of bots) setupBot(bot, only);
// uma promessa rejeitada solta (ex.: rede do Telegram caiu no meio) não derruba o servidor; antes reiniciava e o Telegram reenviava a mensagem
process.on('unhandledRejection', (e) => console.error('unhandledRejection', e?.message || e));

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

// agenda: roda a cada 5 min enquanto o servidor está acordado (o /cron acorda ele de hora em hora)
setInterval(tickSoon, 61 * 1000); // a cada minuto: posta perto do horário exato
setTimeout(tickSoon, 30e3);
console.log('Agenda:\n' + agendaStatus());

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
  try {
    if ((req.url || '').startsWith('/reel/job/') && await handleReelJob(req, res)) return;
    if ((req.url || '').startsWith('/reel/voices/') && await handleVoiceJob(req, res)) return;
    if ((req.url || '').startsWith('/reel/viral/') && await handleViralJob(req, res)) return;
    if ((req.url || '').startsWith('/reel/custom/') && await handleCustomJob(req, res)) return;
  }
  catch (e) { console.error('reel job', e); if (!res.headersSent) { res.statusCode = 500; return res.end('erro'); } return; }
  // imagens guardadas no banco (o Instagram baixa daqui)
  if (req.method === 'GET' && (req.url || '').startsWith('/f/')) {
    const f = await readFile(decodeURIComponent(req.url.slice(3).split('?')[0])).catch(() => null);
    if (!f) { res.statusCode = 404; return res.end(); }
    res.writeHead(200, { 'Content-Type': f.type, 'Content-Length': f.data.length, 'Cache-Control': 'public, max-age=86400' });
    return res.end(f.data);
  }
  try {
    if (await handleOnboarding(req, res, { botUsername: mainBot.botInfo?.username, onConnected })) return;
  } catch (e) { console.error(e); res.statusCode = 500; return res.end('erro'); }
  const url = decodeURIComponent((req.url || '').split('?')[0]);
  if (url === '/privacidade' || url === '/exclusao-de-dados') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(privacy()); }
  if (url === '/health') return res.end('ok');
  if (url === '/cron') { tickSoon(); return res.end('ok'); } // despertador (GitHub Actions) acorda o servidor grátis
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
