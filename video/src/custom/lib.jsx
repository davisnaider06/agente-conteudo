// Biblioteca dos vídeos sob medida automáticos (extraída do CremeFilme, aprovado em 10/12).
// A moldura é fixa e testada: fundo, câmera 3D com chicote na troca de cena, glitch, legenda palavra a palavra
// saindo do blur, HUD, voz, música e SFX de transição. O Claude escreve SÓ as cenas (src/custom/auto/Gen.jsx),
// usando os blocos daqui. Paletas: creme (padrão aprovado) e tech (azul). Não mexe em Reel/Mascote/CremeFilme.
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing, random,
} from 'remotion';

export const THEMES = {
  creme: { name: 'creme', bg: '#F3EEE3', ink: '#141414', accent: '#FF6A1A', onAccent: '#FFFFFF', surface: '#FFFFFF', soft: '#EDE6DA', paper: '#FBF8F2', muted: '#6E6458', line: '#141414', glow: '#00B8FF' },
  tech: { name: 'tech', dark: true, halo: '#0E1E44', bg: '#060B1A', ink: '#EAF2FF', accent: '#2F8BFF', onAccent: '#FFFFFF', surface: '#0E1830', soft: '#16233F', paper: '#0B1428', muted: '#8EA3C4', line: '#2F8BFF', glow: '#00E0FF' },
  // variações (11/12, pedido do Davi: o motion não fica preso ao creme). Mesmos campos; escuras usam o cartão com brilho, claras o de borda preta.
  hud: { name: 'hud', dark: true, halo: '#0A2A33', bg: '#03080D', ink: '#E6FAFF', accent: '#19D3F0', onAccent: '#021014', surface: '#0A1720', soft: '#0F2230', paper: '#071219', muted: '#7FA7B6', line: '#19D3F0', glow: '#6CF2FF' },
  noir: { name: 'noir', dark: true, halo: '#2A1508', bg: '#0D0D0F', ink: '#F5F0E8', accent: '#FF6A1A', onAccent: '#FFFFFF', surface: '#18181B', soft: '#222226', paper: '#131316', muted: '#A39C91', line: '#FF6A1A', glow: '#FFB070' },
  menta: { name: 'menta', bg: '#E8F1EB', ink: '#0F1F18', accent: '#0E9F68', onAccent: '#FFFFFF', surface: '#FFFFFF', soft: '#D9E9DF', paper: '#F4FAF6', muted: '#56705F', line: '#0F1F18', glow: '#00C2A8' },
  lilas: { name: 'lilas', bg: '#EEEAF7', ink: '#161228', accent: '#6A3CFF', onAccent: '#FFFFFF', surface: '#FFFFFF', soft: '#E1DAF2', paper: '#F7F5FC', muted: '#625C7A', line: '#161228', glow: '#FF5FA8' },
};
/** Paleta do motion sob medida: varia por vídeo (hash do título) entre as aprovadas na lista; 'tech' da marca continua mandando. */
export const MOTION_THEMES = ['creme', 'hud', 'noir', 'menta', 'lilas', 'tech'];
export function pickTheme(title = '', list = MOTION_THEMES) {
  const ok = list.filter((n) => THEMES[n]);
  if (!ok.length) return 'creme';
  const h = [...String(title)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return ok[h % ok.length];
}
export const FONT = 'Archivo', MONO = 'IBM Plex Mono';
export const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
/** Cartão base: creme = branco, borda preta grossa, sombra dura; tech = painel azul escuro com borda e brilho. */
export const card = (T) => (T.dark
  ? { background: T.surface, border: `3px solid ${T.line}`, boxShadow: `0 0 0 1px ${T.line}33, 0 0 46px ${T.line}55`, borderRadius: 28 }
  : { background: T.surface, border: `5px solid ${T.ink}`, boxShadow: `12px 12px 0 ${T.ink}`, borderRadius: 30 });

export function useFonts() {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${FONT}:wght@500;600;700;800;900&family=${MONO.replace(/ /g, '+')}:wght@500;600&display=block`;
    const done = () => continueRender(h);
    const t = setTimeout(done, 9000);
    l.onload = () => Promise.all([document.fonts.load(`800 80px "${FONT}"`), document.fonts.load(`500 30px "${MONO}"`)]).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); done(); };
    document.head.appendChild(l);
  }, []);
}

/** Efeito sonoro no quadro `at` (relativo à cena). Nomes: whoosh swipe glitch impact riser pop tick type ding shutter. */
export const Sfx = ({ at, name, volume = 0.5 }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={45} layout="none">
    <Audio src={staticFile(`sfx2/${name}.wav`)} volume={volume} />
  </Sequence>
);

/** Quadro (relativo à cena) em que a palavra que começa com `w` é dita; n = enésima ocorrência; fb = segundos se não achar. */
export const cueOf = (scene, fps, w, n = 0, fb = 0) => {
  const ws = scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return x ? Math.round((x.start - scene.start) * fps) : Math.round(fb * fps);
};
/** Mola 0->1 começando no quadro `at`. */
export const inAt = (frame, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: frame - at, fps, config: cfg });
/** Número animado de `from` a `to` entre os quadros a e b. */
export const countUp = (frame, a, b, from, to) => Math.round(interpolate(frame, [a, b], [from, to], { ...cl, easing: Easing.out(Easing.cubic) }));
/** Formata 1500000 -> "1,5 mi", 12000 -> "12 mil". */
export const fmtBR = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace('.', ',')} mi` : n >= 1e4 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString('pt-BR'));

// ---------- ícones (SVG simples, cor por prop) ----------
export const Play = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill={c} /></svg>;
export const Mic = ({ s = 44, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill={c} /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
export const Check = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>;
export const Cross = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>;
export const Heart = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill={c} /></svg>;
export const Eye = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill={c} /></svg>;
export const User = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill={c}><circle cx="12" cy="8" r="4.2" /><path d="M3.5 21a8.5 8.5 0 0 1 17 0z" /></svg>;
export const Arrow = ({ s = 40, c = '#fff', up = false }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: up ? 'rotate(-90deg)' : undefined }}><path d="M4 12h15M13 6l6 6-6 6" /></svg>;
export const Clock = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
export const Star = ({ s = 40, c = '#fff' }) => <svg width={s} height={s} viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill={c} /></svg>;

/** Onda de áudio animada (balão de áudio, gravação). */
export function Wave({ T, frame, n = 26, h = 70, playing = true, progress = 1 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: h }}>
      {Array.from({ length: n }, (_, i) => {
        const base = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        const live = playing ? 0.6 + 0.4 * Math.sin(frame / 3 + i) : 1;
        return <div key={i} style={{ width: 8, borderRadius: 4, height: h * base * live, background: i / n < progress ? T.accent : T.ink, opacity: i / n < progress ? 1 : 0.35 }} />;
      })}
    </div>
  );
}

