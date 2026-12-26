// Conferência técnica e de enquadramento de um reel antes de ir para o cliente.
// Usado pelo /entregar (bot.mjs) e na linha de comando:  node enquadro.mjs video.mp4 [previa.jpg]
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

// assíncrono: o servidor tem pouca CPU e não pode parar de responder ao Telegram enquanto confere
const run = promisify(execFile);

export const W = 1080, H = 1920;
// Faixas (px em 1080x1920) onde texto e elementos importantes não podem ficar.
// Lados: celulares mais altos que 9:16 dão zoom no reel e cortam ~100 px de cada lado.
// Topo e base: ficam embaixo dos botões, do @ e da legenda do Instagram.
export const SAFE = { side: 110, cut: 100, top: 250, bottom: 420 };

export async function probe(file) {
  const j = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { timeout: 60e3 })).stdout);
  const v = j.streams.find((s) => s.codec_type === 'video');
  if (!v) throw new Error('o arquivo não tem vídeo');
  const [n, d] = v.avg_frame_rate.split('/').map(Number);
  const rot = Math.abs(Number(v.side_data_list?.find((s) => s.rotation != null)?.rotation ?? 0)) % 180 === 90;
  const [sn, sd] = (v.sample_aspect_ratio || '1:1').split(':').map(Number);
  const duration = Number(j.format.duration);
  return {
    width: rot ? v.height : v.width, height: rot ? v.width : v.height, square: !sn || !sd || sn === sd,
    fps: d ? n / d : 0, duration, codec: v.codec_name, pix: v.pix_fmt,
    mbps: (Number(v.bit_rate) || (Number(j.format.size) * 8) / duration) / 1e6, size: Number(j.format.size),
  };
}

/** errors impedem a entrega; warnings só avisam. */
export function check(i) {
  const errors = [], warnings = [];
  if (!i.square || Math.abs(i.width / i.height - W / H) > 0.005) errors.push(`proporção errada (${i.width}x${i.height}): o Instagram corta ou põe barras. Exporte em ${W}x${H}.`);
  else if (i.width < W) errors.push(`resolução baixa (${i.width}x${i.height}): o Telegram comprimiu ou o vídeo foi exportado assim. Mande como Arquivo ou por link, em ${W}x${H}.`);
  if (!['h264', 'hevc'].includes(i.codec) || !['yuv420p', 'yuvj420p'].includes(i.pix)) errors.push(`formato ${i.codec}/${i.pix} fora do padrão. Exporte em H.264 yuv420p.`);
  if (i.fps < 23 || i.fps > 60.5) errors.push(`${i.fps.toFixed(1)} quadros por segundo: o Instagram aceita de 23 a 60.`);
  if (i.duration < 3 || i.duration > 900) errors.push(`duração de ${i.duration.toFixed(1)}s: o Instagram aceita de 3s a 15 min.`);
  if (i.size > 300e6) errors.push('arquivo passa de 300 MB.');
  if (i.mbps < 5) warnings.push(`taxa de ${i.mbps.toFixed(1)} Mbps é baixa e pode perder nitidez. Se tiver uma versão maior, use /entregar com link.`);
  if (i.mbps > 25) warnings.push(`taxa de ${i.mbps.toFixed(1)} Mbps passa do máximo recomendado pelo Instagram (25).`);
  return { errors, warnings };
}

