// Site de cadastro do cliente: /convite/<código>
//  1. Conectar Instagram (Login oficial do Instagram, OAuth)
//  2. Conectar Telegram (link do bot com o código, vincula o chat sozinho)
//  3. Dados da marca (gera brands/<id>/brand.json)
import fs from 'node:fs';
import path from 'node:path';
import { tenantByInvite, updateTenant, loadTenants } from './store.mjs';
import { kvSet } from './kv.mjs';
import { brandDir, brandWriteDir, syncBrandAssets } from './paths.mjs';

const { IG_APP_ID, IG_APP_SECRET, PUBLIC_URL } = process.env;
const V = process.env.IG_GRAPH_VERSION || 'v23.0';
const SCOPES = 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights';
const redirectUri = () => `${PUBLIC_URL}/ig/callback`;
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Instagram via Login do Facebook para Empresas (login unificado) ----------
// IG_APP_ID = ID do app na Meta; IG_APP_SECRET = chave secreta do app (Configurações do app > Básico);
// IG_CONFIG_ID = identificação da configuração do login unificado.
const CONFIG_ID = process.env.IG_CONFIG_ID || '2094217555298777';
const G = `https://graph.facebook.com/${V}`;
const get = (p, q) => fetch(`${G}/${p}?${new URLSearchParams(q)}`).then((x) => x.json());

export async function exchangeCode(code, taken = new Set()) {
  const r = await get('oauth/access_token', { client_id: IG_APP_ID, client_secret: IG_APP_SECRET, redirect_uri: redirectUri(), code });
  if (!r.access_token) throw new Error(r.error?.message || 'falha no login');
  let token = r.access_token, expires = r.expires_in ? Date.now() + r.expires_in * 1000 : Date.now() + 3650 * 864e5;
  if (r.expires_in) { // token de usuário comum: troca por um de 60 dias
    const l = await get('oauth/access_token', { grant_type: 'fb_exchange_token', client_id: IG_APP_ID, client_secret: IG_APP_SECRET, fb_exchange_token: token });
    if (l.access_token) { token = l.access_token; expires = l.expires_in ? Date.now() + l.expires_in * 1000 : Date.now() + 60 * 864e5; }
  }
  // acha a conta do Instagram liberada no login
  // Login unificado entrega token de usuário do sistema (SUAT): a conta vem em me/assigned_instagram_accounts
  const assigned = await get('me/assigned_instagram_accounts', { fields: 'id,username', access_token: token });
  // várias contas no mesmo portfólio: prefere a que ainda não está ligada a outro cliente
  let ig = assigned.data?.find((a) => !taken.has(String(a.id))) ?? assigned.data?.[0] ?? null;
  if (assigned.data?.length > 1) console.log('ig assigned', assigned.data.map((a) => a.username).join(','), '->', ig?.username);
  if (ig?.id) return { token, expires, userId: String(ig.id), username: ig.username };
  console.error('ig assigned', JSON.stringify(assigned).slice(0, 500));
  const pages = await get('me/accounts', { fields: 'instagram_business_account{id,username}', access_token: token });
  ig = pages.data?.find((p) => p.instagram_business_account)?.instagram_business_account ?? null;
  if (!ig) {
    const dbg = await get('debug_token', { input_token: token, access_token: `${IG_APP_ID}|${IG_APP_SECRET}` });
    const id = dbg.data?.granular_scopes?.find((s) => /^instagram_/.test(s.scope) && s.target_ids?.length)?.target_ids[0];
    if (id) ig = await get(id, { fields: 'id,username', access_token: token });
    if (!ig?.id) { // token de usuário do sistema: contas do Instagram do portfólio
      const biz = await get('me/businesses', { fields: 'owned_instagram_accounts{id,username},client_instagram_accounts{id,username}', access_token: token });
      const b = biz.data?.[0];
      ig = b?.owned_instagram_accounts?.data?.[0] ?? b?.client_instagram_accounts?.data?.[0] ?? null;
      if (!ig?.id) {
        const ia = await get('me/instagram_accounts', { fields: 'id,username', access_token: token });
        ig = ia.data?.[0] ?? null;
        console.error('ig lookup', JSON.stringify({ pages, scopes: dbg.data?.granular_scopes, type: dbg.data?.type, biz, ia }).slice(0, 2000));
      }
    }
  }
  if (!ig?.id || ig.error) throw new Error('nenhuma conta profissional do Instagram foi liberada. Tente de novo e marque a conta do Instagram na tela de permissões');
  return { token, expires, userId: String(ig.id), username: ig.username };
}

