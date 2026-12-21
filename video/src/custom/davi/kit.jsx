// Kit dos motions do perfil pessoal @davisnaider.ai (dez/2026). Marca: brands/davisnaider-ai (preto e branco,
// Space Grotesk + DM Sans + IBM Plex Mono). Sinal vermelho só para erro/reprovado.
// ÁREA SEGURA do Reels (Davi 20/12 + print iPhone 21/12): iPhone corta ~100px de cada lado; ícones em x>830 de y 1030 a 1670; perfil/legenda y>1500. Cenas encolhidas no Shell p/ x 120..850; legenda x 130..830.
// Conteúdo das cenas: y 270..1180. Legenda: y 1215..1460. Tudo centralizado em x 60..950 (centro 505).
import { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random } from 'remotion';
import { Sfx, norm } from '../lib.jsx';

export { Sfx, norm };
export const C = { bg: '#0C0D0F', surf: '#1A1C20', surf2: '#24272C', mut: '#929292', ink: '#F4F4F4', line: '#3A3D44', red: '#FF3B30', ok: '#F4F4F4' };
export const DISPLAY = 'Space Grotesk', BODY = 'DM Sans', MONO = 'IBM Plex Mono';
export const W = 1080, H = 1920, CX = 505; // centro da área segura (x 60..950)
export const SAFE = { top: 270, bottom: 1180, left: 60, right: 950 };
export const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
export const sp = (f, at, fps, cfg = { damping: 15, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
export const mono = (size = 24, color = C.mut, ls = 5) => ({ fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
export const disp = (size = 120, color = C.ink, w = 700) => ({ fontFamily: DISPLAY, fontWeight: w, fontSize: size, lineHeight: 0.95, letterSpacing: -size * 0.035, color });

export function useDaviFonts() {
  const [h] = useState(() => delayRender('fonts-davi'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&family=DM+Sans:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500;600&display=block';
    const done = () => continueRender(h);
    const t = setTimeout(done, 9000);
    l.onload = () => Promise.all([document.fonts.load(`700 80px "${DISPLAY}"`), document.fonts.load(`500 30px "${MONO}"`), document.fonts.load(`500 30px "${BODY}"`)]).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); done(); };
    document.head.appendChild(l);
  }, []);
}

/** quadro (relativo ao início da cena na tela) em que a palavra é dita */
export const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};

/** Rótulo de topo da cena (dentro da área segura). */
export const Label = ({ f, fps, children, at = 0, y = 290 }) => {
  const a = sp(f, at, fps);
  return (
    <div style={{ position: 'absolute', left: 60, top: y, display: 'flex', alignItems: 'center', gap: 14, opacity: a, transform: `translateX(${(1 - a) * -40}px)` }}>
      <div style={{ width: 12, height: 12, background: C.ink }} />
      <div style={mono(24, C.mut, 6)}>{children}</div>
    </div>
  );
};

/** Caixa/nó de fluxo. on: 0..1 aceso. */
export function Node({ x, y, w = 380, h = 130, title, sub, on = 0, bad = 0, style }) {
  const bc = bad > 0.5 ? C.red : on > 0.5 ? C.ink : C.line;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 22, background: on > 0.5 && !bad ? C.ink : C.surf,
      border: `3px solid ${bc}`, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 30px', boxSizing: 'border-box',
      boxShadow: on > 0.5 && !bad ? '0 0 60px #ffffff33' : 'none', transform: `scale(${0.96 + on * 0.04})`, ...style }}>
      {sub ? <div style={mono(20, on > 0.5 && !bad ? '#555' : C.mut, 4)}>{sub}</div> : null}
      <div style={{ ...disp(46, on > 0.5 && !bad ? C.bg : bad > 0.5 ? C.red : C.ink, 700), marginTop: 6 }}>{title}</div>
    </div>
  );
}

