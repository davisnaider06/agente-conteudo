// História animada 3D (tipo "historia"): gera personagens, uma imagem por corte e 4 clipes animados no fal.ai.
// Saída: public/story/s<i>.jpg (+ s<i>.mp4 nos animados) e o job de narração com voz por personagem.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { falEstimate } from '../../falcost.mjs';

// ---------- garantir vertical 9:16 nativo (nada de faixa preta/borrada) ----------
/** A imagem veio como "quadro dentro do quadro" (faixas lisas em cima e embaixo, ex.: copiou o fundo da referência)? */
function boxed(file) {
  try {
    const W = 36, H = 64;
    const buf = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
    const flat = (y) => { const row = [...buf.subarray(y * W, y * W + W)]; const m = row.reduce((a, b) => a + b, 0) / W; return Math.sqrt(row.reduce((a, b) => a + (b - m) ** 2, 0) / W) < 6; };
    let top = 0; while (top < H / 2 && flat(top)) top++;
    let bot = 0; while (bot < H / 2 && flat(H - 1 - bot)) bot++;
    return top + bot >= H * 0.15 && top >= 3 && bot >= 3;
  } catch { return false; }
}
function dims(file) {
  try {
    const o = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim();
    const [w, h] = o.split(',').map(Number); return { w, h };
  } catch { return null; }
}
const isVertical = (d) => d && Math.abs(d.w / d.h - 9 / 16) < 0.03;
/** imagem fora de 9:16: preenche a tela cortando o excesso (cover) e salva 720x1280. */
export function coverVertical(file) {
  const d = dims(file); if (!d || isVertical(d)) return false;
  const tmp = file.replace(/(\.\w+)$/, '.v$1');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', file, '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280', '-q:v', '2', tmp]);
  fs.renameSync(tmp, file); return true;
}
/** clipe com faixas (preta ou desfocada) ou fora de 9:16: corta para a área útil e escala 720x1280. */
export function fixClip(file) {
  const d = dims(file); if (!d) return false;
  let crop = null;
  // faixas pretas: cropdetect nos 3 primeiros segundos
  const log = String(spawnSync('ffmpeg', ['-i', file, '-t', '3', '-vf', 'cropdetect=24:2:0', '-f', 'null', '-']).stderr || '');
  const m = [...log.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)].pop();
  if (m && (+m[1] < d.w - 8 || +m[2] < d.h - 8)) crop = m.slice(1, 5).join(':');
  if (!crop && isVertical(d)) return false;
  const vf = `${crop ? `crop=${crop},` : ''}scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280`;
  const tmp = file.replace(/\.mp4$/, '.v.mp4');
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', file, '-vf', vf, '-an', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', tmp]);
  fs.renameSync(tmp, file); return true;
}
const dataUri = (file) => `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;

const STYLE = 'Pixar-style 3D animated movie still, stylized characters with expressive big eyes, soft subsurface skin, cinematic lighting with a soft key light and a rim light separating the subject from the background, clear foreground / midground / background depth, subject placed on a rule-of-thirds line, rich colors, shallow depth of field, vertical 9:16 frame, no text, no watermark';
const T = (ms) => AbortSignal.timeout(ms);

// gasto do vídeo no fal, chamada a chamada (inclui imagens refeitas, clipes repetidos e novas tentativas).
// Conta de forma conservadora: toda tentativa que não foi recusada na hora (4xx) entra, até timeout (o fal pode cobrar
// mesmo quando a resposta não chega). Antes de cada tentativa confere o teto; passou, a chamada não é feita.
export const falSpend = { usd: 0, cap: Infinity };
function callUsd(model, body) {
  if (/veo|kling|video/.test(model)) return (parseFloat(body.duration) || 8) * (body.generate_audio === false ? 0.03 : 0.05);
  return 0.04 * (body.num_images || 1);
}
async function falRun(model, key, body, timeout = 180000) {
  const c = callUsd(model, body);
  for (let i = 0; i < 3; i++) {
    if (falSpend.usd + c > falSpend.cap + 1e-9) throw new Error(`teto do fal (US$ ${falSpend.cap}) atingido: gasto US$ ${falSpend.usd.toFixed(2)}, chamada pulada`);
    let counted = false;
    try {
      const res = await fetch(`https://fal.run/${model}`, {
        method: 'POST', signal: T(timeout),
        headers: { authorization: `Key ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const txt = await res.text();
      if (res.ok || res.status >= 500) { falSpend.usd += c; counted = true; }
      if (!res.ok) {
        const err = new Error(`fal ${model} ${res.status}: ${txt.slice(0, 200)}`);
        // filtro de conteúdo do fal (422 content_policy_violation): NÃO derruba o vídeo; quem chamou tenta um prompt mais leve
        if (res.status === 422 && /content_policy|content checker|flagged/i.test(txt)) throw Object.assign(err, { policy: true });
        if ([401, 402, 403, 422].includes(res.status)) throw Object.assign(err, { fatal: true });
        throw err;
      }
      return JSON.parse(txt);
    } catch (e) {
      if (!counted && !/^fal .* 4\d\d:/.test(e.message)) falSpend.usd += c; // timeout/rede: pode ter sido cobrado
      if (e.fatal || e.policy || i === 2) throw e;
      console.error('fal retry', e.message);
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

// palavras que costumam disparar o filtro do fal (violência, ferimento, hospital, bebida, criança em perigo...): saem do prompt na 2ª tentativa
const RISKY = /\b(blood\w*|bleed\w*|wound\w*|injur\w*|gun\w*|weapon\w*|knife|knives|kill\w*|dead|death|die|dying|corpse|violen\w*|fight\w*|punch\w*|slap\w*|hit\w*|attack\w*|abus\w*|drunk|alcohol|beer|whisk\w*|drug\w*|cigar\w*|smok\w*|naked|nude|undress\w*|bed|bedroom|shower|bath\w*|hospital|ICU|surgery|sick|ill|disease|cancer|suicid\w*|crying child|scream\w*|terrified|horror|police|arrest\w*|steal\w*|thief|robb\w*|money|cash|bills?|gambl\w*|casino)\b/gi;
const soften = (t) => String(t || '').replace(RISKY, '').replace(/\s{2,}/g, ' ').trim();
const SAFE = 'Wholesome, family-friendly animated movie scene for all ages; no violence, no injury, nothing scary.';
/** Tenta o pedido; se o filtro do fal barrar, tenta as versões mais leves em ordem. */
async function falSafe(model, key, bodies, label, timeout) {
  let last;
  for (let k = 0; k < bodies.length; k++) {
    try { return await falRun(model, key, bodies[k], timeout); } catch (e) {
      if (!e.policy) throw e;
      last = e; console.error(`${label}: filtro de conteúdo do fal barrou (tentativa ${k + 1}/${bodies.length})${k + 1 < bodies.length ? ', tentando prompt mais leve' : ''}`);
    }
  }
  throw last;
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

const nWords = (t) => t.split(/\s+/).filter(Boolean).length;
// duração do clipe e custo: falcost.mjs na raiz (o bot usa a mesma conta para mostrar a estimativa com o roteiro)
export { clipSeconds, mascotClipSeconds } from '../../falcost.mjs';
/** Tempos aproximados das palavras dentro do clipe (a fala é gerada pelo próprio vídeo). */
export function estimateWords(line, dur) {
  const ws = line.split(/\s+/).filter(Boolean);
  const start = 0.5, span = Math.min(dur - 1.0, ws.length * 0.42);
  const step = span / Math.max(ws.length, 1);
  return ws.map((w, i) => ({ text: w, start: start + i * step, end: start + (i + 1) * step }));
}
/** Legenda com o texto do roteiro e os tempos medidos na fala do clipe (whisper).
 * Mesmo nº de palavras: tempo a tempo. Senão: espalha as palavras do roteiro entre o início e o fim da fala real. */
export function fitWords(line, heard, dur) {
  const ws = line.split(/\s+/).filter(Boolean);
  if (!heard.length) return estimateWords(line, dur);
  if (heard.length === ws.length) return ws.map((w, i) => ({ text: w, start: heard[i].start, end: heard[i].end }));
  const t0 = heard[0].start, t1 = Math.min(heard[heard.length - 1].end, dur - 0.1);
  const len = ws.map((w) => w.length + 2), tot = len.reduce((a, b) => a + b, 0);
  let t = t0;
  return ws.map((w, i) => { const st = t; t += ((t1 - t0) * len[i]) / tot; return { text: w, start: st, end: t }; });
}
const isNarr = (sh) => (sh.speaker || '').toLowerCase() === 'narrador' || (!sh.type && !sh.speaker); // moldes novos: reação/detalhe/cartela não são narração
export { isNarr };

/** Monta o job de narração: uma "cena" por corte, com a voz do personagem que fala. */
export function storyTtsScenes(script) {
  const byName = Object.fromEntries(script.characters.map((c) => [c.name.toLowerCase(), c]));
  return script.shots.map((sh) => {
    const ch = byName[(sh.speaker || '').toLowerCase()];
    return { narration: sh.line, tts: ch ? VOICES[ch.voice] || VOICES.homem_adulto : null, tail: 0.25, min: 2.4 };
  });
}

/** Gera as imagens e clipes. cfg = job.images (chave e modelos do fal). Retorna avisos. */
// teto de gasto no fal por vídeo (pedido do Davi, 11/12): estima ANTES de gastar e, se passar, não gera nada.
// Preços fal 12/2026: Veo 3.1 Lite 720p US$ 0,05/s com som e 0,03/s sem; nano-banana US$ 0,04/imagem.
// Teto: env FAL_MAX_USD_STORY / FAL_MAX_USD_MASCOT no Render (vem no job, cfg.maxUsd*); padrão 5 e 3,5.
function falBudget(kind, script, warns, log, cfg = {}) {
  const { usd, imgs, audio: clipSecsAudio, mute: clipSecsMute } = falEstimate(kind, script);
  const cap = Number(kind === 'historia' ? cfg.maxUsdStory || process.env.FAL_MAX_USD_STORY || 5 : cfg.maxUsdMascot || process.env.FAL_MAX_USD_MASCOT || 3.5);
  log(`fal estimado: US$ ${usd.toFixed(2)} (${imgs} imagens, ${clipSecsAudio + clipSecsMute}s de clipe; teto US$ ${cap})`);
  falSpend.cap = cap;
  if (usd > cap) { const e = new Error(`custo estimado no fal US$ ${usd.toFixed(2)} passa do teto de US$ ${cap} por vídeo; nada foi gerado`); e.fatal = true; throw e; }
}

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
  const vidModel = cfg.storyVideo || 'fal-ai/veo3.1/lite/image-to-video';
  const looks = Object.fromEntries(script.characters.map((c) => [c.name.toLowerCase(), c.look]));
  falBudget('historia', script, warns, log, cfg);

  // 1) folha de referência de cada personagem (mantém o rosto igual em todos os cortes)
  const refs = {};
  await pool(script.characters, 3, async (c) => {
    const b = (look) => ({ prompt: `${STYLE}. ${SAFE} Character reference: full body, front view, friendly neutral expression, fully clothed in casual everyday clothes, plain soft background. ${look}`, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' });
    let r;
    try { r = await falSafe(imgModel, key, [b(c.look), b(soften(c.look))], `personagem ${c.name}`); } catch (e) {
      if (!e.policy) throw e;
      warns.push(`personagem ${c.name} sem folha de referência (filtro do fal)`); return; // os cortes saem pela descrição do look
    }
    const url = r.images?.[0]?.url;
    if (!url) throw new Error('sem imagem do personagem ' + c.name);
    refs[c.name.toLowerCase()] = url;
  });
  log('personagens', Object.keys(refs).join(','));

  // 2) uma imagem por corte
  const urls = await pool(script.shots, 6, async (sh, i) => {
    if (sh.type === 'cartela') return 'cartela'; // tela preta com texto: feita no Remotion
    const names = (sh.characters || []).map((n) => n.toLowerCase()).filter((n) => looks[n]);
    const cast = names.map((n) => `${n}: ${looks[n]}`).join('; ');
    const withRefs = names.filter((n) => refs[n]);
    const LIGHT = { vermelho: 'dramatic red lighting from a screen washing over the face, tense mood', verde: 'bright green glow from a screen lighting the face, euphoric mood', frio: 'cold blue desaturated lighting, sad mood', quente: 'warm golden cozy lighting' };
    const screens = /screen|phone|monitor|laptop|tv|notification|celular|tela/i.test(sh.image_prompt) ? ' Any screen shows only abstract shapes, charts or blurred UI, no readable text or numbers.' : '';
    const prompt = `${STYLE}. ${sh.image_prompt}.${LIGHT[sh.light] ? ` ${LIGHT[sh.light]}.` : ''}${screens} Strong, specific facial expression for this moment (not neutral)${cast ? `. Characters (keep the same identity, face shape, hair and clothes as in the reference images, but NOT the same expression or pose): ${cast}` : ''}`;
    // 2ª tentativa: mesma cena sem as palavras de risco; 3ª: só os personagens no cenário com a emoção (o corte nunca derruba o vídeo)
    const soft = `${STYLE}. ${SAFE} ${soften(sh.image_prompt)}.${LIGHT[sh.light] ? ` ${LIGHT[sh.light]}.` : ''}${screens}${cast ? ` Characters (same identity as the reference images): ${soften(cast)}` : ''}`;
    const plain = `${STYLE}. ${SAFE} Medium close-up of the characters talking, expressive faces, simple everyday setting.${cast ? ` Characters (same identity as the reference images): ${soften(cast)}` : ''}`;
    const body = (pr) => (withRefs.length ? { prompt: pr, image_urls: withRefs.map((n) => refs[n]), aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' } : { prompt: pr, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg' });
    const r = await falSafe(withRefs.length ? editModel : imgModel, key, [body(prompt), body(soft), body(plain)], `corte ${i + 1}`);
    const url = r.images?.[0]?.url;
    if (!url) throw new Error('sem imagem');
    await download(url, path.join(dir, `s${i}.jpg`));
    return url;
  });
  const fatal = urls.find((u) => u?.error?.fatal);
  if (fatal) throw fatal.error;
  // corte sem imagem reaproveita a anterior (melhor que tela vazia)
  urls.forEach((u, i) => {
    if (u === 'cartela') return;
    if (typeof u === 'string') { script.shots[i].img = `story/s${i}.jpg`; return; }
    console.error(`corte ${i + 1}:`, u?.error?.message);
    const prev = script.shots.slice(0, i).reverse().find((s) => s.img);
    if (prev) script.shots[i].img = prev.img;
    warns.push(`corte ${i + 1} sem imagem própria`);
  });

  // 3) clipes animados: TODOS os cortes (a fala do personagem só existe no clipe; antes o limite de 14 deixava os cortes seguintes mudos).
  // O custo é segurado pelo teto (falBudget) e pelo tamanho do roteiro (reel.mjs), não cortando clipe.
  const anim = script.shots.map((sh, i) => (sh.animate && typeof urls[i] === 'string' && urls[i] !== 'cartela' ? i : -1)).filter((i) => i >= 0);
  await pool(anim, 7, async (i) => {
    const sh = script.shots[i];
    try {
      const veo = /veo/.test(vidModel);
      const who = (script.characters.find((c) => c.name.toLowerCase() === (sh.speaker || '').toLowerCase()));
      const talks = !isNarr(sh) && !!sh.line;
      const speech = !talks ? 'No one speaks; only ambient sound effects of the scene.'
        : who?.voice_en ? `${who.name} speaks in Brazilian Portuguese with the ${who.voice_en}, clear lip sync and emotion, starting right at the beginning of the clip: "${sh.line}". Only ${who.name} speaks.`
        : `${who ? `The ${who.voice.replace('_', ' ').replace('homem', 'man').replace('mulher', 'woman').replace('jovem', 'young').replace('adulto', 'adult').replace('adulta', 'adult').replace('idoso', 'old').replace('idosa', 'old').replace('crianca', 'child')} character ${who.name}` : 'The main character'} speaks in Brazilian Portuguese, with clear lip sync and emotion: "${sh.line}"`;
      const acting = 'Facial expressions change visibly during the clip to match the emotion of the line (eyebrows, eyes, mouth, cheeks), exaggerated Pixar-style acting, blinking, head and hand gestures. One main action per clip, with a small anticipation before the big gesture and follow-through after it. The camera is never fully static (slow ~4% push-in or a gentle rack focus).';
      const prompt = `${sh.motion || 'characters move naturally, camera slowly pushes in'}. ${acting} ${veo ? speech + ' Natural ambient sound effects. No background music, no subtitles, no text on screen.' : ''} Pixar-style 3D animated movie, expressive acting, fluid character animation, dynamic camera`;
      const body = veo
        ? { prompt, image_url: urls[i], aspect_ratio: '9:16', duration: `${sh.dur || 4}s`, generate_audio: talks || !sh.type, resolution: '720p' }
        : { prompt, image_url: urls[i], duration: '5' };
      const softBody = veo ? { ...body, prompt: `${SAFE} ${soften(sh.motion || 'characters talk naturally, camera slowly pushes in')}. ${acting} ${speech} No background music, no subtitles, no text on screen. Pixar-style 3D animated movie` } : body;
      const r = await falSafe(vidModel, key, [body, softBody], `clipe ${i + 1}`, 420000);
      const url = r.video?.url;
      if (!url) throw new Error('sem vídeo');
      await download(url, path.join(dir, `s${i}.mp4`));
      sh.clip = `story/s${i}.mp4`;
    } catch (e) { console.error(`clipe ${i + 1}:`, e.message); warns.push(`cena animada ${i + 1} saiu como imagem`); }
  });
  log(`fal gasto neste vídeo: US$ ${falSpend.usd.toFixed(2)}`);
  log('imagens', urls.filter((u) => typeof u === 'string').length, '/', script.shots.length, 'clipes', anim.filter((i) => script.shots[i].clip).length);
  return warns;
}

// ---------- tipo "mascote 3D" ----------
const CLAY = 'Cute 3D toy animation render (matte 3D-printed plastic toy look, crisp blocky edges), stylized miniature diorama set, chunky shapes, cinematic lighting with colorful rim lights, shallow depth of field, tall vertical 9:16 frame, no captions, no watermark, no letters except signs explicitly described';
// trava de identidade: o boneco não pode virar bicho nem ganhar partes novas
const LOCK = 'Exactly ONE mascot in the image, never duplicated. It is NOT an animal: no ears, no snout, no nose, no fur, no tail, no mouth, no eyebrows; do not add, remove or change body parts; same size proportions as the reference.';
const NEG = 'text, letters, words, numbers, typography, signs with writing, logos, watermark, bending body, stretching, squash, rubbery, changing shape, mouth appearing, two mascots, duplicate character, dog, cat, animal, ears, snout, fur, tail, morphing, transforming character, different character, extra limbs, extra eyes, deformed body, melting, text glitches, subtitles, watermark';
// o boneco é um brinquedo rígido: o humor muda só a POSE (nunca cor, acessório ou formato, que faziam o boneco variar de take em take)
const MOODS = { normal: 'standing in a relaxed pose', triste: 'slightly tilted forward, arms down, looking at the floor', feliz: 'hopping up with both arms raised', focado: 'leaning toward the object, arms reaching it', surpreso: 'jumping back slightly, arms up' };

/** Mascote: 1 imagem de referência (semente fixa por marca) + 1 imagem por cena + clipe animado sem som por cena. */
export async function prepareMascot(script, cfg, pubDir, log = console.log) {
  const dir = path.join(pubDir, 'story');
  fs.mkdirSync(dir, { recursive: true });
  if (process.env.LOCAL_IMG) {
    script.shots.forEach((sh, i) => {
      fs.copyFileSync(process.env.LOCAL_IMG, path.join(dir, `s${i}.jpg`)); sh.img = `story/s${i}.jpg`;
      if (process.env.LOCAL_CLIP) { fs.copyFileSync(process.env.LOCAL_CLIP, path.join(dir, `s${i}.mp4`)); sh.clip = `story/s${i}.mp4`; }
    });
    return [];
  }
  if (!cfg?.fal) throw new Error('reel mascote precisa da FAL_KEY no servidor');
  const key = cfg.fal, warns = [];
  const imgModel = cfg.storyImage || 'fal-ai/nano-banana';
  const editModel = cfg.storyEdit || 'fal-ai/nano-banana/edit';
  const vidModel = cfg.mascotVideo || 'fal-ai/veo3.1/lite/image-to-video';
  falBudget('mascote', script, warns, log, cfg);
  // fotos do boneco 3D de verdade (pasta de referência): usa direto, sem gerar nem converter
  if (script.mascotRefs?.length) { script.mascotRef = script.mascotRefs[0]; }
  const ref = script.mascotRef ? { images: [{ url: script.mascotRef }] } : await falRun(imgModel, key, { prompt: `${CLAY}. Character turnaround reference, full body, front view, centered, plain soft gradient background. ${script.mascot}`, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', seed: script.mascotSeed || 7 });
  let refUrl = ref.images?.[0]?.url; let origRef = null;
  if (!refUrl) throw new Error('não gerou o mascote');
  // mestre 3D: transforma o mascote (às vezes um desenho chapado) num boneco 3D UMA vez; todas as cenas partem dele (mesmo boneco do início ao fim)
  if (script.mascotRef && !script.mascotRefs?.length) {
    try {
      const m = await falRun(editModel, key, { prompt: `${CLAY}. Turn this exact character into a 3D toy figure: keep EXACTLY the same silhouette, proportions, colors, eyes and number of arms and legs (${script.mascot}). Full body, front three-quarter view, centered, standing, plain soft neutral background.`, image_urls: [refUrl], aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', seed: script.mascotSeed || 7 });
      if (m.images?.[0]?.url) { origRef = refUrl; refUrl = m.images[0].url; await download(refUrl, path.join(dir, 'master.jpg')).catch(() => {}); }
    } catch (e) { if (e.fatal && !/ 422:/.test(e.message)) throw e; console.error('mestre 3D:', e.message); }
  }
  const set = script.set ? `Setting (same set in every shot): ${script.set}.` : '';
  // trava de identidade: a 1ª cena sai das fotos; as outras recebem as fotos + a 1ª cena pronta (o mesmo boneco já renderizado no set)
  let anchor = null;
  const sceneImg = async (sh, i) => {
    const prompt = `${CLAY}. ${set} ${sh.image_prompt}. The mascot is the SAME physical toy as in the reference photo: a rigid orange plastic toy with a box body wider than tall (about 1.4 to 1), two small black vertical rectangle eyes, two square block arms on the sides and four short square legs (${script.mascot}). Copy its exact proportions and eyes${anchor ? '; it must look identical to the mascot in the second reference image' : ''}. Pose: ${MOODS[sh.mood] || MOODS.normal}. ${LOCK} NO TEXT: absolutely no letters, words, numbers, logos or signs with writing anywhere in the image (screens and objects show only shapes and icons). FULL-BLEED vertical 3D scene that fills the whole 9:16 frame edge to edge: no borders, no frame, no picture-in-picture, no plain background band. Keep the mascot in the middle band of the frame; top 12% and bottom 22% visually simple.`;
    const file = path.join(dir, `s${i}.jpg`);
    for (let t = 0; t < 2; t++) {
      const base = script.mascotRefs?.length ? script.mascotRefs.slice(0, 1) : origRef ? [refUrl, origRef] : [refUrl];
      const mb = (pr) => ({ prompt: t ? `${pr} TALL VERTICAL PORTRAIT 9:16 composition, taller than wide.` : pr, image_urls: anchor ? [...base, anchor] : base, aspect_ratio: '9:16', num_images: 1, output_format: 'jpeg', seed: script.mascotSeed || 7 });
      const r = await falSafe(editModel, key, [mb(prompt), mb(prompt.replace(sh.image_prompt, soften(sh.image_prompt))), mb(`${CLAY}. ${set} The same orange toy mascot from the reference, ${MOODS[sh.mood] || MOODS.normal}, in the middle of the set. ${LOCK} No text anywhere.`)], `cena ${i + 1}`);
      const url = r.images?.[0]?.url;
      if (!url) throw new Error('sem imagem');
      await download(url, file);
      const d = dims(file);
      if (isVertical(d) && (t || !boxed(file))) return url;
      console.error(`cena ${i + 1}: imagem veio ${d?.w}x${d?.h}${boxed(file) ? ' com faixas (quadro dentro do quadro)' : ''}${t ? ', cortando para 9:16' : ', pedindo de novo'}`);
    }
    coverVertical(file);
    return dataUri(file); // o Veo recebe a versão já vertical
  };
  let first;
  try { first = await sceneImg(script.shots[0], 0); if (typeof first === 'string') anchor = first; } catch (e) { first = { error: e }; if (e.fatal) throw e; }
  const rest = await pool(script.shots.slice(1), 6, (sh, k) => sceneImg(sh, k + 1));
  const urls = [first, ...rest];
  const fatal = urls.find((u) => u?.error?.fatal);
  if (fatal) throw fatal.error;
  urls.forEach((u, i) => {
    if (typeof u === 'string') { script.shots[i].img = `story/s${i}.jpg`; return; }
    console.error(`cena ${i + 1}:`, u?.error?.message);
    const prev = script.shots.slice(0, i).reverse().find((s) => s.img);
    if (prev) script.shots[i].img = prev.img;
    warns.push(`cena ${i + 1} sem imagem própria`);
  });
  await pool(script.shots.map((_, i) => i).filter((i) => typeof urls[i] === 'string'), 7, async (i) => {
    const sh = script.shots[i];
    try {
      const veo = /veo/.test(vidModel);
      const prompt = `${sh.motion || 'the mascot moves playfully, camera slowly pushes in'}. No text or letters appear at any moment. The mascot is a RIGID plastic toy animated like stop-motion: it hops, tilts, turns, waddles on its four legs and swings its block arms, with a small anticipation before the move and a little settle after it. Its box body NEVER bends, stretches, squashes, melts or changes proportions, eyes stay the same black rectangles, no new body parts. One clear action per clip. Camera never static. No speech, no new text.`;
      const body = veo ? { prompt, image_url: urls[i], aspect_ratio: '9:16', duration: `${sh.dur || 4}s`, generate_audio: false, resolution: '720p', negative_prompt: NEG } : { prompt, image_url: urls[i], duration: '5' };
      // continuidade: o clipe vai do quadro desta cena ATÉ o quadro da próxima (primeiro e último quadro),
      // então um corte termina exatamente onde o outro começa (um plano contínuo, sem cenas avulsas)
      const next = urls[i + 1];
      let r = null;
      if (veo && typeof next === 'string' && process.env.MASCOT_CHAIN !== 'off') {
        try {
          r = await falRun(vidModel.replace('image-to-video', 'first-last-frame-to-video'), key, {
            prompt: `${prompt} ONE continuous shot: the camera travels smoothly from the first frame to the last frame while the mascot walks or hops into its next position; no cut, no fade.`,
            first_frame_url: urls[i], last_frame_url: next, aspect_ratio: '9:16', duration: `${sh.dur || 4}s`, generate_audio: false, resolution: '720p', negative_prompt: NEG,
          }, 420000);
          if (r.video?.url) sh.chained = true;
        } catch (e) { if (e.fatal) throw e; console.error(`clipe ${i + 1} encadeado falhou, indo sem encadear:`, e.message); r = null; }
      }
      if (!r?.video?.url) r = await falRun(vidModel, key, body, 420000);
      if (!r.video?.url) throw new Error('sem vídeo');
      await download(r.video.url, path.join(dir, `s${i}.mp4`));
      if (fixClip(path.join(dir, `s${i}.mp4`))) console.error(`clipe ${i + 1}: tinha faixa/fora de 9:16, cortado`);
      sh.clip = `story/s${i}.mp4`;
    } catch (e) { console.error(`clipe ${i + 1}:`, e.message); warns.push(`cena ${i + 1} saiu como imagem`); }
  });
  log(`fal gasto neste vídeo: US$ ${falSpend.usd.toFixed(2)}`);
  log('mascote: imagens', urls.filter((u) => typeof u === 'string').length, '/', script.shots.length, 'clipes', script.shots.filter((s) => s.clip).length);
  return warns;
}
