// História animada 3D (tipo "historia"): gera personagens, uma imagem por corte e 4 clipes animados no fal.ai.
// Saída: public/story/s<i>.jpg (+ s<i>.mp4 nos animados) e o job de narração com voz por personagem.
import fs from 'node:fs';
import path from 'node:path';

const STYLE = 'Pixar-style 3D animated movie still, stylized characters with expressive big eyes, soft subsurface skin, cinematic lighting, rich colors, shallow depth of field, vertical 9:16 frame, no text, no watermark';
const T = (ms) => AbortSignal.timeout(ms);

async function falRun(model, key, body, timeout = 180000) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(`https://fal.run/${model}`, {
        method: 'POST', signal: T(timeout),
        headers: { authorization: `Key ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const txt = await res.text();
      if (!res.ok) {
        const err = new Error(`fal ${model} ${res.status}: ${txt.slice(0, 200)}`);
        if ([401, 402, 403, 422].includes(res.status)) throw Object.assign(err, { fatal: true });
        throw err;
      }
      return JSON.parse(txt);
    } catch (e) {
      if (e.fatal || i === 2) throw e;
      console.error('fal retry', e.message);
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

async function download(url, file) {
  const res = await fetch(url, { signal: T(120000) });
  if (!res.ok) throw new Error(`download ${res.status}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

// roda tarefas com limite de concorrência
async function pool(items, n, fn) {
  const out = new Array(items.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (k < items.length) { const i = k++; out[i] = await fn(items[i], i).catch((e) => ({ error: e })); }
  }));
  return out;
}

// voz grátis (Edge) por tipo de personagem; o narrador usa a voz configurada do cliente
const VOICES = {
  homem_jovem: { provider: 'edge', voice: 'pt-BR-AntonioNeural', rate: '+22%', pitch: '+6Hz' },
  homem_adulto: { provider: 'edge', voice: 'pt-BR-AntonioNeural', rate: '+15%', pitch: '-4Hz' },
  homem_idoso: { provider: 'edge', voice: 'pt-BR-AntonioNeural', rate: '+2%', pitch: '-12Hz' },
  mulher_jovem: { provider: 'edge', voice: 'pt-BR-ThalitaMultilingualNeural', rate: '+18%', pitch: '+0Hz' },
  mulher_adulta: { provider: 'edge', voice: 'pt-BR-FranciscaNeural', rate: '+14%', pitch: '+0Hz' },
  mulher_idosa: { provider: 'edge', voice: 'pt-BR-FranciscaNeural', rate: '+0%', pitch: '-10Hz' },
  crianca: { provider: 'edge', voice: 'pt-BR-FranciscaNeural', rate: '+16%', pitch: '+28Hz' },
};

/** Monta o job de narração: uma "cena" por corte, com a voz do personagem que fala. */
export function storyTtsScenes(script) {
  const byName = Object.fromEntries(script.characters.map((c) => [c.name.toLowerCase(), c]));
  return script.shots.map((sh) => {
    const ch = byName[(sh.speaker || '').toLowerCase()];
    return { narration: sh.line, tts: ch ? VOICES[ch.voice] || VOICES.homem_adulto : null, tail: 0.25, min: 2.4 };
  });
}

/** Gera as imagens e clipes. cfg = job.images (chave e modelos do fal). Retorna avisos. */
export async function prepareStory(script, cfg, pubDir, log = console.log) {
  const dir = path.join(pubDir, 'story');
  fs.mkdirSync(dir, { recursive: true });
  if (process.env.LOCAL_IMG) { // teste offline: mesma imagem em todos os cortes, clipe local opcional
    script.shots.forEach((sh, i) => {
      fs.copyFileSync(process.env.LOCAL_IMG, path.join(dir, `s${i}.jpg`)); sh.img = `story/s${i}.jpg`;
      if (sh.animate && process.env.LOCAL_CLIP) { fs.copyFileSync(process.env.LOCAL_CLIP, path.join(dir, `s${i}.mp4`)); sh.clip = `story/s${i}.mp4`; }
    });
    return [];
  }
  if (!cfg?.fal) throw new Error('história animada precisa da FAL_KEY no servidor');
  const warns = [];
  const key = cfg.fal;
  const imgModel = cfg.storyImage || 'fal-ai/nano-banana';
  const editModel = cfg.storyEdit || 'fal-ai/nano-banana/edit';
  const vidModel = cfg.storyVideo || 'fal-ai/kling-video/v2.5-turbo/standard/image-to-video';
  const looks = Object.fromEntries(script.characters.map((c) => [c.name.toLowerCase(), c.look]));

  // 1) folha de referência de cada personagem (mantém o rosto igual em todos os cortes)
  const refs = {};
  await pool(script.characters, 3, async (c) => {
    const r = await falRun(imgModel, key, { prompt: `${STYLE}. Character reference: full body, front view, neutral expression, plain soft background. ${c.look}`, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' });
    const url = r.images?.[0]?.url;
    if (!url) throw new Error('sem imagem do personagem ' + c.name);
    refs[c.name.toLowerCase()] = url;
  });
  log('personagens', Object.keys(refs).join(','));

  // 2) uma imagem por corte
  const urls = await pool(script.shots, 6, async (sh, i) => {
    const names = (sh.characters || []).map((n) => n.toLowerCase()).filter((n) => looks[n]);
    const cast = names.map((n) => `${n}: ${looks[n]}`).join('; ');
    const withRefs = names.filter((n) => refs[n]);
    const prompt = `${STYLE}. ${sh.image_prompt}${cast ? `. Characters (keep them exactly as in the reference images): ${cast}` : ''}`;
    const r = withRefs.length
      ? await falRun(editModel, key, { prompt, image_urls: withRefs.map((n) => refs[n]), aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' })
      : await falRun(imgModel, key, { prompt, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' });
    const url = r.images?.[0]?.url;
    if (!url) throw new Error('sem imagem');
    await download(url, path.join(dir, `s${i}.jpg`));
    return url;
  });
  const fatal = urls.find((u) => u?.error?.fatal);
  if (fatal) throw fatal.error;
  // corte sem imagem reaproveita a anterior (melhor que tela vazia)
  urls.forEach((u, i) => {
    if (typeof u === 'string') { script.shots[i].img = `story/s${i}.jpg`; return; }
    console.error(`corte ${i + 1}:`, u?.error?.message);
    const prev = script.shots.slice(0, i).reverse().find((s) => s.img);
    if (prev) script.shots[i].img = prev.img;
    warns.push(`corte ${i + 1} sem imagem própria`);
  });

  // 3) clipes animados (todas as cenas; limite de custo em cfg.maxClips)
  const anim = script.shots.map((sh, i) => (sh.animate && typeof urls[i] === 'string' ? i : -1)).filter((i) => i >= 0).slice(0, cfg.maxClips || 14);
  await pool(anim, 7, async (i) => {
    const sh = script.shots[i];
    try {
      const r = await falRun(vidModel, key, { prompt: `${sh.motion || 'characters move naturally, camera slowly pushes in'}. Pixar-style 3D animated movie, expressive acting, fluid character animation, dynamic camera`, image_url: urls[i], duration: '5' }, 420000);
      const url = r.video?.url;
      if (!url) throw new Error('sem vídeo');
      await download(url, path.join(dir, `s${i}.mp4`));
      sh.clip = `story/s${i}.mp4`;
    } catch (e) { console.error(`clipe ${i + 1}:`, e.message); warns.push(`cena animada ${i + 1} saiu como imagem`); }
  });
  log('imagens', urls.filter((u) => typeof u === 'string').length, '/', script.shots.length, 'clipes', anim.filter((i) => script.shots[i].clip).length);
  return warns;
}