/** Celular (tela 9:16) */
export function Phone({ x = CX - 210, y = 300, w = 420, children, tilt = 0, f = 0 }) {
  const h = w * 2.0;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, perspective: 1500 }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: w * 0.12, background: '#000', border: `3px solid ${C.line}`, padding: 12, boxSizing: 'border-box',
        boxShadow: '0 40px 100px #000', transform: `rotateY(${tilt * Math.sin(f / 40) * 6}deg) rotateX(${tilt * 3}deg)` }}>
        <div style={{ width: '100%', height: '100%', borderRadius: w * 0.1, overflow: 'hidden', background: C.surf, position: 'relative' }}>{children}</div>
        <div style={{ position: 'absolute', top: 24, left: '50%', width: 110, height: 28, marginLeft: -55, borderRadius: 14, background: '#000' }} />
      </div>
    </div>
  );
}

/** Carimbo que bate */
export function Stamp({ f, at, fps, text, color = C.red, x = CX, y = 720, size = 120, rot = -12 }) {
  if (f < at) return null;
  const k = spring({ frame: f - at, fps, config: { damping: 11, mass: 0.6, stiffness: 220 } });
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${interpolate(k, [0, 1], [2.4, 1])})`, opacity: Math.min(1, k * 2),
      border: `10px solid ${color}`, borderRadius: 18, padding: '14px 34px', ...disp(size, color, 700), letterSpacing: 4, background: '#0C0D0Fcc', whiteSpace: 'nowrap' }}>{text}</div>
  );
}

/** Texto digitado */
export const Typed = ({ text, f, at = 0, cps = 30 }) => {
  const n = Math.max(0, Math.floor(((f - at) / 30) * cps));
  return <>{text.slice(0, n)}{n < text.length && Math.floor(f / 8) % 2 === 0 ? <span style={{ opacity: 0.8 }}>▍</span> : null}</>;
};

// ---------- legenda (área segura: 1215..1460) ----------
function chunks(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => { cur.push(w); if (cur.length >= 4 || /[.,:?!]$/.test(w.text) || i === words.length - 1) { out.push(cur); cur = []; } });
  return out;
}
export function Caption({ scene, t, top = 1225 }) {
  const cs = chunks(scene.words);
  const c = cs.find((g, i) => t >= g[0].start - 0.08 && t < (cs[i + 1] ? cs[i + 1][0].start - 0.08 : g[g.length - 1].end + 0.35));
  if (!c) return null;
  const a = interpolate(t, [c[0].start - 0.08, c[0].start + 0.1], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 240, width: 600, top, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03;
        const now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '0 8px', fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, letterSpacing: -1.5, lineHeight: 1.12,
          color: now ? C.bg : on ? C.ink : '#ffffff44', background: now ? C.ink : 'transparent', borderRadius: 10, padding: '0 8px', textShadow: now ? 'none' : '0 4px 18px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

/** Cartão final @davisnaider.ai (dentro da área segura). */
export function EndCard({ f, fps }) {
  const a = sp(f, 0, fps), b = sp(f, 10, fps), press = f > 28 ? sp(f, 28, fps, { damping: 9 }) : 0;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <div style={{ position: 'absolute', left: 540, top: 640, transform: `translate(-50%,-50%) scale(${0.9 + a * 0.1})`, opacity: a, textAlign: 'center' }}>
        <div style={{ width: 200, height: 200, borderRadius: 100, margin: '0 auto', border: `4px solid ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...disp(92, C.ink, 700) }}>DS</div>
        <div style={{ ...disp(78, C.ink, 700), marginTop: 44 }}>@davisnaider.ai</div>
        <div style={{ fontFamily: BODY, fontSize: 34, color: C.mut, marginTop: 18, whiteSpace: 'nowrap' }}>Construindo produtos reais com IA.</div>
      </div>
      <div style={{ position: 'absolute', left: 540, top: 960, transform: `translate(-50%,-50%) scale(${(0.8 + b * 0.2) * (1 - press * 0.06 + press * 0.06)})`, opacity: b,
        padding: '26px 90px', borderRadius: 20, background: press > 0.5 ? C.surf : C.ink, color: press > 0.5 ? C.ink : C.bg, border: `3px solid ${C.ink}`, fontFamily: DISPLAY, fontWeight: 700, fontSize: 52 }}>
        {press > 0.5 ? 'Seguindo' : 'Seguir'}
      </div>
    </AbsoluteFill>
  );
}

function dblur(id, x, y = 0) {
  if (x < 0.6 && y < 0.6) return [null, undefined];
  return [<svg key={id} width="0" height="0" style={{ position: 'absolute' }}><filter id={id} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={`${x} ${y}`} /></filter></svg>, `url(#${id})`];
}

