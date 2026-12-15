// Kit do estilo "Estela" (vídeo OPUS-NEX-ESTELA-01 do sócio, 15/12): o cliente Insert pediu os motions NESSE estilo.
// O que a referência faz e este kit reproduz:
//  - fundo quase preto com tom petróleo, grade de linhas em perspectiva bem fraca, bokeh ciano flutuando e poeira;
//  - moldura HUD fixa: cantos, "MARCA // SYS" e "● REC" no topo, timecode e "9:16 / 30FPS" embaixo (mono espaçada);
//  - texto em 3 níveis: linha fina (Jakarta 300) branca, linha forte (800) ciano com brilho, linha média branca;
//    palavra a palavra saindo do blur; depois o bloco aproxima devagar e a linha forte aperta o espaçamento;
//  - um elemento HUD por fala (status mono, contador, cronômetro com dígitos embaralhando, esfera com anéis tracejados,
//    balões de conversa em vidro, gráfico de barras 3D com a última barra ciano);
//  - troca de fala = câmera: o bloco antigo sai girando em 3D para perto da lente com blur, um clarão ciano desfocado
//    passa no meio e o novo entra do blur com separação RGB rápida.
// Tudo é contínuo (deriva lenta sempre): lição do insert-ad v2, nada de "para e anda".
import {
  AbsoluteFill, Img, OffthreadVideo, interpolate, random, spring, staticFile, Easing, continueRender, delayRender,
} from 'remotion';
import { useEffect, useState } from 'react';

export const W = 1080, H = 1920;
export const C = { bg: '#02070C', cy: '#3FD2F5', cy2: '#9BEBFF', ink: '#F3F7FA', mut: '#8A9AA6', dim: '#4D5D68', glass: '#0B1820' };
export const SANS = 'Plus Jakarta Sans', MONO = 'JetBrains Mono';
export const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
export const sp = (f, at, fps, cfg = { damping: 18, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
export const glow = (c = C.cy, r = 26) => `0 0 ${r * 0.35}px ${c}cc, 0 0 ${r}px ${c}88, 0 0 ${r * 2.4}px ${c}44`;
export const monoS = (size = 24, color = C.mut, ls = 7) => ({ fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Fontes: Google Fonts quando há rede (Actions); no render local valem as instaladas em ~/.fonts. */
export function useEstelaFonts() {
  const [h] = useState(() => delayRender('fonts-estela'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=block';
    const done = () => continueRender(h);
    const t = setTimeout(done, 6000);
    l.onload = () => Promise.all([document.fonts.load(`800 80px "${SANS}"`), document.fonts.load(`300 80px "${SANS}"`), document.fonts.load(`500 30px "${MONO}"`)]).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); Promise.all([document.fonts.load(`800 80px "${SANS}"`), document.fonts.load(`500 30px "${MONO}"`)]).finally(done); };
    document.head.appendChild(l);
  }, []);
}

/** Quadro (relativo à cena) em que a palavra começando com `w` é dita. fb = segundos se não achar. */
export const cueAt = (scene, t0, fps, w, n = 0, fb = 0) => {
  const ws = scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : scene.start + fb) - t0) * fps);
};

