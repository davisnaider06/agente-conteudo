// Roda no GitHub Actions: baixa o roteiro do bot, gera narração (Edge TTS), renderiza o reel e devolve o MP4.
// Uso: node scripts/job.mjs <JOB_URL>          (JOB_URL = <PUBLIC_URL>/reel/job/<id>?t=<token>)
//      node scripts/job.mjs --local job.json   (teste local, sem enviar; usa áudio mudo se não houver TTS)
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchSceneImages } from './images.mjs';
import { composeAuto } from './auto_compose.mjs';
import { prepareStory, prepareMascot, storyTtsScenes, clipSeconds, mascotClipSeconds, estimateWords, fitWords, isNarr } from './story.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'out', 'reel.mp4');
const local = process.argv[2] === '--local';
const jobUrl = local ? null : process.argv[2];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function send(url, body, type) {
  // o servidor grátis pode estar dormindo: tenta de novo por até ~3 min
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(url, { method: 'POST', body, headers: { 'content-type': type } });
      if (res.ok) return;
      console.error('envio falhou', res.status, await res.text().catch(() => ''));
      if (res.status < 500 && res.status !== 429) return;
    } catch (e) { console.error('envio erro', e.message); }
    await sleep(20000);
  }
  throw new Error('não consegui devolver o vídeo ao servidor');
}

async function getJob() {
  if (local) return JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(jobUrl);
      if (res.ok) return res.json();
      console.error('job', res.status);
      if (res.status < 500) throw new Error(`job ${res.status}`);
    } catch (e) { if (/job 4/.test(e.message)) throw e; console.error(e.message); }
    await sleep(20000);
  }
  throw new Error('servidor não respondeu');
}