/** Moldura comum: troca de cena com chicote, deriva, grão, legenda, cartão final, voz/música/SFX.
 *  SCENES: componentes (P) por linha do roteiro; ENTER: 'up' | 'left' | 'cut' | 'flash' | 'none' por cena;
 *  noCap: { idx: (P)=>quadro a partir do qual some a legenda }; extra(P): SFX extras. */
export function Shell({ scenes, voice, music, SCENES, ENTER, extra, grid = true }) {
  useDaviFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.max(0, s.start - 0.18)));
  const endAt = scenes[scenes.length - 1].end + 0.45;
  const ending = t >= endAt;
  let idx = starts.findIndex((st, i) => t < (starts[i + 1] ?? 1e9));
  if (idx < 0) idx = scenes.length - 1;
  const from = Math.round(starts[idx] * fps);
  const local = frame - from;
  const Scene = SCENES[idx];
  const P = { f: local, gf: frame, fps, scene: scenes[idx], t0: starts[idx], scenes, starts };
  const kind = ENTER[idx];
  const inK = kind === 'up' || kind === 'left' ? interpolate(local, [0, 7], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }) : 0;
  const dx = kind === 'left' ? inK * 700 : 0, dy = kind === 'up' ? inK * 900 : 0;
  const [defs, flt] = dblur('whip', inK * 40 * (dx ? 1 : 0), inK * 40 * (dy ? 1 : 0));
  // iPhone corta ~100px de cada lado do 9:16 e os ícones ocupam x>830 embaixo: cenas encolhidas p/ x 120..850 (sem rotação/zoom contínuo, que borram o texto)
  const drift = 'translateX(35px) scale(0.82)'; // centro do conteúdo (505) vai p/ o centro da tela (540)
  const flash = kind === 'flash' ? interpolate(local, [0, 2, 9], [0.85, 0.6, 0], cl) : kind === 'cut' ? interpolate(local, [0, 4], [0.35, 0], cl) : 0;
  const endF = Math.round(endAt * fps);
  const endIn = interpolate(frame, [endF, endF + 8], [0, 1], cl);
  const fadeEnd = interpolate(frame, [durationInFrames - 10, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      {grid ? <AbsoluteFill style={{ opacity: 0.5, backgroundImage: `linear-gradient(${C.line}55 1px, transparent 1px), linear-gradient(90deg, ${C.line}55 1px, transparent 1px)`, backgroundSize: '90px 90px', backgroundPosition: `0 ${frame * 0.6}px` }} /> : null}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 47% 38%, #ffffff10 0%, transparent 55%)` }} />
      {defs}
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) ${drift}`, transformOrigin: '505px 680px', filter: flt }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {!ending ? <Caption scene={scenes[idx]} t={t} /> : null}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, #000000b0 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash, pointerEvents: 'none' }} />
      {ending ? <AbsoluteFill style={{ opacity: endIn }}><Sequence from={endF} layout="none"><EndCard f={frame - endF} fps={fps} /></Sequence></AbsoluteFill> : null}
      {scenes.map((s, i) => (i > 0 && ENTER[i] !== 'none' ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 5} name={ENTER[i] === 'cut' || ENTER[i] === 'flash' ? 'impact' : 'whoosh'} volume={ENTER[i] === 'cut' || ENTER[i] === 'flash' ? 0.55 : 0.38} /> : null))}
      <Sfx at={endF} name="whoosh" volume={0.35} />
      <Sfx at={endF + 28} name="pop" volume={0.5} />
      {extra ? extra({ fps, scenes, starts }) : null}
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
}

/** SFX na palavra w da cena i (absoluto). */
export const sfxAtWord = (scenes, fps, i, w, name, volume = 0.45, d = -1, n = 0) => {
  const s = scenes[i]; if (!s) return null;
  const xs = s.words.filter((q) => norm(q.text).startsWith(norm(w)));
  const x = xs[n] || xs[0];
  return x ? <Sfx key={`${i}${w}${n}${name}`} at={Math.round(x.start * fps) + d} name={name} volume={volume} /> : null;
};
export { random };