// ---------- fundo ----------
/** Fundo fixo: grade em perspectiva fraca + bokeh + poeira, tudo derivando devagar. */
export function Backdrop({ frame }) {
  const bokeh = Array.from({ length: 16 }, (_, i) => ({
    x: random(`bx${i}`) * W, y: random(`by${i}`) * H, r: 40 + random(`br${i}`) * 90, o: 0.05 + random(`bo${i}`) * 0.09, s: 0.15 + random(`bs${i}`) * 0.35,
  }));
  const dust = Array.from({ length: 90 }, (_, i) => ({ x: random(`dx${i}`) * W, y: random(`dy${i}`) * H, o: 0.15 + random(`do${i}`) * 0.4, s: 0.2 + random(`ds${i}`) }));
  const gx = Math.sin(frame / 160) * 30, gy = Math.cos(frame / 200) * 20;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 48%, #0A2530aa 0%, #02070C00 70%)' }} />
      {/* grade em perspectiva: linhas saindo de pontos de fuga fora da tela */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.55 }}>
        {[-900, -350, 250, 850, 1500, 2100].map((x, i) => <line key={`a${i}`} x1={x + gx} y1={-200} x2={W / 2 + (x - W / 2) * 2.6 + gx} y2={H + 200} stroke="#3FD2F5" strokeOpacity="0.09" strokeWidth="1.5" />)}
        {[-300, 400, 1100].map((x, i) => <line key={`b${i}`} x1={x - gx} y1={H + 100} x2={W - x * 0.7 - gx} y2={-300} stroke="#3FD2F5" strokeOpacity="0.07" strokeWidth="1.5" />)}
        {[170, 480, 1450, 1760].map((y, i) => <line key={`h${i}`} x1={0} y1={y + gy} x2={W} y2={y + gy * 0.4} stroke="#3FD2F5" strokeOpacity="0.06" strokeWidth="1.5" />)}
      </svg>
      {bokeh.map((b, i) => (
        <div key={i} style={{ position: 'absolute', left: (b.x + frame * b.s * 0.6) % (W + 200) - 100, top: (b.y - frame * b.s) % H < 0 ? (b.y - frame * b.s) % H + H : (b.y - frame * b.s) % H,
          width: b.r, height: b.r, borderRadius: '50%', background: `radial-gradient(circle, ${C.cy}55 0%, ${C.cy}00 70%)`, opacity: b.o * 4 }} />
      ))}
      {dust.map((d, i) => (
        <div key={`d${i}`} style={{ position: 'absolute', left: d.x + Math.sin(frame / 50 + i) * 6, top: (d.y - frame * d.s + H * 4) % H, width: 3, height: 3, borderRadius: 2, background: C.cy2, opacity: d.o * (0.6 + 0.4 * Math.sin(frame / 13 + i)) }} />
      ))}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 85% 75% at 50% 50%, #0000 55%, #000c 100%)' }} />
    </AbsoluteFill>
  );
}

/** Moldura HUD fixa (igual à referência, com a marca do cliente). */
export function HudFrame({ frame, fps, brand = 'INSERT', glitch = 0 }) {
  const ff = frame % fps, s = Math.floor(frame / fps);
  const tc = `00:00:${String(s).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
  const br = (pos, bt, bl) => <div style={{ position: 'absolute', width: 60, height: 60, ...pos, borderTop: bt ? `2px solid ${C.cy}55` : 'none', borderBottom: !bt ? `2px solid ${C.cy}55` : 'none', borderLeft: bl ? `2px solid ${C.cy}55` : 'none', borderRight: !bl ? `2px solid ${C.cy}55` : 'none' }} />;
  const gx = glitch ? (random(`hg${frame}`) - 0.5) * 16 * glitch : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', transform: `translateX(${gx}px)` }}>
      {br({ left: 60, top: 52 }, true, true)}{br({ right: 60, top: 52 }, true, false)}
      {br({ left: 60, bottom: 52 }, false, true)}{br({ right: 60, bottom: 52 }, false, false)}
      <div style={{ position: 'absolute', left: 130, top: 80, ...monoS(22, C.mut, 6) }}>{brand} // SYS</div>
      <div style={{ position: 'absolute', right: 130, top: 80, display: 'flex', alignItems: 'center', gap: 14, ...monoS(22, C.cy, 5) }}>
        <div style={{ width: 11, height: 11, borderRadius: 6, background: C.cy, opacity: Math.floor(frame / 15) % 2 ? 0.35 : 1, boxShadow: glow(C.cy, 10) }} />REC
      </div>
      <div style={{ position: 'absolute', left: 130, bottom: 82, ...monoS(22, C.dim, 4) }}>{tc}</div>
      <div style={{ position: 'absolute', right: 130, bottom: 82, ...monoS(22, C.dim, 4) }}>9:16 / {fps}FPS</div>
    </AbsoluteFill>
  );
}

// ---------- texto ----------
/**
 * Bloco de texto da referência. lines: [{ t, kind: 'light'|'bold'|'med', at? }] (at = quadro em que a linha começa).
 * Cada palavra sai do blur (4 quadros entre palavras). Depois, aproximação lenta e a linha 'bold' aperta o espaçamento.
 */
export function TextBlock({ f, lines, top = 780, size = 1, align = 'center', start = 0, tighten = true }) {
  let k = 0;
  const push = 1 + Math.max(0, f - start) * 0.0006;
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top, textAlign: align, transform: `scale(${push})`, transformOrigin: '50% 50%' }}>
      {lines.map((ln, li) => {
        const at0 = ln.at ?? start + k * 4;
        // tamanhos da referência (linha forte ocupa ~90% da largura); encolhe a linha se não couber em 950px
        const [base, kw] = ln.kind === 'bold' ? [146, 0.6] : ln.kind === 'med' ? [84, 0.53] : [98, 0.47];
        const fs = Math.min(base * size, 950 / (ln.t.length * kw));
        const st = ln.kind === 'bold'
          ? { fontWeight: 800, fontSize: fs, color: C.cy, textShadow: glow(C.cy, 30), letterSpacing: -2 }
          : ln.kind === 'med' ? { fontWeight: 600, fontSize: fs, color: C.ink, letterSpacing: -1 }
            : { fontWeight: 300, fontSize: fs, color: C.ink, letterSpacing: -2 };
        const words = ln.t.split(' ');
        const tight = ln.kind === 'bold' && tighten ? lin(f, at0 + words.length * 4 + 25, at0 + words.length * 4 + 70) : 0;
        const out = (
          <div key={li} style={{ fontFamily: SANS, lineHeight: 1.12, whiteSpace: 'nowrap', ...st }}>
            {words.map((w, wi) => {
              const a = lin(f, at0 + wi * 4, at0 + wi * 4 + 12);
              return (
                <span key={wi} style={{ display: 'inline-block', opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 16}px)` : undefined,
                  transform: `translateY(${(1 - a) * 18}px) scale(${1 + (1 - a) * 0.08})`, marginRight: wi < words.length - 1 ? `${0.26 - tight * 0.1}em` : 0 }}>{w}</span>
              );
            })}
          </div>
        );
        k += words.length;
        return out;
      })}
    </div>
  );
}