try {
  const job = await getJob();
  if (job.mode === 'viral') {
    // análise de viral: transcrição + cortes + quadros; o Claude analisa no servidor
    try {
      execFileSync('pip', ['install', '-q', 'faster-whisper>=1.2.0', 'yt-dlp'], { stdio: 'inherit' });
      const out = path.join(ROOT, 'out', 'viral.json');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      execFileSync('python3', [path.join(ROOT, 'scripts', 'viral.py'), job.video, out, job.link ? 'link' : 'file'], { stdio: 'inherit' });
      if (jobUrl) await send(jobUrl, fs.readFileSync(out), 'application/json');
    } catch (e) {
      if (jobUrl) await send(`${jobUrl}&fail=1`, String(e.message || e).slice(0, 500), 'text/plain');
      throw e;
    }
    process.exit(0);
  }
  if (job.mode === 'stems') {
    // voz limpa + tempos das palavras de um MP4 já renderizado (para compor um vídeo novo com a mesma narração)
    execFileSync('pip', ['install', '-q', 'faster-whisper>=1.2.0', 'demucs==4.0.1', 'torch', 'torchaudio', '--extra-index-url', 'https://download.pytorch.org/whl/cpu'], { stdio: 'inherit' });
    const dir = path.join(ROOT, 'out', 'stems');
    const src = path.join(ROOT, 'out', 'src.mp4');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(src, Buffer.from(await (await fetch(job.video)).arrayBuffer()));
    execFileSync('python3', [path.join(ROOT, 'scripts', 'stems.py'), src, dir], { stdio: 'inherit' });
    // a branch previews só guarda out/reel.mp4: vai um tar com voice.wav + words.json
    execFileSync('tar', ['-cf', OUT, '-C', dir, 'voice.wav', 'words.json']);
    process.exit(0);
  }
  if (job.mode === 'custom') {
    // vídeo sob medida: video/custom/<nome>/ (roteiro.txt + meta.json {comp}); composição em src/custom/.
    // Voz nova (provedor do job), tempo de cada palavra, SFX/música (custom_prep.py) e render 1080x1920.
    const dir = path.join(ROOT, 'custom', job.name);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
    const rot = path.join(dir, 'roteiro.txt');
    const lines = fs.readFileSync(rot, 'utf8').split('\n').map((l) => l.split('|')[0].trim()).filter(Boolean);
    // texto só para a voz: sem aspas e sem CAIXA ALTA (sai soletrado); a legenda usa o roteiro original
    let speech = lines.join(' ').replace(/[\"“”‘’']/g, '').replace(/\b[A-ZÀ-Ú]{3,}\b/g, (w) => w.toLowerCase());
    // meta.say: como pronunciar termos que a voz lê errado ("2D" -> "dois dê"); só na voz, a legenda segue o roteiro
    for (const [k, v] of Object.entries(meta.say || {})) speech = speech.split(k).join(v);
    const tmp = path.join(ROOT, 'out', 'custom');
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    fs.rmSync(PUB, { recursive: true, force: true }); fs.mkdirSync(PUB, { recursive: true });
    const tj = path.join(tmp, 'tts.json');
    // fish sem chave no job (teste manual): usa os secrets do repositório, nunca a chave escrita no test_job
    if (job.tts?.provider === 'fish' && !job.tts.key && process.env.FISH_API_KEY) job.tts = { ...job.tts, key: process.env.FISH_API_KEY, voice: job.tts.voice || process.env.FISH_VOICE_ID };
    if (job.tts?.provider === 'fish' && !job.tts.key) throw new Error('Fish sem chave: falta o segredo FISH_API_KEY no GitHub (sem ele a voz cairia no Edge)');
    // tts.voiceName: acha na conta do Fish o modelo próprio com esse título (ex.: "voz davi 1") e usa o id dele
    if (job.tts?.provider === 'fish' && job.tts.voiceName && !job.tts.voice) {
      const r = await fetch(`https://api.fish.audio/model?self=true&page_size=100&title=${encodeURIComponent(job.tts.voiceName)}`, { headers: { authorization: `Bearer ${job.tts.key}` } });
      const j = await r.json().catch(() => ({}));
      const want = job.tts.voiceName.trim().toLowerCase();
      const items = j.items || [];
      const m = items.find((x) => (x.title || '').trim().toLowerCase() === want) || items[0];
      console.log('fish modelos:', items.map((x) => `${x.title}=${x._id}`).join(' | ') || `nenhum (${r.status})`);
      if (!m) throw new Error(`Fish: não achei a voz "${job.tts.voiceName}" na conta`);
      job.tts = { ...job.tts, voice: m._id };
    }
    // tts.refFile (arquivo do repo): clona a voz desse áudio no Fish (modelo privado) e usa como voz fixa; o id sai no log p/ reusar em tts.voice
    if (job.tts?.provider === 'fish' && job.tts.refFile && !job.tts.voice && job.tts.key) {
      const form = new FormData();
      form.append('type', 'tts'); form.append('title', job.tts.refTitle || path.basename(job.tts.refFile)); form.append('train_mode', 'fast'); form.append('visibility', 'private');
      form.append('voices', new Blob([fs.readFileSync(path.join(ROOT, job.tts.refFile))], { type: 'audio/mpeg' }), 'ref.mp3');
      const r = await fetch('https://api.fish.audio/model', { method: 'POST', headers: { authorization: `Bearer ${job.tts.key}` }, body: form });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j._id) throw new Error(`Fish recusou o clone (${r.status}): ${j.message || JSON.stringify(j).slice(0, 150)}`);
      console.log('FISH_VOZ_CLONADA_ID', j._id);
      job.tts = { ...job.tts, voice: j._id };
    }
    fs.writeFileSync(tj, JSON.stringify({ tts: job.tts, script: { scenes: [{ narration: speech, tail: 0.3 }] } }));
    execFileSync('pip', ['install', '-q', 'faster-whisper>=1.2.0'], { stdio: 'inherit' });
    execFileSync('python3', [path.join(ROOT, 'scripts', 'tts.py'), tj, tmp], { stdio: 'inherit' });
    const mp3 = path.join(tmp, 'scene-0.mp3');
    let words = JSON.parse(fs.readFileSync(path.join(tmp, 'words.json'), 'utf8'))[0].words;
    if (job.tts?.provider !== 'eleven') {
      // Fish/Edge não devolvem tempo real por palavra: mede no áudio com o whisper
      const af = path.join(tmp, 'align.json');
      execFileSync('python3', [path.join(ROOT, 'scripts', 'align.py'), af, mp3], { stdio: 'inherit' });
      words = JSON.parse(fs.readFileSync(af, 'utf8'))[0]?.words || words;
    }
    const wf = path.join(tmp, 'words-all.json');
    fs.writeFileSync(wf, JSON.stringify(words));
    // mode "voice": só a narração + tempos por palavra (tar em out/reel.mp4), para montar e renderizar o vídeo fora do Actions
    if (job.voiceOnly) { execFileSync('tar', ['-cf', OUT, '-C', tmp, 'scene-0.mp3', 'words-all.json']); process.exit(0); }
    execFileSync('python3', [path.join(ROOT, 'scripts', 'custom_prep.py'), rot, mp3, wf, PUB], { stdio: 'inherit' });
    // imagens próprias do vídeo (ex.: logo.png do cliente) vão para public/
    for (const fn of fs.readdirSync(dir)) if (/\.(png|jpe?g|webp|svg)$/i.test(fn)) fs.copyFileSync(path.join(dir, fn), path.join(PUB, fn));
    execFileSync('node', [path.join(ROOT, 'scripts', 'custom_render.mjs'), meta.comp, PUB, OUT], { stdio: 'inherit' });
    const warns = fs.existsSync(path.join(tmp, 'warnings.json')) ? JSON.parse(fs.readFileSync(path.join(tmp, 'warnings.json'), 'utf8')) : [];
    if (jobUrl) await send(warns.length ? `${jobUrl}&warn=${encodeURIComponent(warns.join(' | ').slice(0, 400))}` : jobUrl, fs.readFileSync(OUT), 'video/mp4');
    process.exit(0);
  }
  if (job.mode === 'voices') {
    // comparação de vozes: mesma frase em cada provedor, devolve um mp3 por vez
    const dir = path.join(ROOT, 'out', 'samples');
    fs.rmSync(dir, { recursive: true, force: true });
    const jf = path.join(ROOT, 'job.json');
    fs.writeFileSync(jf, JSON.stringify(job));
    execFileSync('python3', [path.join(ROOT, 'scripts', 'tts.py'), '--samples', jf, dir], { stdio: 'inherit' });
    const wf = path.join(dir, 'warnings.json');
    const warns = fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : [];
    if (wf && fs.existsSync(wf)) fs.rmSync(wf);
    if (jobUrl && warns.length) await send(`${jobUrl}&warn=1`, warns.join('\n'), 'text/plain');
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      console.log('amostra', f);
      if (jobUrl) await send(`${jobUrl}&sample=${encodeURIComponent(path.basename(f, '.mp3'))}`, fs.readFileSync(path.join(dir, f)), 'audio/mpeg');
    }
    if (jobUrl) await send(`${jobUrl}&done=1`, 'ok', 'text/plain');
    process.exit(0);
  }
  fs.rmSync(PUB, { recursive: true, force: true });
  fs.mkdirSync(PUB, { recursive: true });
  fs.cpSync(path.join(ROOT, 'sfx'), path.join(PUB, 'sfx'), { recursive: true });
  // mascote enviado pelo cliente (video/assets/mascots/<cliente>.png + .json com a descrição)
  const mId = [job.clientId, job.brandId, 'opus'].find((x) => x && fs.existsSync(path.join(ROOT, 'assets', 'mascots', `${x}.png`)));
  const mFile = path.join(ROOT, 'assets', 'mascots', `${mId || ''}.png`);
  if (mId) {
    fs.copyFileSync(mFile, path.join(PUB, 'mascot.png'));
    job.brand.mascotImg = 'mascot.png';
    const meta = path.join(ROOT, 'assets', 'mascots', `${mId}.json`);
    if (job.script.kind === 'mascote') {
      // referência já em 9:16 (mascote centralizado num fundo neutro): o edit e o Veo seguem o formato da imagem
      const vref = path.join(PUB, 'mascot-ref.jpg');
      try {
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0xEDE6DA:s=720x1280', '-i', mFile, '-filter_complex', '[1]scale=560:-1[m];[0][m]overlay=(W-w)/2:(H-h)/2', '-frames:v', '1', '-q:v', '2', vref]);
        job.script.mascotRef = `data:image/jpeg;base64,${fs.readFileSync(vref).toString('base64')}`;
      } catch { job.script.mascotRef = `data:image/png;base64,${fs.readFileSync(mFile).toString('base64')}`; }
      if (fs.existsSync(meta)) job.script.mascot = JSON.parse(fs.readFileSync(meta, 'utf8')).description;
    }
  }
  const mascot = job.script.kind === 'mascote';
  // estilo Mascote 3D: o boneco é SEMPRE o das fotos de referência (assets/mascots/3d/<cliente|marca|default>/), já em 3D
  if (mascot) {
    const base = path.join(ROOT, 'assets', 'mascots', '3d');
    const d3 = [job.clientId, job.brandId, 'default'].map((x) => x && path.join(base, x)).find((x) => x && fs.existsSync(x));
    if (d3) {
      const imgs = fs.readdirSync(d3).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
      // fotos em pé (9:16, boneco centralizado num fundo neutro): o edit segue o formato da 1ª imagem
      job.script.mascotRefs = imgs.map((f, k) => {
        const src = path.join(d3, f), out = path.join(PUB, `mascot3d-${k}.jpg`);
        try {
          // sem faixa lisa em volta (a IA copiava a faixa e o vídeo saía "quadro dentro do quadro"): a foto vai inteira; o 9:16 vem do aspect_ratio
          execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-q:v', '3', out]);
          return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
        } catch { return `data:image/${/png$/i.test(f) ? 'png' : 'jpeg'};base64,${fs.readFileSync(src).toString('base64')}`; }
      });
      const meta = path.join(d3, 'mascot.json');
      if (fs.existsSync(meta)) job.script.mascot = JSON.parse(fs.readFileSync(meta, 'utf8')).description;
      console.log(`mascote 3D: ${imgs.length} fotos de referência (${path.basename(d3)})`);
    }
  }
  if (mascot) job.script.shots.forEach((sh) => { sh.dur = mascotClipSeconds(sh.narration); }); // 4 s quase sempre (o clipe é esticado até a cena)
  const story = job.script.kind === 'historia';
  const veo = story && /veo/.test(job.images?.storyVideo || 'veo');
  // história com Veo: a fala dos personagens vem do próprio clipe; só o narrador usa a voz (TTS)
  // história sem Veo: cada fala vira uma "cena" de narração com a voz do personagem
  const narrIdx = veo ? job.script.shots.map((sh, i) => (isNarr(sh) ? i : -1)).filter((i) => i >= 0) : null;
  const ttsJob = mascot ? { ...job, script: { scenes: job.script.shots.map((sh) => ({ narration: sh.narration, tail: 0.12, min: 1.5 })) } }
    : !story ? job
    : veo ? { ...job, script: { scenes: narrIdx.map((i) => ({ narration: job.script.shots[i].line, tail: 0.3 })) } }
    : { ...job, script: { scenes: storyTtsScenes(job.script) } };
  if (veo) {
    // clipe pedido ao Veo: 4 s (6 s só em fala longa). O que aparece na tela é cortado depois no fim da fala real
    // (cortes de 2-3 s como nas referências). Cartela não tem clipe.
    job.script.shots.forEach((sh) => { if (sh.type === 'cartela') { sh.animate = false; sh.dur = 0; } else sh.dur = clipSeconds(sh.line || ''); });
    // roteiro antigo com minSeconds: alonga clipes (comportamento anterior); os moldes novos mandam minSeconds 0
    const min = job.script.minSeconds || 0;
    const total = () => job.script.shots.reduce((a, sh) => a + sh.dur, 0);
    for (const step of [6, 8]) for (const sh of job.script.shots) if (total() < min && sh.dur && sh.dur < step) sh.dur = step;
    console.log(`história: ${job.script.shots.length} cortes${job.script.molde ? `, molde ${job.script.molde}` : ''}`);
  }
  const jobFile = path.join(ROOT, 'job.json');
  fs.writeFileSync(jobFile, JSON.stringify(ttsJob));
  // imagens/clipes do fal rodam em paralelo com a narração
  const storyPrep = story ? prepareStory(job.script, job.images || {}, PUB) : mascot && !job.script.render3d ? prepareMascot(job.script, job.images || {}, PUB) : null; // 3D em código: sem fal
  storyPrep?.catch(() => {});

  let audio;
  if (process.env.FAKE_TTS) {
    // teste sem internet: tempos estimados, sem som
    audio = ttsJob.script.scenes.map((s) => {
      const ws = s.narration.split(/\s+/); let t = 0.1;
      const words = ws.map((w) => { const st = t; t += 0.36; return { text: w, start: st, end: t }; });
      return { audio: null, words, duration: Math.max(s.min || 0, t + (s.tail ?? 0.45)) };
    });
  } else if (ttsJob.script.scenes.length) {
    // narração corrida: o tts.py mede o tempo real de cada palavra com o whisper para cortar as cenas entre palavras
    if (ttsJob.script.scenes.length > 1) try { execFileSync('pip', ['install', '-q', 'faster-whisper>=1.2.0'], { stdio: 'inherit' }); } catch (e) { console.error('faster-whisper:', e.message); }
    execFileSync('python3', [path.join(ROOT, 'scripts', 'tts.py'), jobFile, PUB], { stdio: 'inherit' });
    audio = JSON.parse(fs.readFileSync(path.join(PUB, 'words.json'), 'utf8'));
  } else audio = [];
  if (veo) {
    // um item de áudio por corte: narrador = mp3 do TTS; personagem = som do clipe (legenda com tempos estimados)
    const narr = new Map(narrIdx.map((i, k) => [i, audio[k]]));
    audio = job.script.shots.map((sh, i) => {
      const a = narr.get(i);
      if (a) return { ...a, duration: sh.dur, narr: true }; // clipe já foi pedido com sh.dur
      if (sh.type === 'cartela') return { audio: null, words: [], duration: 2.4 };
      if (!sh.line) { sh.from = 0.3; return { audio: null, words: [], duration: 2 }; } // reação/detalhe: 2 s
      // estimativa (vale se o alinhamento falhar): fala começa ~0,3 s depois do início do clipe
      sh.from = 0.3;
      const est = estimateWords(sh.line, sh.dur).map((w) => ({ ...w, start: w.start - 0.2, end: w.end - 0.2 }));
      return { audio: null, words: est, duration: Math.min(sh.dur - 0.3, Math.max(1.8, est[est.length - 1].end + 0.35)) };
    });
  }

  let imgWarns = [];
  if (story || mascot) imgWarns = (await storyPrep) || [];
  // história com Veo: a legenda segue a fala REAL do clipe (tempo medido no áudio), não uma estimativa
  if (veo && !process.env.FAKE_TTS) {
    const idx = job.script.shots.map((sh, i) => (!isNarr(sh) && sh.line && sh.clip ? i : -1)).filter((i) => i >= 0);
    if (idx.length) {
      try {
        execFileSync('pip', ['install', '-q', 'faster-whisper>=1.2.0'], { stdio: 'inherit' });
        const af = path.join(ROOT, 'out', 'align.json');
        fs.mkdirSync(path.dirname(af), { recursive: true });
        execFileSync('python3', [path.join(ROOT, 'scripts', 'align.py'), af, ...idx.map((i) => path.join(PUB, job.script.shots[i].clip))], { stdio: 'inherit' });
        const al = JSON.parse(fs.readFileSync(af, 'utf8'));
        let ok = 0;
        idx.forEach((i, k) => {
          const w = al[k]?.words;
          if (!w?.length) return;
          const sh = job.script.shots[i];
          const fw = fitWords(sh.line, w, sh.dur);
          // corta o clipe na fala: começa 0,12 s antes da 1ª palavra e termina 0,3 s depois da última
          const from = Math.max(0, fw[0].start - 0.12);
          const end = Math.min(sh.dur, fw[fw.length - 1].end + 0.3);
          sh.from = from;
          audio[i] = { ...audio[i], words: fw.map((x) => ({ ...x, start: x.start - from, end: x.end - from })), duration: Math.max(1.6, end - from) }; ok++;
        });
        console.log(`legenda sincronizada pela fala real em ${ok}/${idx.length} cortes; vídeo ${audio.reduce((a, x) => a + x.duration, 0).toFixed(1)} s`);
      } catch (e) { console.error('alinhamento falhou (fica a estimativa):', e.message); }
    }
  }
  else if (!process.env.NO_IMAGES) imgWarns = await fetchSceneImages(job.script, job.images || {}, PUB).catch((e) => { console.error('imagens', e); return ['imagens falharam']; });
  // padrão do Davi (11/12): todo vídeo entre 57 e 63 s. Faltando tempo, a história usa o resto do clipe já pago (o personagem
  // termina a fala e reage) e motion/mascote ganham um respiro curto no fim das cenas; passando, só avisa o admin (não corta fala).
  {
    const LO = Number(process.env.VIDEO_MIN_S || 57), HI = Number(process.env.VIDEO_MAX_S || 63);
    const extra = story ? 0 : 1; // + pausa de 1 s no CTA (motion/mascote), somada logo abaixo
    const tot = () => audio.reduce((a, x) => a + x.duration, 0) + extra;
    if (audio.length && tot() < LO) {
      const room = audio.map((x, i) => {
        if (!story) return mascot ? 0.4 : 0.6;
        const sh = job.script.shots[i];
        return sh.clip && !x.narr ? Math.max(0, (sh.dur || 0) - (sh.from || 0) - x.duration - 0.05) : 0;
      });
      let need = LO + 0.3 - tot();
      for (let pass = 0; pass < 4 && need > 0.01; pass++) {
        const open = room.map((r, i) => (r > 0.01 ? i : -1)).filter((i) => i >= 0);
        if (!open.length) break;
        const each = need / open.length;
        for (const i of open) { const d = Math.min(each, room[i]); audio[i] = { ...audio[i], duration: audio[i].duration + d }; room[i] -= d; need -= d; }
      }
    }
    const t = tot();
    console.log(`duração final ${t.toFixed(1)} s (padrão ${LO} a ${HI} s)`);
    if (audio.length && (t < LO - 0.5 || t > HI + 0.5)) imgWarns.push(`vídeo com ${t.toFixed(0)} s, fora do padrão de ${LO} a ${HI} s`);
  }
  // trilha: faixa própria em video/music/ (se houver) ou gerada por código; nunca derruba o render
  let music = null;
  if (job.music !== false && !process.env.NO_MUSIC) {
    try {
      const total = audio.reduce((a, x) => a + x.duration, 0);
      const mdir = path.join(ROOT, 'music');
      const own = fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((f) => /\.(mp3|wav)$/i.test(f)) : [];
      const seed = [...(job.script.title || 'reel')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 100000;
      if (own.length) { const f = own[seed % own.length]; fs.copyFileSync(path.join(mdir, f), path.join(PUB, 'music' + path.extname(f))); music = 'music' + path.extname(f); }
      else { execFileSync('python3', [path.join(ROOT, 'scripts', 'music.py'), String(total), path.join(PUB, 'music.wav'), String(seed)], { stdio: 'inherit' }); music = 'music.wav'; }
    } catch (e) { console.error('musica falhou', e.message); }
  }
  // pausa de 1 s parada no CTA final (motion e mascote): tempo para ler a palavra e comentar
  if (!story && audio.length) audio[audio.length - 1] = { ...audio[audio.length - 1], duration: audio[audio.length - 1].duration + 1 };
  const inputProps = { script: job.script, brand: job.brand, audio, music };
  const molde = story ? 'Story' : mascot ? 'Mascote' : 'Reel';
  // sob medida automático (job.auto, ligado por /sobmedida on): o Claude escreve a camada deste vídeo e confere os quadros.
  // Qualquer falha cai no molde fixo aprovado, para a agenda não perder o dia.
  let compId = molde, autoInfo = null;
  const autoWarns = [];
  if (job.auto?.key && !job.script.render3d) {
    try {
      // motion sob medida varia a paleta por vídeo (lista em MOTION_THEMES; 'creme' sozinho volta ao padrão antigo). Mesma conta de pickTheme em lib.jsx.
      if (!story && !mascot && !job.script.theme && job.brand?.style !== 'tech') {
        const list = (process.env.MOTION_THEMES || job.motionThemes || 'creme,hud,noir,menta,lilas,tech').split(',').map((x) => x.trim()).filter(Boolean);
        const h = [...String(job.script.title || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
        job.script.theme = list[h % list.length];
        console.log(`motion sob medida: paleta ${job.script.theme}`);
      }
      autoInfo = await composeAuto({ inputProps, pub: PUB, auto: job.auto, kind: job.script.kind || 'motion' });
      compId = 'Auto';
    } catch (e) {
      console.error('sob medida falhou, vai o molde fixo:', e.message);
      autoWarns.push(`sob medida falhou (${String(e.message).slice(0, 120)}), saiu o molde fixo`);
    }
  }
  async function renderWith(id) {
    console.log('bundling...');
    const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src', 'index.jsx'), publicDir: PUB });
    const browserExecutable = process.env.BROWSER_EXECUTABLE || null;
    const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable });
    console.log(`render ${id} ${composition.durationInFrames} frames (${(composition.durationInFrames / 30).toFixed(1)}s)`);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    let last = -1;
    await renderMedia({
      composition, serveUrl, codec: 'h264', audioCodec: 'aac', crf: id === 'Auto' && !story && !mascot ? 20 : 23, pixelFormat: 'yuv420p',
      outputLocation: OUT, inputProps, browserExecutable, chromiumOptions: { gl: 'swangle' },
      // 3D (WebGL por software): várias abas renderizando juntas geravam quadro "quebrado" (imagem repetida em faixas)
      ...(job.script.render3d ? { concurrency: 1 } : {}),
      onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`${p * 10}%`); } },
    });
    return composition;
  }
  let composition;
  try { composition = await renderWith(compId); } catch (e) {
    if (compId !== 'Auto') throw e;
    console.error('render sob medida falhou, vai o molde fixo:', e.message);
    autoWarns.push('render sob medida falhou, saiu o molde fixo'); autoInfo = null;
    composition = await renderWith(molde);
  }
  const size = fs.statSync(OUT).size;
  console.log(`ok ${OUT} ${(size / 1e6).toFixed(1)} MB`);
  const wf = path.join(PUB, 'warnings.json');
  const warns = [...(fs.existsSync(wf) ? JSON.parse(fs.readFileSync(wf, 'utf8')) : []), ...imgWarns];
  // folha 4x3 de quadros pra revisão de qualidade no bot (só se o bot pedir: job.qa)
  if (jobUrl && job.qa) {
    try {
      const dur = composition.durationInFrames / 30;
      const sheetFile = path.join(PUB, 'qa-sheet.jpg');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', OUT, '-vf', `fps=12/${dur.toFixed(2)},scale=240:-2,tile=4x3`, '-frames:v', '1', '-q:v', '4', sheetFile]);
      await send(`${jobUrl}&sheet=1`, fs.readFileSync(sheetFile), 'image/jpeg');
    } catch (e) { console.error('folha qa falhou', e.message); }
  }
  // relatório do sob medida (custo do Claude, o que o revisor ainda apontou) vai junto para o admin
  const autoQ = !autoInfo && autoWarns.length ? `&auto=${encodeURIComponent(JSON.stringify({ fail: autoWarns.join(' | ').slice(0, 300) }))}` : autoInfo ? `&auto=${encodeURIComponent(JSON.stringify({ usd: autoInfo.cost.usd, calls: autoInfo.cost.calls, model: job.auto.model, u: [autoInfo.cost.input, autoInfo.cost.output, autoInfo.cost.cacheWrite, autoInfo.cost.cacheRead], left: autoInfo.remaining.map((p) => `cena ${p.scene}: ${p.problem}`).slice(0, 4).map((x) => x.slice(0, 110)) }))}` : '';
  if (jobUrl) await send((warns.length ? `${jobUrl}&warn=${encodeURIComponent(warns.join(' | ').slice(0, 400))}` : jobUrl) + autoQ, fs.readFileSync(OUT), 'video/mp4');
} catch (e) {
  console.error(e);
  if (jobUrl) await send(`${jobUrl}&fail=1`, String(e.message || e).slice(0, 500), 'text/plain').catch(() => {});
  process.exit(1);
}