/** Mascote adesivo da marca (public/mascot.png) flutuando. */
export const Mascot = ({ T, size = 220, frame = 0, style }) => (
  <Img src={staticFile('mascot.png')} style={{ width: size, transform: `translateY(${Math.sin(frame / 9) * 6}px) rotate(${Math.sin(frame / 14) * 3}deg)`, filter: `drop-shadow(8px 8px 0 ${T.dark ? T.line + '88' : T.ink})`, ...style }} />
);

/** Moldura de celular (tela 9:16) com conteúdo dentro. */
export function Phone({ T, width = 420, children, style }) {
  const h = width * 2.05;
  return (
    <div style={{ width, height: h, borderRadius: width * 0.13, background: T.dark ? '#02050D' : T.ink, padding: width * 0.035, boxShadow: T.dark ? `0 0 60px ${T.line}66` : `14px 14px 0 ${T.accent}`, position: 'relative', ...style }}>
      <div style={{ width: '100%', height: '100%', borderRadius: width * 0.1, overflow: 'hidden', background: T.paper, position: 'relative' }}>{children}</div>
      <div style={{ position: 'absolute', top: width * 0.06, left: '50%', width: width * 0.28, height: width * 0.06, marginLeft: -width * 0.14, borderRadius: 20, background: '#000' }} />
    </div>
  );
}

// ---------- legenda: frase atual, palavra por palavra saindo do blur; palavras-chave em caixa de destaque ----------
function phrasesOf(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const end = /[.,!?:;…]$/.test(w.text);
    if ((end && cur.length >= 3) || cur.length >= 6 || i === words.length - 1) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out.reduce((a, p) => { if (p.length <= 2 && a.length && a[a.length - 1].length + p.length <= 8) a[a.length - 1] = [...a[a.length - 1], ...p]; else a.push(p); return a; }, []);
}