/** Linha de status mono (ex.: "03:49 AM · MODO OFFLINE"). */
export function Status({ f, at = 0, text, top = 300, color = C.cy, size = 24 }) {
  const a = lin(f, at, at + 14);
  const n = Math.floor(interpolate(f, [at, at + 18], [0, text.length], cl));
  return <div style={{ position: 'absolute', left: 0, right: 0, top, textAlign: 'center', opacity: a, ...monoS(size, color, 8) }}>{text.slice(0, n)}<span style={{ opacity: n < text.length ? 1 : 0 }}>_</span></div>;
}

/** Contador na base: "● 25 MENSAGENS SEM RESPOSTA" com o número subindo. */
export function Counter({ f, at = 0, from = 0, to = 100, over = 60, label, top = 1430, fmt = (v) => v.toLocaleString('pt-BR') }) {
  const a = lin(f, at, at + 12);
  const v = Math.round(interpolate(f, [at, at + over], [from, to], { ...cl, easing: Easing.out(Easing.quad) }));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 18, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 10}px)` : undefined }}>
      <div style={{ width: 12, height: 12, borderRadius: 6, background: C.cy, boxShadow: glow(C.cy, 10) }} />
      <span style={{ ...monoS(32, C.ink, 7), fontWeight: 700 }}>{fmt(v)}</span>
      <span style={monoS(30, C.mut, 7)}>{label}</span>
    </div>
  );
}

/** Cronômetro "TEMPO DE ESPERA": dígitos mono grandes, os finais embaralham, barra fina embaixo. */
export function Timer({ f, at = 0, label, from = 0, to = 100, over = 90, top = 330, fmt, scramble = 2, size = 130 }) {
  const a = lin(f, at, at + 14);
  const v = interpolate(f, [at, at + over], [from, to], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const s = fmt(v);
  const moving = f > at && f < at + over;
  const chars = s.split('').map((ch, i) => (moving && /\d/.test(ch) && i >= s.length - scramble ? String(Math.floor(random(`t${f}-${i}`) * 10)) : ch));
  const prog = interpolate(f, [at, at + over], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, textAlign: 'center', opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 12}px)` : undefined }}>
      <div style={{ ...monoS(24, C.ink, 10), marginBottom: 18 }}>{label}</div>
      <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: size, color: C.cy, textShadow: glow(C.cy, 22), letterSpacing: 4, lineHeight: 1 }}>
        {chars.map((c, i) => <span key={i} style={{ opacity: moving && i >= s.length - scramble && /\d/.test(c) ? 0.75 : 1 }}>{c}</span>)}
      </div>
      <div style={{ position: 'relative', width: 560, height: 3, margin: '26px auto 0', background: `${C.cy}22` }}>
        <div style={{ position: 'absolute', left: 0, top: 0, height: 3, width: `${prog * 100}%`, background: C.cy, boxShadow: glow(C.cy, 8) }} />
      </div>
    </div>
  );
}

