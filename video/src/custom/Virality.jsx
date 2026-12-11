// "Virality Predictor" — motion 9:16 estilo dashboard de IA, escrito sob medida a partir do prompt do Davi (11/12).
// Paleta e regras do prompt: fundo #05070A com vinheta e glow, cards de vidro escuro (borda 1px), verde #2EE66B (retenção alta),
// vermelho/rosa #FF3B5C (queda), laranja #E86A4A (estrela), azul elétrico na legenda. Inter na interface, serifada itálica
// (Instrument Serif) nas palavras-chave. Legenda karaokê no topo. Câmera sempre andando (push-in + deriva), troca de cena
// com zoom-in + blur, entradas fade + 30px + scale .96->1 em ease-out cubic com stagger ~100ms, saídas blur + fade.
// Cenas (início = 1ª palavra de cada fala no props.json):
//  A 0-5.8   dois cards (Claude Code de graça x Seu Reels) com retenção; depois estrela gigante "Claude Code plugin"
//  B 5.8-12  grade 5x2 de reels com views -> recua com blur -> VIEWS TOTAIS 757.000+ com curva exponencial + perfil 0->5 mil
//  C 12-17.4 flash claro (Higgsfield + estrela) -> grade volta com notas pipocando + legenda das faixas
//  D 17.4-21.6 cérebro 3D (Three.js, sulcos por ruído) girando ±15°, áreas com % + mapa-múndi de pontos
//  E 21.6-27 "Seu próximo Reels": 6 quadros 1s..6s com retenção, gráfico verde->vermelho, NOTA VIRAL 64->89
//  F 27-31   Instagram escuro simulado: "VIRAL" digitado e enviado, "Enviado! Confere a sua DM", zoom-out e preto
import { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing, random } from 'remotion';
import * as THREE from 'three';

const W = 1080, H = 1920;
const C = { bg: '#05070A', green: '#2EE66B', red: '#FF3B5C', orange: '#E86A4A', orangeL: '#F7A98F', blue: '#2F7BFF', yellow: '#FFC83D', violet: '#8B5CFF', ink: '#F4F6FA', mut: '#8A93A6', dim: '#4A5263' };
const UI = 'Inter, "SF Pro Display", system-ui, sans-serif';
const SERIF = '"Instrument Serif", "Playfair Display", Georgia, serif';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const eOut = Easing.out(Easing.cubic);
const eIn = Easing.in(Easing.cubic);
const eBack = Easing.bezier(0.34, 1.56, 0.64, 1);
const it = (t, a, b, x, y, e = eOut) => interpolate(t, [a, b], [x, y], { ...cl, easing: e });
const mix = (a, b, k) => a + (b - a) * k;
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerpColor = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], k))).join(',')})`; };
/** cor da retenção/nota: verde (alto) -> amarelo -> vermelho (baixo) */
const scoreColor = (v, hi = 85, lo = 70) => (v >= hi ? C.green : v >= lo ? C.yellow : C.red);
const retColor = (p) => (p >= 0.75 ? lerpColor(C.yellow, C.green, (p - 0.75) / 0.25) : p >= 0.4 ? lerpColor(C.red, C.yellow, (p - 0.4) / 0.35) : C.red);

/** Entrada padrão do prompt: fade + 30px de baixo + scale .96 -> 1, ease-out cubic. Saída opcional: blur + fade 150ms. */
function enter(t, t0, dur = 0.5, out = null) {
  const p = it(t, t0, t0 + dur, 0, 1);
  const q = out == null ? 0 : it(t, out, out + 0.15, 0, 1, eIn);
  return { opacity: p * (1 - q), transform: `translateY(${(1 - p) * 30}px) scale(${0.96 + 0.04 * p})`, filter: `blur(${(1 - p) * 8 + q * 12}px)` };
}
const glass = (border = 'rgba(255,255,255,0.10)', glow = null) => ({
  background: 'linear-gradient(160deg, rgba(255,255,255,0.065), rgba(255,255,255,0.018) 55%, rgba(255,255,255,0.03))',
  border: `1px solid ${border}`, borderRadius: 30,
  boxShadow: `0 30px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.07)${glow ? `, 0 0 50px ${glow}` : ''}`,
});

// ---------------------------------------------------------------- áudio
const Sfx = ({ at, name, volume = 0.3 }) => (at < 0 ? null : (
  <Sequence from={Math.round(at * 30)} durationInFrames={45} layout="none"><Audio src={staticFile(`sfx2/${name}.wav`)} volume={volume} /></Sequence>
));

// ---------------------------------------------------------------- ícones
/** Estrela laranja de 12 raios (versão própria, próxima da do Claude). */
function Star({ s = 80, c = C.orange, glow = 0 }) {
  const rays = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 + (random(`r${i}`) - 0.5) * 0.12;
    const L = 46 * (0.82 + random(`l${i}`) * 0.18), w = 6.2;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    const P = (r, o) => `${(50 + ca * r + px * o).toFixed(2)} ${(50 + sa * r + py * o).toFixed(2)}`;
    return `M${P(4, -w)} L${P(L - 3, -w * 0.55)} Q${P(L + 1.5, 0)} ${P(L - 3, w * 0.55)} L${P(4, w)} Z`;
  }), []);
  return (
    <svg width={s} height={s} viewBox="0 0 100 100" style={{ display: 'block', overflow: 'visible', filter: glow ? `drop-shadow(0 0 ${glow}px ${c})` : undefined }}>
      {rays.map((d, i) => <path key={i} d={d} fill={c} />)}
      <circle cx="50" cy="50" r="9" fill={c} />
    </svg>
  );
}
const I = {
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z',
  play: 'M8 5.5v13l10.5-6.5z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  send: 'M3 11.5L21 3l-8.5 18-2.2-7.3z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
};
const Ico = ({ n, s = 22, c = C.ink, fill = false, w = 2 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? c : 'none'} stroke={fill ? 'none' : c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}><path d={I[n]} /></svg>
);

// ---------------------------------------------------------------- gráfico de linha desenhado da esquerda p/ direita
/** f(x) -> y em 0..1 (1 = topo). p = quanto já foi desenhado. stroke = cor ou 'grad' (verde->amarelo->vermelho). */
function LineChart({ id, w, h, f, p, color, grad = null, fillOpacity = 0.28, width = 5, dot = true }) {
  const N = 90, n = Math.max(2, Math.round(N * p));
  const pts = Array.from({ length: n }, (_, i) => { const x = (i / (N - 1)); return [x * w, (1 - f(x)) * h]; });
  if (p > 0 && p < 1) { const x = p; pts[pts.length - 1] = [x * w, (1 - f(x)) * h]; }
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${d} L${pts[pts.length - 1][0].toFixed(1)} ${h} L0 ${h} Z`;
  const tip = pts[pts.length - 1];
  const stops = grad || [[0, color], [1, color]];
  const tipColor = grad ? (p > 0.6 ? lerpColor(C.yellow, C.red, (p - 0.6) / 0.4) : lerpColor(C.green, C.yellow, p / 0.6)) : color;
  return (
    <svg width={w} height={h} style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">{stops.map(([o, c2], i) => <stop key={i} offset={o} stopColor={c2} />)}</linearGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity="1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id={`${id}m`}><rect width={w} height={h} fill={`url(#${id}f)`} /></mask>
      </defs>
      {p > 0 ? <path d={area} fill={`url(#${id}s)`} opacity={fillOpacity} mask={`url(#${id}m)`} /> : null}
      {p > 0 ? <path d={d} fill="none" stroke={`url(#${id}s)`} strokeWidth={width * 2.6} opacity={0.18} strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'blur(6px)' }} /> : null}
      {p > 0 ? <path d={d} fill="none" stroke={`url(#${id}s)`} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" /> : null}
      {dot && p > 0 && p < 1.02 ? (<g>
        <circle cx={tip[0]} cy={tip[1]} r={width * 4} fill={tipColor} opacity={0.35} style={{ filter: 'blur(8px)' }} />
        <circle cx={tip[0]} cy={tip[1]} r={width * 1.3} fill="#fff" />
      </g>) : null}
    </svg>
  );
}