/** Renova tokens que vencem em menos de 10 dias (token do Instagram dura 60 dias). */
export async function refreshTokens(tenants) {
  for (const t of tenants) {
    if (!t.ig_token?.startsWith('IG') || t.ig_token_expires - Date.now() > 10 * 864e5) continue;
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${t.ig_token}`).then((x) => x.json()).catch(() => ({}));
    if (r.access_token) updateTenant(t.id, { ig_token: r.access_token, ig_token_expires: Date.now() + r.expires_in * 1000 });
  }
}

// ---------- páginas ----------
const page = (title, body) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}body{background:#0B0D12;color:#F8FAFC;font-family:'DM Sans',sans-serif;min-height:100vh;display:flex;justify-content:center;padding:48px 20px}
main{width:100%;max-width:560px}h1{font-family:'Space Grotesk';font-size:34px;line-height:1.1;margin-bottom:10px}
.sub{color:#8B95A5;margin-bottom:36px;line-height:1.5}
.step{background:#181C24;border:1px solid #232835;border-radius:16px;padding:24px;margin-bottom:16px}
.step h2{font-family:'Space Grotesk';font-size:20px;display:flex;align-items:center;gap:12px;margin-bottom:8px}
.n{width:30px;height:30px;border-radius:50%;border:1.5px solid #00C2FF;color:#00C2FF;display:grid;place-items:center;font-size:15px}
.done .n{background:#00C2FF;color:#0B0D12}.step p{color:#8B95A5;line-height:1.5;margin-bottom:16px}
.btn{display:inline-block;background:#00C2FF;color:#0B0D12;font-weight:700;padding:14px 22px;border-radius:10px;text-decoration:none;border:0;font-size:16px;cursor:pointer;font-family:inherit}
.btn.ghost{background:transparent;color:#00C2FF;border:1.5px solid #00C2FF}
.ok{color:#00C2FF;font-weight:700}label{display:block;font-size:14px;color:#8B95A5;margin:14px 0 6px}
input,textarea,select{width:100%;background:#0B0D12;border:1px solid #2a3040;border-radius:10px;color:#F8FAFC;padding:12px;font:inherit}
textarea{min-height:80px}input[type=color]{height:48px;padding:4px}.row{display:flex;gap:12px}.row>div{flex:1}
.tip{background:#0B0D12;border-left:3px solid #00C2FF;padding:12px 14px;border-radius:6px;color:#F8FAFC!important;font-size:14px}
.foot{color:#8B95A5;font-size:13px;text-align:center;margin-top:28px}
</style></head><body><main>${body}<p class="foot">OPUS.NEX · Intelligence. Creation. Evolution.</p></main></body></html>`;

function invitePage(t, bot, msg = '') {
  const brandFile = path.join(brandDir(t.brand), 'brand.json');
  const b = fs.existsSync(brandFile) ? JSON.parse(fs.readFileSync(brandFile, 'utf8')) : null;
  const igOk = !!t.ig_token, tgOk = t.telegram_chat_ids.length > 0, brandOk = !!b;
  const igUrl = `https://www.facebook.com/${V}/dialog/oauth?${new URLSearchParams({ client_id: IG_APP_ID || '', redirect_uri: redirectUri(), response_type: 'code', config_id: CONFIG_ID, override_default_response_type: 'true', prompt: 'login', state: t.invite })}`;
  const all = igOk && tgOk && brandOk;
  return page(`Cadastro · ${t.name}`, `
  <h1>Olá, ${esc(t.name)} 👋</h1>
  <p class="sub">${all ? '<span class="ok">Tudo pronto!</span> Seu agente de conteúdo já está ativo. Os vídeos chegam prontos no Telegram e você só aprova a postagem.' : 'Três passos rápidos para ativar o seu agente de conteúdo. Leva uns 3 minutos.'}</p>
  ${msg ? `<p class="sub ok">${esc(msg)}</p>` : ''}
  <section class="step ${igOk ? 'done' : ''}"><h2><span class="n">${igOk ? '✓' : 1}</span>Conectar Instagram</h2>
    ${igOk ? `<p>Conectado como <span class="ok">@${esc(t.ig_username)}</span>.</p><a class="btn ghost" href="${esc(igUrl)}">Trocar conta</a>`
           : !IG_APP_ID ? `<p>⏳ A conexão com o Instagram ainda está sendo liberada pela nossa equipe. Você pode seguir com os outros passos e voltar aqui depois.</p>`
           : `<p>O agente vai ler o desempenho dos seus posts e publicar só o que você aprovar.</p>
              <p class="tip">⚠️ <b>A conta precisa ser profissional</b> (Empresa ou Criador de conteúdo). Na tela do Instagram, entre com <b>a conta da marca</b>: se aparecer outra conta logada, toque em <b>"Trocar conta"</b> ou <b>"Não é você?"</b>.</p>
              <a class="btn" href="${esc(igUrl)}">Entrar com Instagram</a>`}
  </section>
  <section class="step ${tgOk ? 'done' : ''}"><h2><span class="n">${tgOk ? '✓' : 2}</span>Conectar Telegram</h2>
    <p>${tgOk ? 'Conectado. É por lá que você aprova os posts.' : 'É por lá que chegam os vídeos prontos para você aprovar antes de ir pro ar. Toque no botão e depois em <b>Iniciar</b>.'}</p>
    <a class="btn ${tgOk ? 'ghost' : ''}" href="https://t.me/${esc(bot)}?start=${esc(t.invite)}">${tgOk ? 'Abrir o bot' : 'Abrir no Telegram'}</a>
  </section>
  <section class="step ${brandOk ? 'done' : ''}"><h2><span class="n">${brandOk ? '✓' : 3}</span>Sua marca</h2>
    <form method="post" action="/convite/${esc(t.invite)}/marca">
      <label>Nome da marca como aparece nos posts</label><input name="name" required value="${esc(b?.name || t.name)}">
      <div class="row"><div><label>Cor de destaque</label><input type="color" name="accent" value="${esc(b?.colors?.accent || '#00C2FF')}"></div>
      <div><label>Fundo</label><select name="mode"><option value="dark" ${b?.colors?.bg !== '#F8FAFC' ? 'selected' : ''}>Escuro</option><option value="light" ${b?.colors?.bg === '#F8FAFC' ? 'selected' : ''}>Claro</option></select></div></div>
      <label>O que a empresa faz</label><textarea name="positioning" required placeholder="Ex.: produtora audiovisual que faz vídeos institucionais para empresas">${esc(b?.positioning || '')}</textarea>
      <label>Para quem são os posts</label><input name="audience" required placeholder="Ex.: donos de empresas e gestores de marketing" value="${esc(b?.audience || '')}">
      <label>Tom de voz</label><input name="tone" placeholder="Ex.: próximo, criativo, sem formalidade" value="${esc(b?.tone || '')}">
      <label>@ do Instagram</label><input name="handle" placeholder="@suamarca" value="${esc(b?.handle || (t.ig_username ? '@' + t.ig_username : ''))}">
      <label>Frase/slogan (opcional)</label><input name="tagline" value="${esc(b?.tagline || '')}"><br><br>
      <button class="btn ${brandOk ? 'ghost' : ''}">${brandOk ? 'Atualizar marca' : 'Salvar marca'}</button>
    </form>
  </section>`);
}

function saveBrand(t, f) {
  const dark = f.mode !== 'light';
  const file = path.join(brandDir(t.brand), 'brand.json');
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  // marca já montada pela equipe (cores, fontes, logo): o formulário só atualiza os textos,
  // e as cores só mudam se o cliente trocar a cor de destaque ou o fundo
  if (old) {
    const oldDark = old.colors?.bg !== '#F8FAFC';
    const colorsChanged = (f.accent || '').toLowerCase() !== (old.colors?.accent || '').toLowerCase() || dark !== oldDark;
    const brand = {
      ...old, name: f.name, handle: f.handle || old.handle || '', tagline: f.tagline || old.tagline || '',
      positioning: f.positioning, audience: f.audience, tone: f.tone || old.tone,
      ...(colorsChanged ? { colors: { ...(dark
        ? { bg: '#0B0D12', surface: '#181C24', muted: '#8B95A5', light: '#F8FAFC' }
        : { bg: '#F8FAFC', surface: '#E6E9EF', muted: '#5B6475', light: '#0B0D12' }), accent: f.accent } } : {}),
    };
    const dir = brandWriteDir(t.brand);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'brand.json'), JSON.stringify(brand, null, 2));
    syncBrandAssets(t.brand); // marca do repositório: leva a logo junto
    kvSet(`brand:${t.brand}`, brand);
    return;
  }
  const brand = {
    name: f.name, handle: f.handle || '', tagline: f.tagline || '', promise: '',
    positioning: f.positioning, audience: f.audience,
    tone: f.tone || 'Claro, direto e próximo. pt-BR.',
    colors: dark
      ? { bg: '#0B0D12', surface: '#181C24', muted: '#8B95A5', light: '#F8FAFC', accent: f.accent }
      : { bg: '#F8FAFC', surface: '#E6E9EF', muted: '#5B6475', light: '#0B0D12', accent: f.accent },
    fonts: { display: 'Space Grotesk', body: 'DM Sans', mono: 'IBM Plex Mono' },
    logo: null,
    rules: ['Cor de destaque só em 1 elemento ou palavra por slide.', 'Nunca inventar números: todo dado precisa de fonte.'],
  };
  const dir = brandWriteDir(t.brand);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'brand.json'), JSON.stringify(brand, null, 2));
  kvSet(`brand:${t.brand}`, brand); // sobrevive ao servidor reiniciar
}