/** O Instagram exige o índice (moov) no começo do MP4. Reorganiza sem recomprimir. Devolve o caminho a usar. */
export async function faststart(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, h = Buffer.alloc(16);
    for (let pos = 0; pos + 16 <= size;) {
      fs.readSync(fd, h, 0, 16, pos);
      const type = h.toString('latin1', 4, 8);
      if (type === 'moov') return file;
      if (type === 'mdat') break;
      const n = h.readUInt32BE(0), len = n === 1 ? Number(h.readBigUInt64BE(8)) : n;
      if (len < 8) break;
      pos += len;
    }
  } finally { fs.closeSync(fd); }
  const out = file.replace(/\.mp4$/i, '') + '.fast.mp4';
  await run('ffmpeg', ['-y', '-v', 'error', '-i', file, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', out], { timeout: 180e3 });
  return out;
}

/** JPEG com 4 quadros e as faixas proibidas pintadas: vermelho = cortado no celular, amarelo = coberto pelo Instagram. */
export async function preview(file, out, duration) {
  const w = 360, k = w / W, px = (n) => Math.round(n * k), h = px(H);
  const box = (x, y, bw, bh, c) => `drawbox=x=${x}:y=${y}:w=${bw}:h=${bh}:color=${c}@0.45:t=fill`;
  const marks = [
    box(px(SAFE.cut), 0, w - 2 * px(SAFE.cut), px(SAFE.top), 'yellow'), box(px(SAFE.cut), h - px(SAFE.bottom), w - 2 * px(SAFE.cut), px(SAFE.bottom), 'yellow'),
    box(0, 0, px(SAFE.cut), h, 'red'), box(w - px(SAFE.cut), 0, px(SAFE.cut), h, 'red'),
  ].join(',');
  const at = [0.1, 0.35, 0.6, 0.95].map((p) => (p * duration).toFixed(2));
  const f = at.map((_, i) => `[${i}:v]scale=${w}:${h},setsar=1,${marks},pad=${w + 8}:${h}:4:0:white[v${i}]`).join(';');
  await run('ffmpeg', ['-y', '-v', 'error', // 1 thread e sem filtro de bloco: mais leve para o servidor grátis
    ...at.flatMap((t) => ['-threads', '1', '-skip_loop_filter', 'all', '-ss', t, '-i', file]), '-filter_complex', `${f};${at.map((_, i) => `[v${i}]`).join('')}hstack=${at.length}`, '-frames:v', '1', '-q:v', '4', out], { timeout: 180e3 });
  return out;
}

/** Confere um MP4 em memória: { buf (pronto para o Instagram), info, errors, warnings, sheet (JPEG ou null) } */
export async function inspect(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enq-'));
  try {
    const src = path.join(dir, 'in.mp4');
    fs.writeFileSync(src, buf);
    const info = await probe(src), res = check(info);
    if (res.errors.length) return { buf, info, ...res, sheet: null };
    const ok = await faststart(src);
    let sheet = null;
    try { sheet = fs.readFileSync(await preview(ok, path.join(dir, 'p.jpg'), info.duration)); }
    catch (e) { console.error('prévia de enquadramento', e.message); }
    return { buf: ok === src ? buf : fs.readFileSync(ok), info, ...res, sheet };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Medidas, duração e miniatura para o sendVideo. Acima de ~10 MB o Telegram não lê isso do arquivo:
 *  registra 320x320 sem miniatura, e o vídeo vertical aparece quadrado/esticado no celular do cliente. */
export async function telegramMeta(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tgm-'));
  try {
    const src = path.join(dir, 'in.mp4'), jpg = path.join(dir, 't.jpg');
    fs.writeFileSync(src, buf);
    const { width, height, duration } = await probe(src);
    let thumb = null;
    try {
      await run('ffmpeg', ['-y', '-v', 'error', '-threads', '1', '-ss', String(Math.min(1, duration / 2)), '-i', src, '-frames:v', '1', '-vf', 'scale=320:320:force_original_aspect_ratio=decrease,setsar=1', '-q:v', '5', jpg], { timeout: 60e3 });
      thumb = fs.readFileSync(jpg);
    } catch (e) { console.error('miniatura', e.message); }
    return { width, height, duration: Math.round(duration), thumb };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, out] = process.argv.slice(2);
  const info = await probe(file), res = check(info);
  console.log(info, res);
  if (out) console.log(await preview(file, out, info.duration));
  process.exit(res.errors.length ? 1 : 0);
}