// ---------------------------------------------------------------- camadas de cena (câmera)
/** Uma cena: push-in contínuo + deriva; entra saindo do blur (zoom) e sai com zoom-in rápido + blur ao centro. */
function Layer({ t, a, b, children, push = 0.07, outDur = 0.32, inDur = 0.42, origin = '50% 50%' }) {
  if (t < a || t >= b) return null;
  const k = (t - a) / (b - a);
  const pi = it(t, a, a + inDur, 0, 1);
  const po = it(t, b - outDur, b, 0, 1, eIn);
  const s = (0.9 + 0.1 * pi) * (1 + push * k) * (1 + 0.45 * po);
  const dx = Math.sin(t * 0.55 + a) * 9, dy = Math.cos(t * 0.42 + a * 2) * 11, r = Math.sin(t * 0.33 + a) * 0.35;
  return (
    <AbsoluteFill style={{ transformOrigin: origin, transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${r}deg)`, opacity: pi * (1 - po), filter: `blur(${(1 - pi) * 16 + po * 26}px)` }}>
      {children}
    </AbsoluteFill>
  );
}
/** Sub-fase dentro da cena (ex.: cards -> estrela). */
function Phase({ t, a, b, children, inDur = 0.4, outDur = 0.28, outScale = 1.35, style }) {
  if (t < a || t >= b) return null;
  const pi = it(t, a, a + inDur, 0, 1);
  const po = it(t, b - outDur, b, 0, 1, eIn);
  return <AbsoluteFill style={{ opacity: pi * (1 - po), transform: `scale(${(0.94 + 0.06 * pi) * (1 + (outScale - 1) * po)})`, filter: `blur(${(1 - pi) * 12 + po * 22}px)`, ...style }}>{children}</AbsoluteFill>;
}

// ---------------------------------------------------------------- fundo
function Background({ t, total, tint }) {
  const g = (i) => ({ x: 540 + Math.sin(t * 0.21 + i * 2.1) * 260, y: 960 + Math.cos(t * 0.17 + i * 1.3) * 420 });
  const a = g(0), b = g(1);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 900px at ${a.x}px ${a.y}px, rgba(47,123,255,0.10), transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(800px 800px at ${b.x}px ${b.y}px, ${tint}, transparent 70%)` }} />
      {/* grade de pontos fora de foco (profundidade de campo), andando devagar */}
      <AbsoluteFill style={{ opacity: 0.32, filter: 'blur(2.5px)', backgroundImage: 'radial-gradient(rgba(255,255,255,0.22) 1.4px, transparent 1.6px)', backgroundSize: '54px 54px', backgroundPosition: `${(t * 6) % 54}px ${(t * 10) % 54}px` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(130% 85% at 50% 48%, transparent 45%, rgba(0,0,0,0.82) 100%)' }} />
    </AbsoluteFill>
  );
}

// ---------------------------------------------------------------- legenda karaokê
const KEY = new Set(['prever', 'viralizar', 'gratis', 'gringo', '700', 'views', 'seguidores', 'virality', 'predictor', 'nota', 'cerebro', 'milhares', 'reais', 'segundo', 'retencao', 'viral', 'plugin', 'previsto']);
function chunks(scenes) {
  const out = [];
  for (const sc of scenes) {
    let cur = [];
    sc.words.forEach((w, i) => {
      cur.push(w);
      const last = i === sc.words.length - 1;
      if (last || cur.length >= 4 || (/[,.]$/.test(w.text) && cur.length >= 2)) { out.push(cur); cur = []; }
    });
  }
  return out;
}
function Caption({ t, scenes, total, light = 0 }) {
  const cs = useMemo(() => chunks(scenes), [scenes]);
  let idx = -1;
  cs.forEach((c, i) => { if (t >= c[0].start - 0.08) idx = i; });
  if (idx < 0) return null;
  const c = cs[idx];
  const next = cs[idx + 1];
  const endAt = next ? Math.min(next[0].start - 0.08, c[c.length - 1].end + 0.9) : c[c.length - 1].end + 1.2;
  if (t > endAt + 0.15) return null;
  const pin = it(t, c[0].start - 0.08, c[0].start + 0.14, 0, 1);
  const pout = it(t, endAt, endAt + 0.15, 0, 1, eIn);
  const fade = it(t, total - 0.8, total - 0.2, 1, 0);
  return (
    <div style={{ position: 'absolute', top: 150, left: 70, right: 70, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 4px',
      opacity: pin * (1 - pout) * fade, transform: `translateY(${(1 - pin) * 12}px)`, filter: `blur(${(1 - pin) * 4 + pout * 6}px)` }}>
      {c.map((w, i) => {
        const key = KEY.has(norm(w.text));
        const on = t >= w.start - 0.03 && (t < (c[i + 1]?.start ?? endAt) - 0.03);
        const said = t >= w.start - 0.03;
        const sel = it(t, w.start - 0.03, w.start + 0.07, 0, 1);
        const txt = w.text.replace(/[.,]$/, '');
        return (
          <span key={i} style={{ position: 'relative', padding: '2px 9px 4px', borderRadius: 8, fontFamily: key ? SERIF : UI, fontStyle: key ? 'italic' : 'normal',
            fontWeight: key ? 400 : 600, fontSize: key ? 50 : 42, lineHeight: '58px', color: said ? lerpColor('#ffffff', '#0B0D0A', light) : `rgba(${light > 0.5 ? '11,13,10' : '255,255,255'},0.45)`, letterSpacing: key ? 0 : -0.4,
            textShadow: light > 0.5 ? 'none' : '0 2px 12px rgba(0,0,0,0.7)' }}>
            {on ? <span style={{ position: 'absolute', inset: 0, borderRadius: 8, background: `rgba(47,123,255,${0.55 + 0.4 * light})`, border: '1px solid rgba(120,170,255,0.7)', boxShadow: '0 0 18px rgba(47,123,255,0.45)', transform: `scaleX(${0.6 + 0.4 * sel})`, transformOrigin: 'left center', opacity: sel }} /> : null}
            <span style={{ position: 'relative', color: on && light > 0.5 ? '#fff' : undefined }}>{txt}</span>
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- A: Claude Code de graça x Seu Reels
function Counter({ icon, v, c = C.ink }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Ico n={icon} s={26} c={c} fill={icon === 'heart'} />
      <span style={{ fontFamily: UI, fontWeight: 700, fontSize: 32, color: C.ink, fontVariantNumeric: 'tabular-nums', letterSpacing: -0.5 }}>{fmt(v)}</span>
    </div>
  );
}
function Badge({ text, c, t0, t }) {
  const p = it(t, t0, t0 + 0.35, 0, 1, eBack);
  return <div style={{ padding: '6px 14px', borderRadius: 999, background: `${c}22`, border: `1px solid ${c}99`, color: c, fontFamily: UI, fontWeight: 800, fontSize: 20, letterSpacing: 1.6, transform: `scale(${p})`, opacity: Math.min(1, p * 1.5), boxShadow: `0 0 18px ${c}44` }}>{text}</div>;
}
function CompareCard({ t, t0, good, y }) {
  const c = good ? C.green : C.red;
  const st = (i) => t0 + 0.1 * i;
  const drawP = it(t, st(3), st(3) + 1.6, 0, 1, Easing.out(Easing.quad));
  const f = good ? (x) => 0.92 - 0.14 * x - 0.03 * Math.sin(x * 9) * x : (x) => 0.06 + 0.86 * Math.exp(-5.2 * x);
  const cnt = it(t, st(4), st(4) + 2.4, 0, 1, Easing.out(Easing.quad));
  const pulse = 0.5 + 0.5 * Math.sin(t * 4);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: y, height: 470, ...glass(`${c}aa`, `${c}${good ? '30' : '26'}`), padding: 34, display: 'flex', gap: 28, ...enter(t, t0, 0.55) }}>
      <div style={{ width: 330, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={enter(t, st(1))}>
          {good ? <Star s={92} glow={8 + pulse * 6} /> : (
            <div style={{ width: 92, height: 92, borderRadius: 999, background: 'linear-gradient(140deg,#FF5C8A,#FF3B5C)', display: 'grid', placeItems: 'center', boxShadow: `0 0 ${20 + pulse * 14}px ${C.red}88` }}><Ico n="play" s={44} c="#fff" fill /></div>
          )}
        </div>
        <div style={{ ...enter(t, st(2)), fontFamily: UI, fontWeight: 700, fontSize: 52, lineHeight: 1.05, color: C.ink, letterSpacing: -1.5 }}>
          {good ? <>Claude Code<br /><span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 64, color: C.green, letterSpacing: 0 }}>de graça</span></> : <>Seu<br />Reels</>}
        </div>
        <div style={{ ...enter(t, st(4)), display: 'flex', gap: 26 }}>
          <Counter icon="eye" v={good ? 31250 * cnt : 2697} />
          <Counter icon="heart" v={good ? 1194 * cnt : 61} c={good ? C.green : C.red} />
        </div>
      </div>
      <div style={{ flex: 1, borderRadius: 22, background: 'rgba(0,0,0,0.28)', border: '1px solid rgba(255,255,255,0.06)', padding: 24, display: 'flex', flexDirection: 'column', ...enter(t, st(2)) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: UI, fontWeight: 600, fontSize: 28, color: C.mut }}>Retenção</span>
          <Badge text={good ? 'SEGURA' : 'PULARAM'} c={c} t0={st(3)} t={t} />
        </div>
        <div style={{ marginTop: 26 }}>
          <LineChart id={good ? 'ga' : 'gb'} w={410} h={250} f={f} p={drawP} color={c} />
        </div>
      </div>
    </div>
  );
}
function SceneA({ t, s, cue, b }) {
  const sw = cue('plugin', s + 2.8) - 0.35;
  const pulse = it(t, sw + 0.9, sw + 1.25, 0, 1) - it(t, sw + 1.25, sw + 1.8, 0, 1);
  return (
    <>
      <Phase t={t} a={-1} b={sw + 0.28} outScale={1.6}>
        <CompareCard t={t} t0={-0.25} good y={430} />
        <CompareCard t={t} t0={-0.13} y={950} />
      </Phase>
      <Phase t={t} a={sw} b={b + 1}>
        <AbsoluteFill style={{ background: `radial-gradient(520px 520px at 540px 860px, rgba(232,106,74,${0.22 + pulse * 0.18}), transparent 70%)` }} />
        <div style={{ position: 'absolute', left: 540 - 280, top: 860 - 280, transform: `rotate(${(t - sw) * 14}deg) scale(${it(t, sw, sw + 0.7, 0.55, 1) * (1 + 0.08 * pulse)})` }}>
          <Star s={560} glow={24 + pulse * 30} />
        </div>
        <div style={{ position: 'absolute', top: 1220, left: 0, right: 0, textAlign: 'center', fontFamily: UI, fontWeight: 700, fontSize: 84, color: C.ink, letterSpacing: -2.5, ...enter(t, sw + 0.25, 0.6) }}>
          Claude Code <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 104, color: C.orangeL, letterSpacing: 0 }}>plugin</span>
        </div>
      </Phase>
      <Sfx at={0.05} name="pop" volume={0.22} /><Sfx at={0.2} name="pop" volume={0.18} /><Sfx at={sw} name="whoosh" volume={0.35} /><Sfx at={sw + 0.9} name="impact" volume={0.16} />
    </>
  );
}

// ---------------------------------------------------------------- B/C: grade de reels
const THUMBS = [
  { c: '#FF8A3D', v: '298 mil', tt: 'Claude fez meu app em 1h' }, { c: '#3D8BFF', v: '120 mil', tt: 'O prompt que eu mais uso' },
  { c: '#9B5CFF', v: '106 mil', tt: '3 plugins que ninguém mostra' }, { c: '#2EE66B', v: '100 mil', tt: 'Agente que posta por mim' },
  { c: '#FF4FA0', v: '62,5 mil', tt: 'Claude vs GPT no código' }, { c: '#3D8BFF', v: '27,3 mil', tt: 'Meu setup de IA 2026' },
  { c: '#FF8A3D', v: '15,4 mil', tt: 'Automação sem código' }, { c: '#9B5CFF', v: '12,8 mil', tt: 'Skill secreta do Claude' },
  { c: '#2EE66B', v: '8,1 mil', tt: 'Edição de vídeo com IA' }, { c: '#FF4FA0', v: '7 mil', tt: 'Erro que todo mundo comete' },
];
const SCORES = [91, 88, 74, 82, 86, 90, 81, 87, 84, 79];
const TW = 184, TH = 327, TG = 14, TX = (W - (5 * TW + 4 * TG)) / 2;
function Thumb({ i, d, style, score, scoreAt, t }) {
  const sp = score == null ? 0 : it(t, scoreAt, scoreAt + 0.4, 0, 1, eBack);
  const sc = score == null ? C.green : scoreColor(score);
  return (
    <div style={{ position: 'absolute', width: TW, height: TH, borderRadius: 20, overflow: 'hidden', background: '#0A0D13', border: '1px solid rgba(255,255,255,0.10)', boxShadow: `0 18px 40px rgba(0,0,0,0.6), 0 0 34px ${d.c}33`, ...style }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(160px 200px at 50% 42%, ${d.c}66, transparent 70%), linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.5))` }} />
      {/* "pessoa" abstrata do vídeo */}
      <div style={{ position: 'absolute', left: TW / 2 - 34, top: 112, width: 68, height: 68, borderRadius: 999, background: `linear-gradient(160deg, ${d.c}, ${d.c}44)`, opacity: 0.85 }} />
      <div style={{ position: 'absolute', left: TW / 2 - 62, top: 188, width: 124, height: 90, borderRadius: '60px 60px 10px 10px', background: `linear-gradient(180deg, ${d.c}88, transparent)`, opacity: 0.7 }} />
      <div style={{ position: 'absolute', left: 12, right: 12, top: 14, fontFamily: UI, fontWeight: 700, fontSize: 17, lineHeight: 1.15, color: '#fff', textShadow: '0 2px 6px #000' }}>{d.tt}</div>
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 7 }}>
        <Star s={20} />
        <Ico n="play" s={16} c="#fff" fill />
        <span style={{ fontFamily: UI, fontWeight: 700, fontSize: 19, color: '#fff' }}>{d.v}</span>
      </div>
      {score != null ? (
        <div style={{ position: 'absolute', right: 9, top: 64, width: 60, height: 60, borderRadius: 999, display: 'grid', placeItems: 'center', background: 'rgba(5,7,10,0.82)', border: `2px solid ${sc}`, boxShadow: `0 0 18px ${sc}aa`,
          fontFamily: UI, fontWeight: 800, fontSize: 26, color: sc, transform: `scale(${sp})`, opacity: Math.min(1, sp * 1.6) }}>{score}</div>
      ) : null}
    </div>
  );
}
function Grid({ t, t0, top = 520, scores = false, scoreAt = 0, stagger = 0.09 }) {
  return (
    <>
      {THUMBS.map((d, i) => {
        const col = i % 5, row = Math.floor(i / 5);
        const at = t0 + (col + row * 0.5) * stagger;
        return <Thumb key={i} i={i} d={d} t={t} score={scores ? SCORES[i] : null} scoreAt={scoreAt + i * 0.11}
          style={{ left: TX + col * (TW + TG), top: top + row * (TH + 22), ...enter(t, at, 0.5) }} />;
      })}
    </>
  );
}
function SceneB({ t, s, cue, b }) {
  const sw = cue('passou', s + 2.5) - 0.3;
  const n = cue('700', sw + 0.4);
  const fo = cue('so', n + 1.4) - 0.15;
  const recede = it(t, sw, sw + 0.6, 0, 1);
  const cnt = it(t, n - 0.1, n + 1.5, 0, 1, Easing.out(Easing.cubic));
  const fol = it(t, fo, fo + 1.1, 0, 1, Easing.out(Easing.cubic));
  return (
    <>
      <AbsoluteFill style={{ transform: `scale(${1 - 0.22 * recede})`, filter: `blur(${recede * 14}px)`, opacity: 1 - 0.75 * recede }}>
        <Grid t={t} t0={s - 0.2} top={470} />
        <div style={{ position: 'absolute', top: 1180, left: 0, right: 0, textAlign: 'center', fontFamily: UI, fontWeight: 700, fontSize: 34, letterSpacing: 8, color: C.ink, opacity: it(t, s + 1.1, s + 1.6, 0, 1) }}>ÚLTIMOS 10 POSTS</div>
      </AbsoluteFill>
      {t >= sw ? (
        <>
          <div style={{ position: 'absolute', left: 60, right: 60, top: 400, height: 760, ...glass('rgba(139,92,255,0.45)', 'rgba(110,90,255,0.22)'), padding: 44, ...enter(t, sw + 0.1, 0.55) }}>
            <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 26, letterSpacing: 4, color: C.mut, ...enter(t, sw + 0.2) }}>VIEWS TOTAIS · 10 POSTS</div>
            <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 168, letterSpacing: -7, color: '#fff', marginTop: 4, fontVariantNumeric: 'tabular-nums', textShadow: '0 0 40px rgba(120,110,255,0.45)', ...enter(t, sw + 0.3) }}>
              {fmt(757000 * cnt)}<span style={{ color: C.violet, opacity: it(t, n + 1.4, n + 1.7, 0, 1) }}>+</span>
            </div>
            <div style={{ marginTop: 30, ...enter(t, sw + 0.4) }}>
              <LineChart id="gx" w={872} h={330} f={(x) => 0.04 + 0.92 * (Math.exp(3.4 * x) - 1) / (Math.exp(3.4) - 1)} p={it(t, sw + 0.4, n + 1.6, 0, 1, Easing.inOut(Easing.quad))}
                grad={[[0, '#3D7BFF'], [1, '#A35CFF']]} fillOpacity={0.35} width={6} />
            </div>
          </div>
          <div style={{ position: 'absolute', left: 60, right: 60, top: 1200, height: 210, ...glass(), padding: '0 40px', display: 'flex', alignItems: 'center', gap: 30, ...enter(t, fo - 0.25, 0.5) }}>
            <div style={{ width: 120, height: 120, borderRadius: 999, background: 'linear-gradient(140deg,#3D4660,#1A1F2C)', display: 'grid', placeItems: 'center', border: '2px solid rgba(255,255,255,0.15)' }}><Ico n="user" s={64} c="#9AA4BA" w={1.6} /></div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 40, color: C.ink, letterSpacing: -1 }}>criador <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 48 }}>gringo</span></div>
              <div style={{ fontFamily: UI, fontWeight: 500, fontSize: 28, color: C.mut }}>perfil pequeno</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 56, color: '#fff', fontVariantNumeric: 'tabular-nums', letterSpacing: -2 }}>{fmt(5000 * fol)}</div>
              <div style={{ fontFamily: UI, fontWeight: 500, fontSize: 24, color: C.mut }}>seguidores</div>
            </div>
          </div>
        </>
      ) : null}
      {[0, 1, 2, 3, 4].map((k) => <Sfx key={k} at={s - 0.2 + k * 0.18} name="pop" volume={0.13} />)}
      <Sfx at={sw} name="whoosh" volume={0.3} /><Sfx at={n} name="riser" volume={0.12} /><Sfx at={fo - 0.2} name="pop" volume={0.2} />
    </>
  );
}

function HiggsMark({ s = 120 }) {
  // símbolo genérico verde-limão (não é o logo oficial)
  return (
    <svg width={s} height={s} viewBox="0 0 100 100" style={{ display: 'block' }}>
      <rect x="6" y="6" width="88" height="88" rx="26" fill="#C8F542" />
      <path d="M32 26v48M68 26v48M32 50h36" stroke="#0B0D0A" strokeWidth="11" strokeLinecap="round" />
    </svg>
  );
}
function SceneC({ t, s, cue, b }) {
  const fl = s - 0.15, fe = s + 1.05;
  const flashIn = it(t, fl, fl + 0.12, 0, 1), flashOut = it(t, fe - 0.25, fe, 0, 1, eIn);
  const na = cue('nota', s + 1.6);
  const lg = cue('cerebro', na + 1.8) - 0.6;
  return (
    <>
      {t < fe ? (
        <AbsoluteFill style={{ background: '#F4F3EF', opacity: flashIn * (1 - flashOut) }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 860, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 34, transform: `scale(${it(t, fl, fe, 0.9, 1.08, Easing.out(Easing.quad))})`, filter: `blur(${flashOut * 10}px)` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
              <HiggsMark s={118} />
              <span style={{ fontFamily: UI, fontWeight: 800, fontSize: 84, color: '#0B0D0A', letterSpacing: -3 }}>Higgsfield</span>
            </div>
            <span style={{ fontFamily: UI, fontWeight: 300, fontSize: 90, color: '#7B7F86' }}>+</span>
            <Star s={118} />
          </div>
        </AbsoluteFill>
      ) : null}
      {t >= fe - 0.2 ? (
        <>
          <Grid t={t} t0={fe - 0.2} top={430} scores scoreAt={na} stagger={0.05} />
          <div style={{ position: 'absolute', left: 80, right: 80, top: 1150, ...glass(), padding: '30px 38px', ...enter(t, lg, 0.5) }}>
            <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 26, letterSpacing: 4, color: C.mut }}>NOTA VIRAL PREVISTA</div>
            {[[C.green, '85+', 'viraliza'], [C.yellow, '70 a 84', 'bom'], [C.red, 'abaixo de 70', 'pulam']].map(([c, a, w], i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 18, ...enter(t, lg + 0.1 + i * 0.1) }}>
                <div style={{ width: 18, height: 18, borderRadius: 999, background: c, boxShadow: `0 0 14px ${c}` }} />
                <span style={{ fontFamily: UI, fontWeight: 700, fontSize: 36, color: C.ink }}>{a}</span>
                <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 42, color: c }}>{w}</span>
              </div>
            ))}
          </div>
        </>
      ) : null}
      <Sfx at={fl} name="shutter" volume={0.3} /><Sfx at={fe - 0.2} name="whoosh" volume={0.25} />
      {SCORES.map((_, i) => <Sfx key={i} at={na + i * 0.11} name="tick" volume={0.2} />)}
    </>
  );
}

// ---------------------------------------------------------------- D: cérebro 3D
// ruído 3D (gradiente) para os giros/sulcos
const PERM = (() => { const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(random(`p${i}`) * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return [...p, ...p]; })();
const fade3 = (x) => x * x * x * (x * (x * 6 - 15) + 10);
function grad3(h, x, y, z) { const u = h & 15, a = u < 8 ? x : y, b = u < 4 ? y : u === 12 || u === 14 ? x : z; return ((u & 1) ? -a : a) + ((u & 2) ? -b : b); }
function noise3(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
  const u = fade3(x), v = fade3(y), w = fade3(z), P = PERM;
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const L = (a, b, k) => a + k * (b - a);
  return L(L(L(grad3(P[AA], x, y, z), grad3(P[BA], x - 1, y, z), u), L(grad3(P[AB], x, y - 1, z), grad3(P[BB], x - 1, y - 1, z), u), v),
    L(L(grad3(P[AA + 1], x, y, z - 1), grad3(P[BA + 1], x - 1, y, z - 1), u), L(grad3(P[AB + 1], x, y - 1, z - 1), grad3(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
/** giros: ruído "ridged" com o domínio torcido = sulcos sinuosos tipo cérebro */
function gyri(x, y, z, f = 3.1) {
  const wx = noise3(x * 1.3 + 5, y * 1.3, z * 1.3) * 0.55, wy = noise3(x * 1.3, y * 1.3 + 9, z * 1.3) * 0.55, wz = noise3(x * 1.3, y * 1.3, z * 1.3 + 13) * 0.55;
  const n = 1 - Math.abs(noise3((x + wx) * f, (y + wy) * f, (z + wz) * f) * 1.6);
  const n2 = 1 - Math.abs(noise3((x + wx) * f * 2.1 + 3, (y + wy) * f * 2.1, (z + wz) * f * 2.1) * 1.6);
  return Math.max(0, n) ** 2.2 * 0.8 + Math.max(0, n2) ** 2.5 * 0.2;
}
function useBrainGeo() {
  return useMemo(() => {
    const hemi = (side) => {
      const g = new THREE.SphereGeometry(1, 220, 160);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        // forma do hemisfério: comprido (z), achatado na base, face medial reta, lobo temporal embaixo na frente
        let X = x * 0.62, Y = y * 0.78, Z = z * 1.12;
        if (Y < 0) Y *= 0.72;
        const tempo = Math.exp(-((Z - 0.25) ** 2) * 6 - ((Y + 0.35) ** 2) * 10) * 0.16;
        X *= 1 + tempo * 1.8 * (x * side > 0 ? 1 : 0.2);
        if (X * side < 0.02) X = side * 0.02 + (X - side * 0.02) * 0.18; // face medial (fissura entre hemisférios)
        const nx = x, ny = y, nz = z;
        const d = gyri(X * 1.6 + side * 7, Y * 1.6, Z * 1.6);
        const medial = X * side < 0.06 ? 0.3 : 1;
        const amp = 0.085 * medial;
        X += nx * (d - 0.45) * amp; Y += ny * (d - 0.45) * amp; Z += nz * (d - 0.45) * amp;
        p.setXYZ(i, X + side * 0.035, Y, Z);
      }
      g.computeVertexNormals();
      return g;
    };
    const cereb = (() => {
      const g = new THREE.SphereGeometry(1, 140, 90);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const r = 1 + 0.035 * Math.sin(y * 46 + noise3(x * 2, y * 2, z * 2) * 4);
        p.setXYZ(i, x * 0.62 * r, y * 0.32 * r, z * 0.38 * r);
      }
      g.computeVertexNormals();
      return g;
    })();
    return { L: hemi(-1), R: hemi(1), cereb, stem: new THREE.CylinderGeometry(0.13, 0.09, 0.55, 40) };
  }, []);
}
function Brain3D({ t, s }) {
  const geo = useBrainGeo();
  const ry = Math.sin((t - s) * 1.15) * (15 * Math.PI / 180) - 0.95;
  const mat = <meshPhysicalMaterial color="#F3CFCB" roughness={0.5} clearcoat={0.35} clearcoatRoughness={0.4} sheen={0.6} sheenColor="#ffd9e2" />;
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 4, 5]} intensity={2.2} color="#fff3ea" />
      <directionalLight position={[-4, -1, -3]} intensity={2.4} color="#5aa0ff" />
      <pointLight position={[0, -2.5, 1]} intensity={6} color="#3d7bff" distance={8} />
      <group rotation={[0.18, ry, 0]} position={[0, 0.05, 0]}>
        <mesh geometry={geo.L}>{mat}</mesh>
        <mesh geometry={geo.R}>{mat}</mesh>
        <mesh geometry={geo.cereb} position={[0, -0.55, -0.72]} rotation={[0.35, 0, 0]}>{mat}</mesh>
        <mesh geometry={geo.stem} position={[0, -0.82, -0.32]} rotation={[0.5, 0, 0]}>{mat}</mesh>
      </group>
    </>
  );
}
const MAP = [
  '                                                                ',
  '        ######  ####          ####    ############              ',
  '   ############ ###          # ####################### ######   ',
  '  ##################       ##  ############################ #   ',
  '   ################        #   ############################     ',
  '     ##############           #####  #####################      ',
  '      ############           ##################### ######       ',
  '       ##########            ####################### ###        ',
  '        #######              ###  ###############    #          ',
  '         ####                 ################  ####   #        ',
  '          ###               ###########  #######  ##            ',
  '            ##              ############   ####     #           ',
  '             ####            ##########    ##      ##           ',
  '              ######           #######             ###  #       ',
  '              ########          ######              # ##        ',
  '               #######          #######                 ##      ',
  '                ######          ######              #######     ',
  '                 #####           #####             #########    ',
  '                 ####            ####              #########    ',
  '                 ###             ###                ##  ###     ',
  '                 ##                                       #     ',
  '                 ##                                             ',
];
const HOT = [[10, 5, '#2EE66B'], [19, 14, '#FFC83D'], [30, 3, '#3D8BFF'], [34, 4, '#9B5CFF'], [32, 11, '#FF4FA0'], [45, 9, '#FF8A3D'], [55, 5, '#2EE66B'], [55, 17, '#3D8BFF'], [9, 8, '#FF3B5C'], [35, 17, '#FFC83D']];
function WorldMap({ t, t0 }) {
  const step = 14.5, ox = (W - 64 * step) / 2;
  const dots = useMemo(() => { const out = []; MAP.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') out.push([x, y]); })); return out; }, []);
  return (
    <div style={{ position: 'absolute', left: 0, top: 1295, width: W, height: 330 }}>
      <svg width={W} height={330} style={{ overflow: 'visible' }}>
        {dots.map(([x, y], i) => {
          const at = t0 + (x / 64) * 1.1 + random(`d${i}`) * 0.25;
          const o = it(t, at, at + 0.25, 0, 1);
          return <circle key={i} cx={ox + x * step} cy={y * step} r={3} fill="#9DB4FF" opacity={0.15 + 0.5 * o} />;
        })}
        {HOT.map(([x, y, c], i) => {
          const at = t0 + 0.4 + i * 0.12;
          const o = it(t, at, at + 0.3, 0, 1, eBack);
          const ring = ((t - at) * 1.3) % 1;
          return (
            <g key={i} opacity={Math.min(1, o)}>
              <circle cx={ox + x * step} cy={y * step} r={6 + ring * 22} fill="none" stroke={c} strokeWidth={2} opacity={t > at ? (1 - ring) * 0.8 : 0} />
              <circle cx={ox + x * step} cy={y * step} r={7 * o} fill={c} style={{ filter: `drop-shadow(0 0 8px ${c})` }} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
const AREAS = [
  { n: 'Córtex visual', a: 95, b: 42, c: '#3D8BFF', x: 70, y: 470, side: 'L' },
  { n: 'Atenção', a: 40, b: 80, c: '#2EE66B', x: 720, y: 430, side: 'R' },
  { n: 'Auditivo', a: 40, b: 77, c: '#FFC83D', x: 70, y: 1000, side: 'L' },
  { n: 'Memória', a: 89, b: 61, c: '#9B5CFF', x: 720, y: 1040, side: 'R' },
  { n: 'Linguagem', a: null, b: 54, c: '#FF4FA0', x: 405, y: 1175, side: 'C' },
];
function SceneD({ t, s, cue, b }) {
  const sw = cue('dados', s + 1.6) - 0.1;
  const k = it(t, sw, sw + 0.9, 0, 1, Easing.inOut(Easing.cubic));
  const mapAt = cue('mundo', s + 2.6) - 1.0;
  const bin = it(t, s - 0.3, s + 0.5, 0, 1);
  return (
    <>
      <div style={{ position: 'absolute', left: 140, top: 1020, width: 800, height: 220, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(61,123,255,0.55), transparent)', filter: 'blur(30px)', opacity: bin }} />
      <div style={{ position: 'absolute', left: 90, top: 380, width: 900, height: 860, opacity: bin, transform: `scale(${0.85 + 0.15 * bin})`, filter: `blur(${(1 - bin) * 10}px)` }}>
        <ThreeCanvas width={900} height={860} camera={{ fov: 30, position: [0, 0.15, 5.3] }} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}>
          <Brain3D t={t} s={s} />
        </ThreeCanvas>
      </div>
      {AREAS.map((A, i) => {
        const at = s + 0.15 + i * 0.1 + (A.a == null ? sw - s : 0);
        const v = A.a == null ? A.b * it(t, sw, sw + 0.9, 0, 1) : mix(A.a, A.b, k) * it(t, at, at + 0.6, 0, 1);
        return (
          <div key={i} style={{ position: 'absolute', left: A.x, top: A.y, width: 270, ...glass('rgba(255,255,255,0.12)'), borderRadius: 18, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12, ...enter(t, at, 0.5) }}>
            <div style={{ width: 14, height: 14, borderRadius: 99, background: A.c, boxShadow: `0 0 ${10 + 6 * Math.sin(t * 5 + i)}px ${A.c}` }} />
            <span style={{ fontFamily: UI, fontWeight: 600, fontSize: 25, color: C.ink, flex: 1 }}>{A.n}</span>
            <span style={{ fontFamily: UI, fontWeight: 800, fontSize: 28, color: A.c, fontVariantNumeric: 'tabular-nums' }}>{Math.round(v)}%</span>
          </div>
        );
      })}
      <WorldMap t={t} t0={mapAt} />
      <Sfx at={s} name="riser" volume={0.12} />{AREAS.map((_, i) => <Sfx key={i} at={s + 0.15 + i * 0.1} name="pop" volume={0.1} />)}<Sfx at={sw} name="tick" volume={0.2} />
    </>
  );
}

// ---------------------------------------------------------------- E: análise segundo a segundo
const SECS = [100, 86, 74, 62, 43, 22];
const THC = ['#2EE66B', '#3D8BFF', '#9B5CFF', '#FF8A3D', '#FF4FA0', '#FF3B5C'];
function SceneE({ t, s, cue, b }) {
  const rowAt = cue('analise', s + 0.9) - 0.1;
  const gAt = cue('grafico', s + 2.6) - 0.25;
  const nAt = cue('antes', s + 3.8) - 0.6;
  const nv = mix(64, 89, it(t, nAt, nAt + 1.5, 0, 1, Easing.inOut(Easing.quad)));
  const crossed = nv >= 85;
  const ck = it(nv, 64, 89, 0, 1, Easing.linear);
  const sc = crossed ? C.green : lerpColor(C.red, C.yellow, Math.min(1, ck * 1.25));
  const crossT = nAt + 1.5 * 0.78;
  const pulse = crossed ? Math.max(0, 1 - (t - crossT) * 1.6) : 0;
  const f = (x) => { const xs = x * 5, i = Math.min(4, Math.floor(xs)), u = xs - i, e = u * u * (3 - 2 * u); return (mix(SECS[i], SECS[i + 1], e)) / 100 * 0.92 + 0.02; };
  const tw = 148, gap = (960 - 6 * tw) / 5;
  return (
    <>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 330, height: 120, ...glass('rgba(232,106,74,0.5)', 'rgba(232,106,74,0.18)'), display: 'flex', alignItems: 'center', gap: 24, padding: '0 34px', ...enter(t, s - 0.2) }}>
        <Star s={62} glow={8} />
        <span style={{ fontFamily: UI, fontWeight: 700, fontSize: 48, color: C.ink, letterSpacing: -1.5 }}>Seu próximo <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 58 }}>Reels</span></span>
      </div>
      {SECS.map((v, i) => {
        const at = rowAt + i * 0.1;
        const val = v * it(t, at + 0.1, at + 0.8, 0, 1) + (i === 0 ? 0 : 100 * (1 - it(t, at + 0.1, at + 0.8, 0, 1)) * 0);
        const c = retColor(v / 100);
        return (
          <div key={i} style={{ position: 'absolute', left: 60 + i * (tw + gap), top: 490, width: tw, ...enter(t, at, 0.45) }}>
            <div style={{ height: 230, borderRadius: 16, overflow: 'hidden', background: '#0A0D13', border: `1px solid ${c}88`, boxShadow: `0 0 26px ${THC[i]}40`, position: 'relative' }}>
              <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(120px 140px at 50% 45%, ${THC[i]}70, transparent 70%)` }} />
              <div style={{ position: 'absolute', left: tw / 2 - 26, top: 70, width: 52, height: 52, borderRadius: 99, background: `${THC[i]}cc` }} />
              <div style={{ position: 'absolute', left: tw / 2 - 46, top: 130, width: 92, height: 70, borderRadius: '46px 46px 8px 8px', background: `linear-gradient(180deg, ${THC[i]}88, transparent)` }} />
              <div style={{ position: 'absolute', left: 10, top: 8, fontFamily: UI, fontWeight: 700, fontSize: 22, color: '#fff' }}>{i + 1}s</div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 10, fontFamily: UI, fontWeight: 800, fontSize: 34, color: c, fontVariantNumeric: 'tabular-nums' }}>{Math.round(val)}%</div>
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 60, right: 60, top: 820, height: 430, ...glass(), padding: '26px 30px', ...enter(t, gAt - 0.1) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: UI, fontWeight: 600, fontSize: 24, color: C.mut }}>
          <span>Retenção <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 30, color: C.ink }}>prevista</span></span><span>100%</span>
        </div>
        <div style={{ marginTop: 18 }}>
          <LineChart id="gr" w={898} h={290} f={f} p={it(t, gAt, gAt + 1.5, 0, 1, Easing.inOut(Easing.quad))} grad={[[0, C.green], [0.5, C.yellow], [1, C.red]]} fillOpacity={0.3} width={6} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontFamily: UI, fontWeight: 600, fontSize: 20, color: C.dim }}>{['0s', '1s', '2s', '3s', '4s', '5s', '6s'].map((x) => <span key={x}>{x}</span>)}</div>
      </div>
      <div style={{ position: 'absolute', left: 230, right: 230, top: 1300, height: 230, borderRadius: 30, background: 'rgba(8,11,16,0.85)', border: `2px solid ${sc}`, boxShadow: `0 0 ${30 + pulse * 70 + Math.sin(t * 5) * 6}px ${sc}${crossed ? '99' : '55'}`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `scale(${1 + pulse * 0.06})`, ...enter(t, nAt - 0.3) }}>
        <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 26, letterSpacing: 5, color: C.mut }}>NOTA VIRAL</div>
        <div style={{ fontFamily: UI, fontWeight: 800, fontSize: 120, color: sc, lineHeight: 1, letterSpacing: -4, fontVariantNumeric: 'tabular-nums' }}>{Math.round(nv)}<span style={{ fontSize: 48, color: C.mut, letterSpacing: 0 }}>/100</span></div>
      </div>
      <Sfx at={s - 0.2} name="pop" volume={0.2} />{SECS.map((_, i) => <Sfx key={i} at={rowAt + i * 0.1} name="pop" volume={0.1} />)}
      <Sfx at={gAt} name="swipe" volume={0.25} /><Sfx at={crossT} name="ding" volume={0.28} />
    </>
  );
}