export function Caption({ T, keys, scene, frame, fps, top = 1180 }) {
  const t = scene.start + frame / fps;
  const phrases = phrasesOf(scene.words);
  let idx = phrases.findIndex((p, i) => t < (phrases[i + 1]?.[0].start ?? 1e9) - 0.05);
  if (idx < 0) idx = phrases.length - 1;
  const p = phrases[idx];
  const nextStart = phrases[idx + 1]?.[0].start;
  const outF = nextStart ? (nextStart - t) * fps : 99;
  const leave = interpolate(outF, [0, 5], [1, 0], cl);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start',
      columnGap: '0.26em', rowGap: 10, fontFamily: FONT, fontWeight: 800, fontSize: 92, lineHeight: 1.06, letterSpacing: -1.5, color: T.ink,
      opacity: 1 - leave, filter: `blur(${leave * 14}px)`, transform: `translateY(${-leave * 40}px)`, textShadow: T.dark ? `0 0 24px ${T.bg}` : undefined }}>
      {p.map((w, i) => {
        const f = (t - w.start) * fps + 3;
        const a = interpolate(f, [0, 8], [0, 1], { ...cl, easing: ease });
        const key = keys.has(norm(w.text));
        const box = key ? interpolate(f, [4, 10], [0, 1], cl) : 0;
        return (
          <span key={i} style={{ display: 'inline-block', position: 'relative', opacity: a, filter: `blur(${(1 - a) * 16}px)`,
            transform: `translateY(${(1 - a) * 34}px) scale(${0.92 + a * 0.08})`, color: key && box > 0.5 ? T.onAccent : T.ink, padding: key ? '0 12px' : 0, zIndex: 1 }}>
            {key ? <span style={{ position: 'absolute', inset: '4px 0 0 0', background: T.accent, borderRadius: 14, zIndex: -1, transform: `scaleX(${box})`, transformOrigin: 'left' }} /> : null}
            {w.text.replace(/['"“”‘’]/g, '')}
          </span>
        );
      })}
    </div>
  );
}

// ---------- moldura fixa (HUD): cantos, rótulo, REC, barra de partes, timecode ----------
function Hud({ T, label, frame, fps, n, sceneIdx }) {
  const s = Math.floor(frame / fps), f = frame % fps;
  const tc = `00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  const line = `4px solid ${T.ink}`;
  const br = (pos) => <div style={{ position: 'absolute', width: 60, height: 60, ...pos }} />;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily: MONO, fontWeight: 600, color: T.ink }}>
      {br({ left: 40, top: 40, borderLeft: line, borderTop: line })}
      {br({ right: 40, top: 40, borderRight: line, borderTop: line })}
      {br({ left: 40, bottom: 40, borderLeft: line, borderBottom: line })}
      {br({ right: 40, bottom: 40, borderRight: line, borderBottom: line })}
      <div style={{ position: 'absolute', left: 120, top: 62, fontSize: 30, letterSpacing: 4, maxWidth: 640, whiteSpace: 'nowrap', overflow: 'hidden' }}>{label}</div>
      <div style={{ position: 'absolute', right: 120, top: 62, fontSize: 30, letterSpacing: 4, color: T.accent, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ width: 18, height: 18, borderRadius: 9, background: T.accent, opacity: Math.floor(frame / 15) % 2 ? 0.25 : 1 }} />REC
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 128, display: 'flex', gap: 10 }}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} style={{ flex: i === sceneIdx ? 3 : 1, height: 14, borderRadius: 7, border: `3px solid ${T.ink}`, background: i < sceneIdx ? T.ink : i === sceneIdx ? T.accent : T.surface }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 120, bottom: 64, fontSize: 28, letterSpacing: 3 }}>{tc}</div>
      <div style={{ position: 'absolute', right: 120, bottom: 64, fontSize: 28, letterSpacing: 3 }}>9:16 / 30FPS</div>
    </AbsoluteFill>
  );
}

function Backdrop({ T, frame }) {
  const tech = T.dark;
  return (
    <AbsoluteFill style={{ background: tech ? `radial-gradient(circle at 50% 35%, ${T.halo || '#0E1E44'} 0%, ${T.bg} 70%)` : T.bg, overflow: 'hidden' }}>
      {tech
        ? <AbsoluteFill style={{ backgroundImage: `linear-gradient(${T.line}22 2px, transparent 2px), linear-gradient(90deg, ${T.line}22 2px, transparent 2px)`, backgroundSize: '72px 72px', backgroundPosition: `0px ${frame * 0.8}px` }} />
        : <AbsoluteFill style={{ backgroundImage: `radial-gradient(${T.ink}38 2.4px, transparent 2.6px)`, backgroundSize: '44px 44px', backgroundPosition: `${frame * 0.4}px ${frame * 0.9}px` }} />}
      {[[180, 420, 380], [900, 1300, 460], [300, 1650, 300]].map(([x, y, r], i) => (
        <div key={i} style={{ position: 'absolute', left: x - r + Math.sin(frame / 60 + i) * 40, top: y - r + Math.cos(frame / 70 + i) * 50, width: r * 2, height: r * 2,
          borderRadius: '50%', background: tech ? (i % 2 ? T.glow : T.accent) : T.accent, opacity: tech ? 0.16 : 0.09, filter: 'blur(90px)' }} />
      ))}
    </AbsoluteFill>
  );
}

function Camera({ children, local, len, idx, fps }) {
  const t = local / fps;
  const whip = interpolate(local, [0, 9], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) });
  const dir = idx % 2 ? -1 : 1;
  const rx = 5 + Math.sin(t * 0.9 + idx) * 3;
  const ry = Math.sin(t * 0.6 + idx * 2) * 6 + whip * 38 * dir;
  const z = interpolate(local, [0, len], [0, 70]) - whip * 260;
  const blur = idx > 0 ? whip * 12 : 0;
  return (
    <AbsoluteFill style={{ perspective: 1700, perspectiveOrigin: '50% 45%' }}>
      <AbsoluteFill style={{ transformStyle: 'preserve-3d', transform: `translateZ(${z}px) rotateX(${rx}deg) rotateY(${ry}deg) translateX(${whip * -120 * dir}px)`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function Glitch({ T, local, idx }) {
  if (idx === 0 || local > 5) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: T.dark ? 'screen' : 'multiply' }}>
      {Array.from({ length: 4 }, (_, k) => {
        const y = random(`g${idx}-${local}-${k}`) * 1920, h = 6 + random(`h${idx}-${local}-${k}`) * 34;
        return <div key={k} style={{ position: 'absolute', left: 0, right: 0, top: y, height: h, background: k % 2 ? T.accent : T.glow, opacity: 0.4, transform: `translateX(${(random(`x${idx}-${local}-${k}`) - 0.5) * 160}px)` }} />;
      })}
    </AbsoluteFill>
  );
}

/** Cenas no formato do render (props { script, audio }): uma por fala, tempos relativos ao início da cena. */
export function scenesOf(script, audio, fps) {
  const items = script.scenes || script.shots || [];
  const durs = audio.map((a) => Math.ceil(a.duration * fps));
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((x, y) => x + y, 0));
  return audio.map((a, i) => ({ i, narration: items[i]?.narration ?? items[i]?.line ?? '', start: 0, end: a.duration, words: a.words || [], audio: a.audio, from: starts[i], len: durs[i] }));
}

/** Motion (creme/tech): fundo, câmera, legenda e HUD fixos; o vídeo escreve só as cenas (SCENES). */
export function Shell({ G, script, audio, music, style = 'creme' }) {
  useFonts();
  const T = THEMES[style] || THEMES.creme;
  const keys = new Set((G.KEYS || []).map(norm));
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const scenes = scenesOf(script, audio, fps);
  let idx = scenes.findIndex((s) => frame < s.from + s.len);
  if (idx < 0) idx = scenes.length - 1;
  const sc = scenes[idx];
  const local = frame - sc.from;
  const Scene = G.SCENES?.[idx] || (() => null);
  const rgb = idx > 0 && local < 7 ? interpolate(local, [0, 7], [14, 0], cl) : 0;
  return (
    <AbsoluteFill style={{ background: T.bg }}>
      <Backdrop T={T} frame={frame} />
      <Camera local={local} len={sc.len} idx={idx} fps={fps}>
        <Sequence from={sc.from} durationInFrames={sc.len} layout="none" key={idx}>
          <Scene scene={sc} fps={fps} T={T} len={sc.len} />
        </Sequence>
      </Camera>
      <div style={{ position: 'absolute', inset: 0, filter: rgb ? `drop-shadow(${rgb}px 0 0 ${T.accent}aa) drop-shadow(${-rgb}px 0 0 ${T.glow}aa)` : undefined }}>
        <Caption T={T} keys={keys} scene={sc} frame={local} fps={fps} />
      </div>
      <Glitch T={T} local={local} idx={idx} />
      {scenes.map((s, i) => (s.audio ? <Sequence key={`a${i}`} from={s.from} durationInFrames={s.len} layout="none"><Audio src={staticFile(s.audio)} /></Sequence> : null))}
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={s.from - 3} name="glitch" volume={0.28} /> : null))}
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`v${i}`} at={s.from - 4} name="whoosh" volume={0.45} /> : null))}
      <Hud T={T} label={G.HUD_LABEL || ''} frame={frame} fps={fps} n={scenes.length} sceneIdx={idx} />
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.1, 0.1, 0], cl)} /> : null}
    </AbsoluteFill>
  );
}

/** Mascote/história: o vídeo aprovado (Base) fica embaixo, intacto; as cenas escritas (SCENES) entram por cima,
 *  cada uma no seu trecho, com elementos na palavra exata + SFX. */
export function OverlayShell({ G, Base, script, audio, ...rest }) {
  useFonts();
  const T = THEMES.creme;
  const { fps } = useVideoConfig();
  const scenes = scenesOf(script, audio, fps);
  return (
    <AbsoluteFill>
      <Base script={script} audio={audio} {...rest} />
      {scenes.map((s, i) => {
        const Scene = G.SCENES?.[i];
        return Scene ? <Sequence key={i} from={s.from} durationInFrames={s.len} layout="none"><Scene scene={s} fps={fps} T={T} len={s.len} /></Sequence> : null;
      })}
    </AbsoluteFill>
  );
}
