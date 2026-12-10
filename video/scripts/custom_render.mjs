// Renderiza uma composição sob medida a partir de public/props.json.
// Uso: node scripts/custom_render.mjs <CompId> <public/> <saida.mp4> [frames: "0,30,60" só gera PNGs]
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [id, pub, out, frames] = process.argv.slice(2);
const inputProps = JSON.parse(fs.readFileSync(path.join(pub, 'props.json'), 'utf8'));
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src', 'index.jsx'), publicDir: path.resolve(pub) });
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;
const composition = await selectComposition({ serveUrl, id, inputProps, browserExecutable });
if (frames) {
  fs.mkdirSync(out, { recursive: true });
  for (const f of frames.split(',').map(Number)) await renderStill({ composition, serveUrl, inputProps, frame: f, output: path.join(out, `f${String(f).padStart(4, '0')}.png`), browserExecutable, chromiumOptions: { gl: 'swangle' } });
} else {
  let last = -1;
  await renderMedia({ composition, serveUrl, codec: 'h264', audioCodec: 'aac', crf: 20, pixelFormat: 'yuv420p', outputLocation: out, inputProps, browserExecutable, chromiumOptions: { gl: 'swangle' },
    // 1 aba: com várias abas o Chrome soltava quadros quebrados (card cortado, legenda sumida) nas cenas 3D
    concurrency: Number(process.env.CONCURRENCY || 1),
    onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p !== last) { last = p; console.log(`${p * 10}%`); } } });
}
console.log('ok', composition.durationInFrames, 'frames');