// ---------------------------------------------------------------- F: comentário VIRAL
function SceneF({ t, s, total }) {
  const ty = s + 0.15, word = 'VIRAL';
  const nT = Math.floor(it(t, ty, ty + 0.55, 0, word.length + 0.01, Easing.linear));
  const sent = ty + 0.85;
  const sp = it(t, sent, sent + 0.35, 0, 1, eBack);
  const toast = it(t, sent + 0.3, sent + 0.75, 0, 1, eBack);
  const end = it(t, total - 0.9, total - 0.05, 0, 1, Easing.inOut(Easing.cubic));
  return (
    <AbsoluteFill style={{ transform: `scale(${1 - 0.1 * end})`, opacity: 1 - end }}>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 330, height: 1270, ...glass(), borderRadius: 44, padding: 40, ...enter(t, s - 0.25) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
          <div style={{ width: 104, height: 104, borderRadius: 99, padding: 4, background: 'linear-gradient(140deg,#FFC83D,#FF3B5C,#9B5CFF)' }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 99, background: '#141821', display: 'grid', placeItems: 'center', border: '3px solid #05070A' }}><Star s={56} /></div>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 36, color: C.ink }}>criador.ia</div>
            <div style={{ fontFamily: UI, fontWeight: 500, fontSize: 24, color: C.mut }}>Reels · IA e automação</div>
          </div>
          <div style={{ padding: '14px 26px', borderRadius: 14, background: '#262A33', fontFamily: UI, fontWeight: 700, fontSize: 26, color: C.ink }}>Seguindo</div>
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '34px 0' }} />
        <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 30, color: C.ink, marginBottom: 26 }}>Comentários</div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ display: 'flex', gap: 18, marginBottom: 30, filter: 'blur(5px)', opacity: 0.55, ...enter(t, s - 0.1 + i * 0.09) }}>
            <div style={{ width: 62, height: 62, borderRadius: 99, background: ['#3D4660', '#4A3D60', '#3D604E', '#60503D'][i] }} />
            <div style={{ flex: 1 }}>
              <div style={{ width: 180, height: 18, borderRadius: 9, background: '#5A6275', marginBottom: 12 }} />
              <div style={{ width: [560, 420, 500, 360][i], height: 16, borderRadius: 8, background: '#3A4152' }} />
            </div>
          </div>
        ))}
        {sp > 0 ? (
          <div style={{ display: 'flex', gap: 18, marginBottom: 20, opacity: Math.min(1, sp), transform: `translateY(${(1 - sp) * 30}px) scale(${0.96 + 0.04 * sp})` }}>
            <div style={{ width: 62, height: 62, borderRadius: 99, background: 'linear-gradient(140deg,#2F7BFF,#9B5CFF)', display: 'grid', placeItems: 'center' }}><Ico n="user" s={34} c="#fff" /></div>
            <div><div style={{ fontFamily: UI, fontWeight: 700, fontSize: 24, color: C.mut }}>você</div><div style={{ fontFamily: UI, fontWeight: 800, fontSize: 34, color: C.ink, letterSpacing: 1 }}>VIRAL</div></div>
          </div>
        ) : null}
        <div style={{ position: 'absolute', left: 40, right: 40, bottom: 40, height: 96, borderRadius: 999, border: `1px solid ${nT > 0 ? 'rgba(47,123,255,0.8)' : 'rgba(255,255,255,0.14)'}`, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', padding: '0 16px 0 34px', boxShadow: nT > 0 ? '0 0 26px rgba(47,123,255,0.35)' : 'none' }}>
          <span style={{ flex: 1, fontFamily: UI, fontWeight: 700, fontSize: 34, color: sp > 0 ? C.dim : C.ink, letterSpacing: 1 }}>
            {sp > 0 ? 'Adicione um comentário...' : nT > 0 ? word.slice(0, nT) : <span style={{ color: C.dim, fontWeight: 500 }}>Adicione um comentário...</span>}
            {sp <= 0 && Math.floor(t * 3) % 2 === 0 ? <span style={{ color: C.blue }}>|</span> : null}
          </span>
          <div style={{ width: 70, height: 70, borderRadius: 99, background: nT >= word.length ? C.blue : '#262A33', display: 'grid', placeItems: 'center', transform: `scale(${t > sent - 0.1 && t < sent + 0.1 ? 0.88 : 1})` }}><Ico n="send" s={32} c="#fff" /></div>
        </div>
      </div>
      {toast > 0 ? (
        <div style={{ position: 'absolute', left: 150, right: 150, top: 1140, height: 120, borderRadius: 30, background: 'rgba(10,22,14,0.92)', border: `1px solid ${C.green}`, boxShadow: `0 0 40px ${C.green}55`, display: 'flex', alignItems: 'center', gap: 20, padding: '0 30px', transform: `scale(${toast})`, opacity: Math.min(1, toast) }}>
          <div style={{ width: 58, height: 58, borderRadius: 99, background: C.green, display: 'grid', placeItems: 'center' }}><Ico n="check" s={34} c="#05070A" w={3} /></div>
          <div style={{ fontFamily: UI, fontWeight: 700, fontSize: 32, color: C.ink, lineHeight: 1.15 }}>Enviado! <span style={{ fontWeight: 500, color: C.mut }}>Confere a sua</span> <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: 40, color: C.green }}>DM</span></div>
        </div>
      ) : null}
      {[0, 1, 2, 3, 4].map((i) => <Sfx key={i} at={ty + i * 0.11} name="type" volume={0.3} />)}
      <Sfx at={sent} name="swipe" volume={0.3} /><Sfx at={sent + 0.3} name="ding" volume={0.3} />
    </AbsoluteFill>
  );
}

