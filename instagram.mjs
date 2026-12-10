// Instagram Graph API. Funciona com os dois tipos de token:
//  - token do "Login do Instagram" (cadastro pelo site, começa com IG...) -> graph.instagram.com
//  - token de Página do Facebook (configuração manual)                    -> graph.facebook.com
// Publicação exige que as imagens estejam em URL PÚBLICA (o servidor serve /out em PUBLIC_URL).
const V = process.env.IG_GRAPH_VERSION || 'v23.0';
const hostFor = (token = '') => (token.startsWith('IG') ? `https://graph.instagram.com/${V}` : `https://graph.facebook.com/${V}`);

async function call(method, path, params) {
  const url = new URL(`${hostFor(params.access_token)}/${path}`);
  const body = new URLSearchParams(params);
  const res = method === 'GET'
    ? await fetch(`${url}?${body}`)
    : await fetch(url, { method, body });
  const json = await res.json();
  if (json.error) throw new Error(`Instagram: ${json.error.message}`);
  return json;
}

async function waitReady(id, token, tries = 30) {
  for (let i = 0; i < tries; i++) {
    const { status_code } = await call('GET', id, { fields: 'status_code', access_token: token });
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Instagram: container ${id} ${status_code}`);
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error('Instagram: tempo esgotado processando a mídia');
}

/** Publica carrossel. imageUrls: URLs públicas (2 a 10). Retorna o permalink. */
export async function publishCarousel({ igUserId, token, imageUrls, caption }) {
  const children = [];
  for (const image_url of imageUrls) {
    const { id } = await call('POST', `${igUserId}/media`, { image_url, is_carousel_item: 'true', access_token: token });
    children.push(id);
  }
  for (const id of children) await waitReady(id, token);
  const { id: container } = await call('POST', `${igUserId}/media`, {
    media_type: 'CAROUSEL', children: children.join(','), caption, access_token: token,
  });
  await waitReady(container, token);
  const { id: mediaId } = await call('POST', `${igUserId}/media_publish`, { creation_id: container, access_token: token });
  const { permalink } = await call('GET', mediaId, { fields: 'permalink', access_token: token });
  return permalink;
}

/** Publica reel a partir de uma URL pública de vídeo .mp4 */
export async function publishReel({ igUserId, token, videoUrl, caption }) {
  const { id } = await call('POST', `${igUserId}/media`, { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: 'true', access_token: token });
  await waitReady(id, token, 75); // vídeo demora mais para processar (até ~5 min)
  const { id: mediaId } = await call('POST', `${igUserId}/media_publish`, { creation_id: id, access_token: token });
  const { permalink } = await call('GET', mediaId, { fields: 'permalink', access_token: token });
  return permalink;
}

/** Resumo dos últimos posts, para o agente saber o que funciona na conta */
export async function recentPerformance({ igUserId, token, limit = 12 }) {
  const { data } = await call('GET', `${igUserId}/media`, {
    fields: 'caption,media_type,timestamp,like_count,comments_count,permalink', limit: String(limit), access_token: token,
  });
  const rows = [];
  for (const m of data) {
    let extra = '';
    try {
      const ins = await call('GET', `${m.id}/insights`, { metric: 'reach,saved,shares', access_token: token });
      extra = ins.data.map((d) => `${d.name}=${d.values?.[0]?.value ?? d.total_value?.value ?? '?'}`).join(' ');
    } catch { /* métricas indisponíveis para alguns tipos de mídia */ }
    rows.push(`- ${m.timestamp.slice(0, 10)} ${m.media_type} | ${m.like_count ?? 0} curtidas, ${m.comments_count ?? 0} coment. ${extra} | "${(m.caption || '').slice(0, 90).replace(/\n/g, ' ')}"`);
  }
  return rows.join('\n');
}

/** Posts com mais engajamento de uma conta PROFISSIONAL de terceiros (business_discovery).
 *  Só funciona com token do Login do Facebook (graph.facebook.com); contas pessoais não aparecem. */
export async function competitorTopPosts({ igUserId, token }, username, top = 6) {
  if (!igUserId || !token) throw new Error('Instagram da marca não conectado');
  if (token.startsWith('IG')) throw new Error('business_discovery exige token do Login do Facebook');
  const u = username.replace(/^@/, '').trim();
  const { business_discovery: bd } = await call('GET', igUserId, {
    fields: `business_discovery.username(${u}){username,followers_count,media.limit(30){caption,like_count,comments_count,media_type,timestamp,permalink}}`,
    access_token: token,
  });
  const media = (bd.media?.data || []).map((m) => ({ ...m, eng: (m.like_count ?? 0) + 3 * (m.comments_count ?? 0) }));
  media.sort((a, b) => b.eng - a.eng);
  return `@${bd.username} (${bd.followers_count ?? '?'} seguidores):\n` + media.slice(0, top).map((m) =>
    `- ${m.media_type} ${m.timestamp?.slice(0, 10)} | ${m.like_count ?? 0} curtidas, ${m.comments_count ?? 0} coment. | "${(m.caption || '').slice(0, 140).replace(/\n/g, ' ')}"`).join('\n');
}

/** Números reais da conta (para ganchos): seguidores, posts e views somadas dos últimos vídeos. Melhor esforço. */
export async function accountStats({ igUserId, token }) {
  const me = await call('GET', igUserId, { fields: 'followers_count,media_count', access_token: token });
  let views = 0, best = 0;
  try {
    const { data } = await call('GET', `${igUserId}/media`, { fields: 'media_type', limit: '25', access_token: token });
    for (const m of data.filter((x) => x.media_type === 'VIDEO')) {
      try {
        const ins = await call('GET', `${m.id}/insights`, { metric: 'views', access_token: token });
        const v = Number(ins.data?.[0]?.values?.[0]?.value ?? ins.data?.[0]?.total_value?.value ?? 0);
        views += v; best = Math.max(best, v);
      } catch { /* sem insights para essa mídia */ }
    }
  } catch { /* conta sem mídia */ }
  return { followers: me.followers_count ?? 0, posts: me.media_count ?? 0, views, best };
}
