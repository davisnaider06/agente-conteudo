// Render de carrossel. Uso: node render-carousel.mjs content/opus-001.json
// Marcação aceita nos textos:
//   <em>palavra</em>    -> círculo desenhado à mão em volta
//   <u>trecho</u>       -> sublinhado rabiscado
//   <mark>trecho</mark> -> marca-texto irregular
//   <b>trecho</b>       -> negrito em branco
// Campo opcional por slide: "note" -> anotação manuscrita com seta
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { brandDir, OUT } from './paths.mjs';

export async function renderCarousel(specPath) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const bDir = brandDir(spec.brand);
  const b = JSON.parse(fs.readFileSync(path.join(bDir, 'brand.json'), 'utf8'));
  const c = b.colors, f = b.fonts;
  // marcas cadastradas pelo site podem não ter logo ainda: usa o nome em texto
  const logo = b.logo?.white ? pathToFileURL(path.join(bDir, b.logo.white)).href : null;
  const symbol = b.logo?.symbol_white ? pathToFileURL(path.join(bDir, b.logo.symbol_white)).href : null;
  const logoHtml = logo ? `<img class="logo" src="${logo}">` : `<span class="logotext">${b.name}</span>`;
  const total = spec.slides.length;

  // Semente determinística por slide para os rabiscos variarem sem ficar aleatórios a cada render
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const j = (n) => (rnd() - 0.5) * n;

  const circle = () => `<svg class="scribble-circle" viewBox="0 0 200 80" preserveAspectRatio="none"><path d="M ${12 + j(6)} ${44 + j(6)} C ${10 + j(8)} ${12 + j(6)}, ${180 + j(10)} ${4 + j(6)}, ${192 + j(6)} ${38 + j(6)} S ${110 + j(10)} ${82 + j(4)}, ${30 + j(8)} ${70 + j(6)} S ${6 + j(6)} ${30 + j(8)}, ${58 + j(10)} ${10 + j(4)}"/></svg>`;
  const underline = () => `<svg class="scribble-line" viewBox="0 0 300 20" preserveAspectRatio="none"><path d="M 2 ${12 + j(4)} Q 80 ${4 + j(6)}, 150 ${11 + j(4)} T 298 ${8 + j(5)}"/><path d="M 20 ${16 + j(3)} Q 140 ${10 + j(4)}, 285 ${14 + j(4)}" opacity=".6"/></svg>`;
  const arrow = (dir) => dir === 'down'
    ? `<svg class="arrow-hand" viewBox="0 0 120 140"><path d="M 20 10 C ${70 + j(10)} ${20 + j(8)}, ${90 + j(8)} ${70 + j(8)}, 62 128"/><path d="M 40 112 L 62 130 L ${78 + j(4)} 104"/></svg>`
    : `<svg class="arrow-hand" viewBox="0 0 140 120"><path d="M 130 20 C ${80 + j(10)} ${10 + j(8)}, ${30 + j(8)} ${40 + j(8)}, 14 100"/><path d="M 8 74 L 14 102 L ${40 + j(4)} 90"/></svg>`;

  const decorate = (html) => html
    .replace(/<em>(.*?)<\/em>/g, (_, t) => `<span class="circled">${t}${circle()}</span>`)
    .replace(/<u>(.*?)<\/u>/g, (_, t) => `<span class="underlined">${t}${underline()}</span>`)
    .replace(/<mark>(.*?)<\/mark>/g, (_, t) => `<span class="marker" style="--r:${j(1.6).toFixed(2)}deg">${t}</span>`);

  const note = (s, pos) => s.note
    ? `<div class="note note-${pos}" style="--r:${(-4 + j(4)).toFixed(1)}deg"><span>${s.note}</span>${arrow(pos === 'top' ? 'down' : 'left')}</div>`
    : '';

  const footer = (i) => `
    <div class="foot">
      ${logoHtml}
      <span class="mono page">${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
      ${i < total - 1 ? `<span class="hand next">arrasta →</span>` : `<span class="mono handle">${b.handle || ''}</span>`}
    </div>`;

  const slide = (s, i) => {
    seed = 7 + i * 13;
    const t = decorate(s.title || '');
    const body = decorate(s.body || '');
    const inner = {
      cover: `
        <div class="glow"></div>
        ${symbol ? `<img class="bigsymbol" src="${symbol}">` : ''}
        <div class="mono tag chip" style="--r:${j(3).toFixed(1)}deg"><i class="dot"></i>${s.tag}</div>
        <h1 class="cover-title">${t}</h1>
        <p class="cover-sub">${decorate(s.subtitle || '')}</p>
        ${note(s, 'top')}`,
      text: `
        <div class="mono tag">${s.tag}</div>
        <h2>${t}</h2>
        <p class="body">${body}</p>
        ${note(s, 'side')}`,
      point: `
        <div class="mono tag">${s.tag}</div>
        <div class="num">${s.num}<i class="dot big"></i></div>
        <h2>${t}</h2>
        <p class="body">${body}</p>
        ${note(s, 'side')}`,
      cta: `
        <div class="glow"></div>
        <div class="mono tag">${s.tag}</div>
        <h2 class="cta-title">${t}</h2>
        <div class="cta-box" style="--r:${(-1.2 + j(1)).toFixed(1)}deg">
          <i class="tape t1"></i><i class="tape t2"></i>
          <p class="body">${body}</p>
        </div>
        ${note(s, 'side')}
        <div class="mono tagline">${b.tagline || ''}</div>`
    }[s.type];
    return `<section class="slide ${s.type}" id="s${i}"><div class="grid"></div>${inner}${footer(i)}<div class="grain"></div></section>`;
  };

  const gf = (n, w) => `family=${n.replace(/ /g, '+')}:wght@${w}`;
  const hand = b.fonts.hand || 'Caveat';
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?${gf(f.display, '400;500;700')}&${gf(f.body, '400;500;700')}&${gf(f.mono, '400;500')}&${gf(hand, '500;700')}&display=block" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#000}
.slide{width:1080px;height:1350px;position:relative;overflow:hidden;background:${c.bg};color:${c.light};
  font-family:'${f.body}';padding:110px 96px 210px;display:flex;flex-direction:column;justify-content:center}