const readBody = (req) => new Promise((ok) => { let s = ''; req.on('data', (d) => { s += d; if (s.length > 2e4) req.destroy(); }); req.on('end', () => ok(Object.fromEntries(new URLSearchParams(s)))); });
const html = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(body); };

/** Trata as rotas do site. Retorna true se a rota era dele. */
export async function handleOnboarding(req, res, { botUsername, onConnected }) {
  const url = new URL(req.url, 'http://x');
  let m;
  if ((m = url.pathname.match(/^\/convite\/([\w-]+)$/)) && req.method === 'GET') {
    const t = tenantByInvite(m[1]);
    html(res, t ? 200 : 404, t ? invitePage(t, botUsername, url.searchParams.get('msg') || '') : page('Convite inválido', '<h1>Convite inválido</h1><p class="sub">Peça um link novo para quem te enviou.</p>'));
    return true;
  }
  if ((m = url.pathname.match(/^\/convite\/([\w-]+)\/marca$/)) && req.method === 'POST') {
    const t = tenantByInvite(m[1]);
    if (!t) { html(res, 404, ''); return true; }
    const f = await readBody(req);
    if (!/^#[0-9a-f]{6}$/i.test(f.accent || '')) f.accent = '#00C2FF';
    saveBrand(t, f);
    onConnected?.(t, 'marca');
    res.writeHead(303, { Location: `/convite/${t.invite}?msg=${encodeURIComponent('Marca salva!')}` }); res.end();
    return true;
  }
  if (url.pathname === '/ig/callback') {
    const t = tenantByInvite(url.searchParams.get('state') || '');
    if (!t) { console.error('ig/callback sem convite', url.searchParams.get('state')); html(res, 400, page('Erro', '<h1>Link expirado</h1>')); return true; }
    const code = (url.searchParams.get('code') || '').replace(/#_$/, '');
    let msg;
    try {
      if (!code) throw new Error(url.searchParams.get('error_description') || 'login cancelado');
      const ig = await exchangeCode(code, new Set(loadTenants().filter((x) => x.id !== t.id).map((x) => String(x.ig_user_id)).filter(Boolean)));
      updateTenant(t.id, { ig_token: ig.token, ig_token_expires: ig.expires, ig_user_id: ig.userId, ig_username: ig.username });
      onConnected?.({ ...t, ig_username: ig.username }, 'instagram');
      msg = `Instagram @${ig.username} conectado!`;
    } catch (e) { msg = `Não deu certo: ${e.message}`; console.error('ig/callback', t.id, e.message); }
    res.writeHead(303, { Location: `/convite/${t.invite}?msg=${encodeURIComponent(msg)}` }); res.end();
    return true;
  }
  return false;
}