/** Esfera de pontos com anéis tracejados girando (o "Conheça a Estela AI"). children vai no centro. */
export function OrbitSphere({ f, at = 0, r = 330, cy = 1010, children }) {
  const a = lin(f, at, at + 24);
  const rot = f * 0.012;
  const pts = [];
  const n = 260, g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, rr = Math.sqrt(1 - y * y), th = g * i;
    const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
    const x2 = x * Math.cos(rot) - z * Math.sin(rot), z2 = x * Math.sin(rot) + z * Math.cos(rot);
    pts.push([x2, y, z2]);
  }
  const ring = (rx, ry, rotz, dash, w, op, spd, k) => (
    <ellipse key={k} cx={0} cy={0} rx={rx} ry={ry} fill="none" stroke={C.cy} strokeWidth={w} strokeOpacity={op} strokeDasharray={dash}
      strokeDashoffset={-f * spd} transform={`rotate(${rotz})`} />
  );
  const R = r * (0.85 + a * 0.15);
  return (
    <div style={{ position: 'absolute', left: W / 2 - r * 1.5, top: cy - r * 1.5, width: r * 3, height: r * 3, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 18}px)` : undefined }}>
      <svg width={r * 3} height={r * 3} viewBox={`${-r * 1.5} ${-r * 1.5} ${r * 3} ${r * 3}`} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs><radialGradient id="orbcore"><stop offset="0%" stopColor={C.cy} stopOpacity="0.16" /><stop offset="100%" stopColor={C.cy} stopOpacity="0" /></radialGradient></defs>
        <circle r={R * 1.05} fill="url(#orbcore)" />
        {pts.map(([x, y, z], i) => <circle key={i} cx={x * R * 0.92} cy={y * R * 0.92} r={1.2 + (z + 1) * 1.1} fill={C.cy2} opacity={0.08 + (z + 1) * 0.16} />)}
        {ring(R * 1.18, R * 1.18, 0, '18 14', 4, 0.75, 0.6, 'r1')}
        {ring(R * 1.32, R * 0.62, -18 + Math.sin(f / 60) * 4, '10 12', 3.5, 0.6, -0.9, 'r2')}
        {ring(R * 1.05, R * 1.05, 0, '3 9', 2, 0.35, -0.4, 'r3')}
        {ring(R * 1.42, R * 1.36, 8, '60 30 8 30', 2, 0.28, 0.3, 'r4')}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

/** Balão de conversa em vidro (a referência usa 2: pergunta cinza e resposta com borda ciano). */
export function Bubble({ f, at = 0, text, x, y, w = 620, side = 'in', typing = 14 }) {
  const a = sp(f, at, 30, { damping: 16, mass: 0.6 });
  const shown = f >= at + typing;
  const accent = side === 'out';
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, opacity: Math.min(1, a * 1.4), transform: `translateY(${(1 - a) * 40}px) scale(${0.92 + a * 0.08})`, transformOrigin: accent ? '0% 0%' : '100% 0%',
      filter: a < 0.9 ? `blur(${(1 - a) * 10}px)` : undefined }}>
      <div style={{ padding: '26px 34px', borderRadius: 16, background: accent ? '#0B2230e6' : '#1A2026e6', border: `1.5px solid ${accent ? `${C.cy}66` : '#ffffff1f'}`,
        boxShadow: accent ? `0 0 40px ${C.cy}22, 0 20px 50px #0009` : '0 20px 50px #0009', fontFamily: SANS, fontWeight: 400, fontSize: 44, lineHeight: 1.3, color: C.ink }}>
        {shown ? text : (
          <div style={{ display: 'flex', gap: 12, padding: '10px 0' }}>
            {[0, 1, 2].map((i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 7, background: accent ? C.cy : C.mut, opacity: 0.4 + 0.6 * Math.abs(Math.sin((f - at) / 4 + i)) }} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/** Gráfico de barras 3D (caixas extrudadas cinza, a última ciano), girando devagar em perspectiva. */
export function Bars3D({ f, at = 0, values, top = 300, label, pct, pctFrom = 0 }) {
  const a = lin(f, at, at + 18);
  const BW = 74, GAP = 22, D = 46, MAXH = 380;
  const ry = -24 + Math.sin(f / 70) * 6 + (1 - a) * 30, rx = -8;
  const p = Math.round(interpolate(f, [at + 10, at + 70], [pctFrom, pct], { ...cl, easing: Easing.out(Easing.cubic) }));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, height: MAXH + 160, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 14}px)` : undefined }}>
      <div style={{ position: 'absolute', left: '50%', top: 0, perspective: 1400 }}>
        <div style={{ position: 'relative', transformStyle: 'preserve-3d', transform: `translateX(${-(values.length * (BW + GAP)) / 2}px) rotateX(${rx}deg) rotateY(${ry}deg)` }}>
          {values.map((v, i) => {
            const last = i === values.length - 1;
            const g = sp(f, at + 6 + i * 4, 30, { damping: 14, mass: 0.8 });
            const h = Math.max(4, v * MAXH * g);
            const face = last ? `linear-gradient(180deg, ${C.cy} 0%, #1A8FB0 100%)` : 'linear-gradient(180deg, #5A6168 0%, #2A2F34 100%)';
            const side = last ? '#137894' : '#22272B', topc = last ? C.cy2 : '#6E767D';
            return (
              <div key={i} style={{ position: 'absolute', left: i * (BW + GAP), top: MAXH - h, width: BW, height: h, transformStyle: 'preserve-3d' }}>
                <div style={{ position: 'absolute', inset: 0, background: face, transform: `translateZ(${D / 2}px)`, boxShadow: last ? `0 0 40px ${C.cy}88` : undefined, border: '1px solid #ffffff14' }} />
                <div style={{ position: 'absolute', top: 0, left: BW - D / 2, width: D, height: h, background: side, transform: 'rotateY(90deg)' }} />
                <div style={{ position: 'absolute', top: -D / 2, left: 0, width: BW, height: D, background: topc, transform: 'rotateX(90deg)' }} />
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: MAXH + 70, textAlign: 'center', ...monoS(32, C.ink, 9) }}>
        {label} <span style={{ color: C.cy, fontWeight: 700, textShadow: glow(C.cy, 12) }}>+{p}%</span>
      </div>
    </div>
  );
}

/** Painel de vídeo/imagem em vidro com cantos HUD e rótulo mono (para o material real do cliente). */
export function GlassMedia({ f, at = 0, src, img, x = 110, y = 300, w = 860, h = 484, label, children, startFrom = 0 }) {
  const a = lin(f, at, at + 18);
  const ry = Math.sin(f / 55) * 5 - 4 + (1 - a) * 25, rx = 5 + Math.cos(f / 70) * 2;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, perspective: 1600, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 16}px)` : undefined }}>
      <div style={{ position: 'absolute', inset: 0, transform: `rotateX(${rx}deg) rotateY(${ry}deg) scale(${1 + f * 0.0005})`, borderRadius: 14, overflow: 'hidden', border: `1.5px solid ${C.cy}55`, boxShadow: `0 0 50px ${C.cy}22, 0 40px 90px #000c` }}>
        {src ? <OffthreadVideo src={staticFile(src)} startFrom={startFrom} muted style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(0.85) contrast(1.05)' }} /> : null}
        {img ? <Img src={staticFile(img)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        <AbsoluteFill style={{ background: `linear-gradient(180deg, #02070C33 0%, #0000 30%, #02070C99 100%)` }} />
        <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, #0000 0px, #0000 3px, #00000022 4px)' }} />
        {children}
      </div>
      {label ? <div style={{ position: 'absolute', left: 6, top: -48, ...monoS(22, C.cy, 7) }}>{label}</div> : null}
    </div>
  );
}

// ---------- câmera / transições ----------
/** Envolve uma fala: entra do blur com RGB e sai girando em 3D para a lente com blur (como na referência). */
export function Cam({ f, len, children, enter = 12, exit = 10, dir = 1, first = false }) {
  const kin = first ? 1 : lin(f, 0, enter);
  const kout = lin(f, len - exit, len, Easing.in(Easing.cubic));
  const sc = (0.9 + kin * 0.1) * (1 + kout * 0.35);
  const ry = (1 - kin) * -14 * dir + kout * 22 * dir, rx = (1 - kin) * 6 - kout * 8;
  const bl = (1 - kin) * 22 + kout * 30;
  const rgb = !first && f < enter + 4 ? interpolate(f, [0, enter + 4], [12, 0], cl) : kout * 10;
  return (
    <AbsoluteFill style={{ perspective: 1800 }}>
      <AbsoluteFill style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`, opacity: Math.min(kin * 1.3, 1 - kout * 0.85),
        filter: [bl > 0.5 ? `blur(${bl}px)` : '', rgb > 0.5 ? `drop-shadow(${rgb}px 0 0 #ff2a6d99) drop-shadow(${-rgb}px 0 0 #2af5ff99)` : ''].join(' ').trim() || undefined }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** Clarão ciano desfocado no meio da troca (o "borrão de luz" entre as falas da referência). */
export function Bloom({ k }) {
  if (k <= 0.01) return null;
  return <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, #CFF6FFcc 0%, ${C.cy}55 22%, #0000 55%)`, opacity: k * 0.75, transform: `scale(${0.8 + k * 0.5})` }} />;
}
