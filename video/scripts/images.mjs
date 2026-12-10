// Imagens de fundo das cenas. Roda no Actions antes do render; baixa para public/img e grava scene.img.
// Ordem: "ia" -> fal.ai (FAL_KEY) -> Pollinations (grátis) -> foto. "foto" -> Pexels (PEXELS_API_KEY) -> Openverse (CC0, grátis).
// Se tudo falhar a cena fica sem imagem (o vídeo sai igual ao de antes); nada aqui derruba o render.
import fs from 'node:fs';
import path from 'node:path';

const T = (ms) => AbortSignal.timeout(ms);

async function download(url, file, headers = {}) {
  const res = await fetch(url, { headers, signal: T(60000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const type = res.headers.get('content-type') || '';
  const buf = Buffer.from(await res.arrayBuffer());
  if (!type.startsWith('image/') || buf.length < 15000) throw new Error(`não é imagem (${type}, ${buf.length} bytes)`);
  fs.writeFileSync(file, buf);
}

async function fal(img, cfg, file) {
  const res = await fetch(`https://fal.run/${cfg.falModel || 'fal-ai/flux/schnell'}`, {
    method: 'POST', signal: T(90000),
    headers: { authorization: `Key ${cfg.fal}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prompt: img.prompt, image_size: 'portrait_16_9', num_images: 1, enable_safety_checker: true }),
  });
  if (!res.ok) throw new Error(`fal ${res.status} ${(await res.text()).slice(0, 150)}`);
  const url = (await res.json()).images?.[0]?.url;
  if (!url) throw new Error('fal sem imagem');
  await download(url, file);
}

async function pollinations(img, file, seed) {
  const q = new URLSearchParams({ width: '720', height: '1280', nologo: 'true', model: 'flux', seed: String(seed) });
  await download(`https://image.pollinations.ai/prompt/${encodeURIComponent(img.prompt.slice(0, 400))}?${q}`, file);
}

async function pexels(img, cfg, file, used) {
  const q = new URLSearchParams({ query: img.query, orientation: 'portrait', per_page: '8', size: 'medium' });
  const res = await fetch(`https://api.pexels.com/v1/search?${q}`, { headers: { authorization: cfg.pexels }, signal: T(20000) });
  if (!res.ok) throw new Error(`pexels ${res.status}`);
  const photos = (await res.json()).photos || [];
  const p = photos.find((x) => !used.has(x.id)) || photos[0];
  if (!p) throw new Error('pexels: nada para ' + img.query);
  used.add(p.id);
  await download(p.src.portrait || p.src.large, file);
}

async function openverse(img, file, used) {
  const q = new URLSearchParams({ q: img.query, license: 'cc0,pdm', category: 'photograph', page_size: '20', mature: 'false' });
  const res = await fetch(`https://api.openverse.org/v1/images/?${q}`, { headers: { 'user-agent': 'reel-render/1.0' }, signal: T(20000) });
  if (!res.ok) throw new Error(`openverse ${res.status}`);
  const list = ((await res.json()).results || []).filter((r) => (r.height || 0) >= 700 && !used.has(r.id))
    .sort((a, b) => (b.height / b.width) - (a.height / a.width)); // prefere vertical
  for (const r of list.slice(0, 4)) {
    try { await download(r.url, file); used.add(r.id); return; } catch (e) { console.error('openverse item', e.message); }
  }
  throw new Error('openverse: nada para ' + img.query);
}

/** Baixa as imagens das cenas. Retorna avisos (texto) para mostrar ao cliente. */
export async function fetchSceneImages(script, cfg = {}, pubDir) {
  const dir = path.join(pubDir, 'img');
  fs.mkdirSync(dir, { recursive: true });
  const used = new Set(); const warns = []; const got = [];
  for (const [i, s] of script.scenes.entries()) {
    const img = s.image;
    if (!img || s.visual === 'chat') continue;
    img.query ||= img.prompt?.split(/\s+/).slice(0, 4).join(' ') || '';
    img.prompt ||= img.query;
    const file = path.join(dir, `s${i}.jpg`);
    const tries = [];
    if (process.env.LOCAL_IMG) tries.push(['local', async () => fs.copyFileSync(process.env.LOCAL_IMG, file)]); // teste offline
    if (img.source === 'ia') {
      if (cfg.fal) tries.push(['fal', () => fal(img, cfg, file)]);
      tries.push(['pollinations', () => pollinations(img, file, 1000 + i)]);
    }
    if (cfg.pexels) tries.push(['pexels', () => pexels(img, cfg, file, used)]);
    tries.push(['openverse', () => openverse(img, file, used)]);
    if (img.source !== 'ia') tries.push(['pollinations', () => pollinations(img, file, 1000 + i)]);
    let ok = null;
    for (const [name, fn] of tries) {
      try { await fn(); ok = name; break; } catch (e) { console.error(`cena ${i + 1} ${name}:`, e.message); }
    }
    if (ok) { s.img = `img/s${i}.jpg`; got.push(`${i + 1}:${ok}`); }
    else warns.push(`cena ${i + 1} ficou sem imagem`);
  }
  console.log('imagens', got.join(' ') || 'nenhuma');
  return warns;
}