// ---------------------------------------------------------------- composição
export function Virality({ scenes, voice, music, total }) {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const S = scenes.map((x) => x.start);
  const cueIn = (i) => (w, fb, n = 0) => { const ws = scenes[i].words.filter((x) => norm(x.text).startsWith(norm(w))); const x = ws[n] || ws[0]; return x ? x.start : fb; };
  // limite entre cenas: um pouco antes da 1ª palavra da próxima fala
  const Bd = S.map((x, i) => (i === 0 ? -0.3 : x - 0.15));
  const end = (i) => (i === S.length - 1 ? total + 1 : Bd[i + 1] + 0.2);
  const tints = ['rgba(46,230,107,0.07)', 'rgba(139,92,255,0.09)', 'rgba(255,200,61,0.05)', 'rgba(61,123,255,0.12)', 'rgba(232,106,74,0.07)', 'rgba(47,123,255,0.08)'];
  const cur = Math.max(0, S.filter((x) => t >= x - 0.15).length - 1);
  const SC = [SceneA, SceneB, SceneC, SceneD, SceneE];
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Background t={t} total={total} tint={tints[cur]} />
      {SC.map((Comp, i) => (
        <Layer key={i} t={t} a={Bd[i]} b={end(i)} push={0.07}>
          <Comp t={t} s={S[i]} b={end(i)} cue={cueIn(i)} />
        </Layer>
      ))}
      <Layer t={t} a={Bd[5]} b={total + 1} push={0.03}><SceneF t={t} s={S[5]} total={total} /></Layer>
      <Caption t={t} scenes={scenes} total={total} light={it(t, S[2] - 0.15, S[2] - 0.03, 0, 1) * (1 - it(t, S[2] + 0.8, S[2] + 1.05, 0, 1, eIn))} />
      {SC.map((_, i) => (i ? <Sfx key={i} at={Bd[i] - 0.1} name="whoosh" volume={0.22} /> : null))}
      <Sfx at={Bd[5] - 0.1} name="whoosh" volume={0.22} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 15, durationInFrames - 40, durationInFrames], [0, 0.11, 0.11, 0], cl)} /> : null}
      <AbsoluteFill style={{ background: '#000', opacity: it(t, total - 0.35, total, 0, 1), pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
}