.cover{justify-content:flex-end}
.grid{position:absolute;inset:0;background-image:linear-gradient(${c.surface} 1px,transparent 1px),linear-gradient(90deg,${c.surface} 1px,transparent 1px);
  background-size:90px 90px;opacity:.45;mask-image:radial-gradient(ellipse at 70% 30%,#000 10%,transparent 75%)}
.grain{position:absolute;inset:0;pointer-events:none;opacity:.10;mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
.glow{position:absolute;width:900px;height:900px;right:-300px;top:-250px;border-radius:50%;
  background:radial-gradient(circle,${c.accent}2e 0%,transparent 65%)}
.slide>*{position:relative}
.mono{font-family:'${f.mono}';letter-spacing:.12em;text-transform:uppercase}
.hand{font-family:'${hand}';font-weight:700}
.tag{color:${c.accent};font-size:24px;margin-bottom:44px;display:flex;align-items:center;gap:16px}
.chip{align-self:flex-start;border:1.5px solid ${c.accent}88;border-radius:40px;padding:10px 22px;transform:rotate(var(--r))}
.dot{display:inline-block;width:16px;height:16px;border-radius:50%;background:${c.accent};box-shadow:0 0 24px ${c.accent}}
.dot.big{width:22px;height:22px;margin-left:10px;vertical-align:top}
h1,h2{font-family:'${f.display}';font-weight:700;letter-spacing:-.02em;line-height:1.04}
.cover-title{font-size:104px;margin-bottom:40px}
.cover-sub{font-size:40px;color:${c.muted};line-height:1.35;max-width:840px}
.cover-sub b,.body b{color:${c.light};font-weight:700}
.bigsymbol{position:absolute!important;right:-60px;top:120px;height:430px;opacity:.09;mix-blend-mode:screen}
h2{font-size:74px;margin-bottom:44px}
.body{font-size:38px;line-height:1.5;color:${c.muted}}
.num{font-family:'${f.display}';font-weight:700;font-size:200px;line-height:1;color:transparent;
  -webkit-text-stroke:2px ${c.accent};margin-bottom:24px}
.cta-title{font-size:82px}
.cta-box{border:1.5px solid ${c.accent}66;background:${c.surface};border-radius:6px;padding:52px 52px 46px;margin-top:20px;transform:rotate(var(--r))}
.cta-box b{color:${c.accent}!important}
.tape{position:absolute;width:150px;height:42px;background:${c.light}26;backdrop-filter:blur(1px);
  border-left:2px dashed ${c.light}22;border-right:2px dashed ${c.light}22}
.t1{top:-20px;left:40px;transform:rotate(-6deg)}
.t2{bottom:-18px;right:50px;transform:rotate(4deg)}
.tagline{color:${c.muted};font-size:22px;margin-top:64px}
/* toques à mão */
.circled{position:relative;display:inline-block;color:${c.accent};margin:0 .12em}
.scribble-circle{position:absolute;left:-5%;top:-12%;width:110%;height:128%;overflow:visible}
.scribble-circle path,.scribble-line path,.arrow-hand path{fill:none;stroke:${c.accent};stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.underlined{position:relative;display:inline-block;color:${c.light}}
.scribble-line{position:absolute;left:-2%;bottom:-14px;width:104%;height:22px;overflow:visible}
.marker{color:${c.bg};font-weight:700;padding:0 8px;margin:0 -4px;display:inline;
  background:linear-gradient(100deg,${c.accent}00 0%,${c.accent}e6 3%,${c.accent} 50%,${c.accent}d9 96%,${c.accent}00 100%);
  border-radius:3px 12px 4px 10px;transform:rotate(var(--r));box-decoration-break:clone;-webkit-box-decoration-break:clone}
.note{position:absolute!important;font-family:'${hand}';font-weight:700;color:${c.accent};font-size:46px;line-height:1.05;transform:rotate(var(--r));max-width:360px}
.note-top{right:96px;top:150px;text-align:right}
.note-top .arrow-hand{width:90px;height:110px;display:block;margin:10px 30px 0 auto}
.note-side{right:84px;top:118px;text-align:right}
.note-side .arrow-hand{width:110px;height:90px;display:block;margin:6px 0 0 auto;transform:scaleY(-1) rotate(20deg)}
.foot{position:absolute!important;left:96px;right:96px;bottom:70px;display:flex;align-items:center;justify-content:space-between;
  border-top:1px solid ${c.surface};padding-top:34px}
.logo{height:34px;mix-blend-mode:screen}
.logotext{font-family:'${f.display}';font-weight:700;font-size:26px;letter-spacing:.18em;text-transform:uppercase}
.page,.handle{color:${c.muted};font-size:20px}
.next{color:${c.accent};font-size:40px;transform:rotate(-3deg)}
</style></head><body>${spec.slides.map(slide).join('')}</body></html>`;

  const outDir = path.join(OUT, spec.brand, spec.id);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'preview.html'), html);

  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] }
    : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  await page.goto(pathToFileURL(path.join(outDir, 'preview.html')).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const files = [];
  for (let i = 0; i < total; i++) {
    const file = path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.png`);
    await page.locator(`#s${i}`).screenshot({ path: file });
    files.push(file);
  }
  await browser.close();
  return { outDir, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await renderCarousel(process.argv[2]);
  console.log('OK ->', r.outDir);
}
