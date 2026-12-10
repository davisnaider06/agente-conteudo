// Reel 720x1280: motion graphics de interface + mascote + narração + legenda palavra por palavra.
// Props: { script, brand, audio: [{ audio, words: [{text,start,end}], duration }] } (1 item de audio por cena)
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { Mascot } from './Mascot.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
// estilo visual: 'tech' (padrão: fundo da marca, brilho) ou 'creme' (fundo creme pontilhado, cards com borda preta e sombra dura)
let STYLE = 'tech';
const CREME = { bg: '#F3EEE3', surface: '#FFFFFF', muted: '#6B6B6B', light: '#141414' };
const ease = Easing.bezier(0.33, 1, 0.68, 1);
let BG = 'pontos';
// variação de layout por vídeo (dentro do creme): 0, 1 ou 2, sai do título do roteiro, para cada vídeo ter outra cara
let VAR = 0;
// paletas escolhidas pelo roteiro (look.palette): bg, surface, muted, light = texto, accent
const PALETTES = {
  neon_roxo: ['#0E0620', '#1C1035', '#9B8BC4', '#F6F0FF', '#B44CFF'],
  por_do_sol: ['#1A0B12', '#2A1420', '#C49A9A', '#FFF4EC', '#FF7A3D'],
  verde_menta: ['#06140F', '#10251C', '#8FB5A3', '#F0FFF7', '#2EE59D'],
  vermelho_forte: ['#140606', '#261010', '#C29090', '#FFF2F2', '#FF3B3B'],
  creme_laranja: ['#F4EDE1', '#FFFFFF', '#6E6458', '#1A1410', '#FF6A1A'],
  preto_amarelo: ['#0A0A0A', '#1A1A1A', '#A3A3A3', '#FFFFFF', '#FFD400'],
  rosa_choque: ['#16061A', '#26102C', '#C49AC8', '#FFF0FB', '#FF3EA5'],
  oceano_profundo: ['#041722', '#0B2637', '#8FB0C2', '#EEF8FF', '#3FD0FF'],
  terra_quente: ['#1C130C', '#2B1E14', '#B8A08A', '#FFF6EC', '#E0A458'],
  branco_minimal: ['#FAFAFA', '#FFFFFF', '#6B6B6B', '#111111', '#FF4D2E'],
  vinho_dourado: ['#1A0710', '#2A0F1C', '#C4A0AE', '#FFF5F0', '#E8B84A'],
  lima_eletrico: ['#0B0F04', '#172008', '#A8B88A', '#F8FFEC', '#B6FF2E'],
};

function useFonts(fonts) {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const fams = [...new Set([fonts.display, fonts.body, fonts.mono].filter(Boolean))];
    // uma folha por família: fonte que só tem peso 400 (ex.: Archivo Black) não derruba as outras
    const load = (href) => new Promise((res) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
      l.onload = () => res(true); l.onerror = () => res(false); document.head.appendChild(l);
    });
    const one = async (f) => (await load(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f)}:wght@400;500;700&display=block`))
      || load(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f)}&display=block`);
    const done = () => continueRender(handle);
    const t = setTimeout(done, 9000); // sem internet: segue com a fonte do sistema
    Promise.all([...fams.map(one), load(`https://fonts.googleapis.com/css2?${CAP_FONTS_CSS}&display=block`)])
      .then(() => document.fonts.ready)
      .then(() => Promise.all([...fams.map((f) => document.fonts.load(`700 40px "${f}"`)), document.fonts.load('400 40px "Permanent Marker"'), document.fonts.load('italic 800 40px "Playfair Display"'), document.fonts.load('400 40px "Bebas Neue"')]))
      .finally(() => { clearTimeout(t); done(); });
  }, []);
}

// legenda com várias fontes: palavra comum na fonte da marca; palavra-chave alterna marcador / serifa itálica / condensada
const CAP_FONTS_CSS = 'family=Permanent+Marker&family=Playfair+Display:ital,wght@1,800&family=Bebas+Neue';
const KEY_STYLES = [
  { fontFamily: '"Permanent Marker"', fontWeight: 400, rot: -4, scale: 1.18, upper: false },
  { fontFamily: '"Playfair Display"', fontStyle: 'italic', fontWeight: 800, rot: 0, scale: 1.22, upper: false },
  { fontFamily: '"Bebas Neue"', fontWeight: 400, rot: 2, scale: 1.35, upper: true },
];
const isKey = (w, hi) => {
  const t = w.replace(/[.,!?;:"“”]/g, '');
  return /\d/.test(t) || hi.includes(t.toLowerCase()) || /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}$/.test(t) || t.length >= 9;
};

const pop = (frame, fps, delay = 0) => spring({ frame: frame - delay, fps, config: { damping: 13, mass: 0.6 } });

// efeito sonoro curto num frame da cena
const Sfx = ({ at, name, volume = 0.35 }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={30} layout="none">
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
);

function Hi({ text = '', hi, color, underline, frame = 0 }) {
  if (!hi || !text.toLowerCase().includes(hi.toLowerCase())) return <>{text}</>;
  const i = text.toLowerCase().indexOf(hi.toLowerCase());
  const w = underline ? interpolate(frame, [14, 30], [0, 100], clamp) : 0;
  return <>{text.slice(0, i)}<span style={{ color, position: 'relative', display: 'inline-block' }}>{text.slice(i, i + hi.length)}
    {underline ? <span style={{ position: 'absolute', left: 0, bottom: -4, height: 8, width: `${w}%`, background: color, borderRadius: 4, opacity: 0.8 }} /> : null}
  </span>{text.slice(i + hi.length)}</>;
}

// ---------- fundo, topo, transição e legenda ----------
function Background({ c }) {
  const frame = useCurrentFrame();
  if (STYLE !== 'creme' && BG !== 'pontos') {
    const base = { background: c.bg };
    if (BG === 'aurora') return (
      <AbsoluteFill style={base}>
        {[0, 1, 2].map((k) => {
          const x = 50 + Math.sin(frame / (70 + k * 25) + k * 2) * 35, y = 30 + k * 22 + Math.cos(frame / (90 + k * 20) + k) * 12;
          return <div key={k} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: 620, height: 620, marginLeft: -310, marginTop: -310, borderRadius: '50%', background: k === 1 ? c.light : c.accent, opacity: k === 1 ? 0.07 : 0.26, filter: 'blur(110px)' }} />;
        })}
      </AbsoluteFill>
    );
    if (BG === 'grade') {
      const off = (frame * 2.2) % 60;
      return (
        <AbsoluteFill style={base}>
          <AbsoluteFill style={{ background: `linear-gradient(180deg, ${c.bg} 0%, ${c.accent}33 48%, ${c.bg} 49%)` }} />
          <div style={{ position: 'absolute', left: -400, right: -400, top: 640, height: 900, transform: 'perspective(500px) rotateX(62deg)', transformOrigin: 'top', backgroundImage: `linear-gradient(${c.accent}88 2px, transparent 2px), linear-gradient(90deg, ${c.accent}88 2px, transparent 2px)`, backgroundSize: '60px 60px', backgroundPosition: `0 ${off}px`, opacity: 0.55 }} />
          <div style={{ position: 'absolute', left: 260, top: 470, width: 200, height: 200, borderRadius: '50%', background: `linear-gradient(180deg, ${c.accent}, ${c.accent}00)`, opacity: 0.5, filter: 'blur(2px)' }} />
        </AbsoluteFill>
      );
    }
    if (BG === 'ondas') return (
      <AbsoluteFill style={base}>
        {Array.from({ length: 7 }, (_, k) => (
          <div key={k} style={{ position: 'absolute', left: -200, right: -200, top: 120 + k * 170, height: 90, borderRadius: 90, background: k % 2 ? c.accent : c.light, opacity: k % 2 ? 0.12 : 0.04, transform: `translateX(${Math.sin(frame / 40 + k) * 80}px) rotate(${-8 + Math.sin(frame / 60 + k) * 4}deg)` }} />
        ))}
      </AbsoluteFill>
    );
    if (BG === 'holofote') return (
      <AbsoluteFill style={base}>
        <AbsoluteFill style={{ background: `conic-gradient(from ${180 + Math.sin(frame / 50) * 14}deg at 50% -10%, transparent 0deg, ${c.accent}40 ${168}deg, ${c.light}22 180deg, ${c.accent}40 192deg, transparent 360deg)` }} />
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 100%, ${c.accent}22, transparent 60%)` }} />
      </AbsoluteFill>
    );
    if (BG === 'papel') return (
      <AbsoluteFill style={base}>
        <AbsoluteFill style={{ backgroundImage: `repeating-linear-gradient(0deg, ${c.muted}18 0 1px, transparent 1px 44px)`, backgroundPosition: `0 ${-frame * 0.4}px` }} />
        <div style={{ position: 'absolute', left: 70, top: 0, bottom: 0, width: 2, background: `${c.accent}55` }} />
      </AbsoluteFill>
    );
    if (BG === 'raios') return (
      <AbsoluteFill style={base}>
        <div style={{ position: 'absolute', left: -640, top: -640, width: 2000, height: 2560, background: `repeating-conic-gradient(from ${frame * 0.4}deg at 50% 50%, ${c.accent}22 0deg 9deg, transparent 9deg 18deg)` }} />
        <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 45%, transparent 20%, ${c.bg} 75%)` }} />
      </AbsoluteFill>
    );
  }
  if (STYLE === 'creme') return (
    <AbsoluteFill style={{ background: c.bg }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${c.light}30 1.6px, transparent 1.6px)`, backgroundSize: '26px 26px', backgroundPosition: `0 ${-frame * 0.25}px` }} />
    </AbsoluteFill>
  );
  const x = 50 + Math.sin(frame / 90) * 25, y = 35 + Math.cos(frame / 110) * 15;
  const dots = Array.from({ length: 14 }, (_, i) => {
    const sx = (i * 137) % 720, speed = 0.4 + (i % 5) * 0.18;
    const sy = 1280 - ((frame * speed + i * 211) % 1400);
    return <div key={i} style={{ position: 'absolute', left: sx, top: sy, width: 4 + (i % 3) * 2, height: 4 + (i % 3) * 2, borderRadius: 6, background: c.accent, opacity: 0.12 + (i % 4) * 0.05 }} />;
  });
  return (
    <AbsoluteFill style={{ background: c.bg }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${c.muted}33 1.4px, transparent 1.4px)`, backgroundSize: '28px 28px', backgroundPosition: `0 ${-frame * 0.3}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% ${y}%, ${c.accent}2e 0%, transparent 45%)` }} />
      {dots}
    </AbsoluteFill>
  );
}

function Top({ brand, idx, total, progress }) {
  const { colors: c, fonts: f } = brand;
  if (STYLE === 'creme') return (
    <div style={{ position: 'absolute', top: 50, left: 40, right: 40, display: 'flex', gap: 8 }}>
      {Array.from({ length: total }, (_, i) => {
        const on = i === idx, done = i < idx;
        return <div key={i} style={{ flex: on ? 2.2 : 1, height: 44, borderRadius: 12, border: `3px solid ${c.light}`, background: on ? c.accent : done ? c.light : '#fff', color: on ? '#fff' : done ? '#fff' : c.light, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.mono, fontWeight: 700, fontSize: 18, overflow: 'hidden', whiteSpace: 'nowrap' }}>{on ? `PARTE ${i + 1}` : i + 1}</div>;
      })}
    </div>
  );
  return (
    <div style={{ position: 'absolute', top: 54, left: 48, right: 48 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {Array.from({ length: total }, (_, i) => {
          const segP = Math.min(1, Math.max(0, progress * total - i));
          return <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: `${c.light}1f`, overflow: 'hidden' }}><div style={{ width: `${segP * 100}%`, height: '100%', background: c.accent }} /></div>;
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, fontFamily: f.mono, fontSize: 22, color: c.muted, letterSpacing: 1 }}>
        <span>{String(idx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
        <span>{brand.handle}</span>
      </div>
    </div>
  );
}

function Wipe({ c }) {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, 12], [-120, 120], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  if (frame > 12) return null;
  return <AbsoluteFill style={{ pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', top: -300, bottom: -300, width: 260, left: `${x + 40}%`, transform: 'rotate(18deg)', background: `linear-gradient(90deg, transparent, ${c.accent}55, ${c.accent}, ${c.accent}55, transparent)`, opacity: 0.9 }} />
  </AbsoluteFill>;
}

function chunks(words) {
  const out = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= 2 || /[.,!?;:]$/.test(w.text)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

// legenda em linha flexível: cada palavra ocupa o próprio espaço (o tamanho maior entra no layout, não só no
// transform), quebra linha sozinha e tem folga fixa entre palavras, então fontes diferentes nunca se sobrepõem
function Captions({ words, brand, highlight }) {
  const hi = (highlight || '').toLowerCase().split(/\s+/).filter(Boolean);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { colors: c, fonts: f } = brand;
  const groups = chunks(words);
  const gi = groups.findIndex((x, i) => t >= x[0].start - 0.05 && t < (groups[i + 1]?.[0].start ?? 1e9));
  const g = groups[gi];
  if (!g) return null;
  const s = pop(Math.round((t - g[0].start) * fps), fps);
  const creme = STYLE === 'creme';
  const base = creme ? 50 : 56;
  const row = { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 22, rowGap: 8, maxWidth: 600 };
  const items = g.map((w, i) => {
    const on = t >= w.start && t < (g[i + 1]?.start ?? w.end + 0.3);
    const k = isKey(w.text, hi) ? KEY_STYLES[(gi + i) % KEY_STYLES.length] : null;
    const txt = w.text;
    const long = txt.length > 10 ? 0.82 : 1; // palavra comprida encolhe para caber na linha
    if (k) return <span key={i} style={{
      display: 'inline-block', fontFamily: k.fontFamily, fontStyle: k.fontStyle, fontWeight: k.fontWeight, whiteSpace: 'nowrap',
      fontSize: Math.round(base * k.scale * long * (on ? 1.05 : 1)), lineHeight: 1.1, padding: '0 6px',
      textTransform: k.upper ? 'uppercase' : 'none', color: c.accent, transform: `rotate(${k.rot}deg)`,
      textShadow: creme ? 'none' : `0 3px 0 ${c.bg}, 0 0 18px ${c.bg}`,
    }}>{txt}</span>;
    return <span key={i} style={{
      display: 'inline-block', whiteSpace: 'nowrap', fontSize: Math.round(base * long), lineHeight: 1.12, padding: '0 8px', borderRadius: 10,
      color: creme ? (on ? c.accent : c.light) : (on ? c.bg : c.light), background: !creme && on ? c.accent : 'transparent',
      textTransform: creme ? 'none' : 'uppercase',
    }}>{txt}</span>;
  });
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 840, display: 'flex', justifyContent: 'center' }}>
      <div style={{
        ...row, transform: `scale(${0.85 + s * 0.15}) rotate(${creme ? 0 : (1 - s) * -3}deg)`, opacity: s,
        fontFamily: f.display, fontWeight: 700, color: c.light,
        ...(creme ? { background: '#fff', border: `3px solid ${c.light}`, boxShadow: `5px 5px 0 ${c.light}`, borderRadius: 16, padding: '10px 18px' }
          : { textShadow: `0 2px 18px ${c.bg}, 0 0 4px ${c.bg}` }),
      }}>{items}</div>
    </div>
  );
}

// ---------- peças de interface ----------
const Card = ({ c, children, style }) => (
  <div style={{ background: c.surface, borderRadius: STYLE === 'creme' ? 22 : 30, padding: 34,
    ...(STYLE === 'creme' ? { border: `3px solid ${c.light}`, boxShadow: `8px 8px 0 ${c.light}` } : { border: `2px solid ${c.light}1a`, boxShadow: `0 30px 60px rgba(0,0,0,.4), 0 0 0 1px ${c.accent}10` }),
    ...style, ...(STYLE === 'creme' && style?.borderColor ? { borderColor: c.light } : {}) }}>{children}</div>
);
const Tag = ({ brand, children }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: brand.fonts.mono, fontSize: 22, color: brand.colors.accent, border: `2px solid ${brand.colors.accent}66`, borderRadius: 40, padding: '8px 18px', letterSpacing: 1, textTransform: 'uppercase' }}>
    <i style={{ width: 10, height: 10, borderRadius: 5, background: brand.colors.accent }} />{children}
  </div>
);
const WinBar = ({ c, title }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
    {['#FF5F57', '#FEBC2E', '#28C840'].map((col) => <i key={col} style={{ width: 13, height: 13, borderRadius: 7, background: col }} />)}
    <span style={{ marginLeft: 12, fontSize: 18, color: c.muted, fontFamily: 'monospace' }}>{title}</span>
  </div>
);

// cursor que passa por alvos e clica: targets = [{x,y,at}] (at = frame do clique)
function Cursor({ targets, c, start = { x: 640, y: 700 } }) {
  const frame = useCurrentFrame();
  if (!targets.length) return null;
  let x = start.x, y = start.y, prev = { ...start, at: targets[0].at - 22 };
  for (const t of targets) {
    if (frame >= t.at) { x = t.x; y = t.y; prev = t; continue; }
    const k = interpolate(frame, [Math.max(prev.at + 2, t.at - 14), t.at], [0, 1], { ...clamp, easing: ease });
    x = prev.x + (t.x - prev.x) * k; y = prev.y + (t.y - prev.y) * k;
    break;
  }
  const last = [...targets].reverse().find((t) => frame >= t.at);
  const since = last ? frame - last.at : 99;
  const press = since < 5 ? 0.85 : 1;
  const show = interpolate(frame, [targets[0].at - 24, targets[0].at - 16], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: show, zIndex: 5, pointerEvents: 'none' }}>
      {since < 14 ? <div style={{ position: 'absolute', left: -26, top: -26, width: 52, height: 52, borderRadius: 26, border: `3px solid ${c.accent}`, transform: `scale(${0.4 + since / 10})`, opacity: 1 - since / 14 }} /> : null}
      <svg width="34" height="40" viewBox="0 0 34 40" style={{ transform: `scale(${press})`, transformOrigin: '0 0', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,.5))' }}>
        <path d="M2 2 L2 32 L10 25 L16 38 L22 35 L16 23 L27 23 Z" fill="#fff" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

const itemAt = (k, n, durFrames, start = 16) => Math.round(start + (k / Math.max(n, 1)) * (durFrames - start - 20) * 0.8);

// ---------- visuais por tipo de cena ----------
function Hook({ s, brand }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const words = (s.heading || '').split(' ');
  const hiWords = (s.highlight || '').toLowerCase().split(' ');
  return (
    <div style={{ position: 'absolute', top: [220, 330, 170][VAR], left: 52, right: 52, textAlign: VAR === 1 ? 'center' : 'left' }}>
      <div style={{ opacity: pop(frame, fps, 15), marginBottom: 34 }}><Tag brand={brand}>{s.tag || brand.name}</Tag></div>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: [84, 92, 100][VAR], lineHeight: 1.02, color: c.light, letterSpacing: -1.5 }}>
        {words.map((w, i) => {
          const p = pop(frame, fps, 4 + i * 3);
          const hot = s.highlight && hiWords.includes(w.toLowerCase().replace(/[.,!?]/g, ''));
          return <span key={i} style={{ display: 'inline-block', marginRight: 20, opacity: p, transform: `translateY(${(1 - p) * 50}px) rotate(${(1 - p) * 6}deg)`, color: hot ? c.bg : c.light, background: hot ? c.accent : 'transparent', padding: hot ? '0 10px' : 0, borderRadius: 12 }}>{w}</span>;
        })}
        <span style={{ display: 'inline-block', width: 6, height: 70, background: c.accent, opacity: frame % 20 < 10 ? 1 : 0, verticalAlign: 'middle' }} />
      </div>
      {words.map((_, i) => i % 2 === 0 ? <Sfx key={i} at={4 + i * 3} name="tick" volume={0.25} /> : null)}
    </div>
  );
}

const ROW = 80;
function List({ s, brand, dur, numbered }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const items = s.items.slice(0, 5);
  const enter = pop(frame, fps);
  const ats = items.map((_, k) => itemAt(k, items.length, dur));
  return (
    <div style={{ position: 'absolute', top: VAR === 2 ? 260 : 196, left: 44, right: 44, opacity: enter, transform: `translateY(${(1 - enter) * 60}px)` }}>
      <Card c={c} style={VAR === 1 ? { background: 'transparent', border: 'none', boxShadow: 'none', padding: 8 } : VAR === 2 ? { transform: 'rotate(-1.5deg)' } : undefined}>
        <WinBar c={c} title={(s.tag || (numbered ? 'passo-a-passo' : 'checklist')).toLowerCase()} />
        <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 46, color: c.light, lineHeight: 1.1, marginBottom: 22 }}><Hi text={s.heading} hi={s.highlight} color={c.accent} underline frame={frame} /></div>
        <div style={{ position: 'relative' }}>
          {numbered ? <div style={{ position: 'absolute', left: 21, top: ROW / 2, width: 3, height: interpolate(frame, [ats[0], ats[ats.length - 1] || 1], [0, (items.length - 1) * ROW], clamp), background: c.accent }} /> : null}
          {items.map((it, k) => {
            const p = pop(frame, fps, ats[k] - 6);
            const done = frame >= ats[k];
            return (
              <div key={k} style={{ height: ROW, display: 'flex', alignItems: 'center', gap: 20, borderTop: numbered ? 'none' : `1px solid ${c.light}14`, opacity: 0.25 + p * 0.75, transform: `translateX(${(1 - p) * -40}px)` }}>
                <div style={{ width: 46, height: 46, flex: '0 0 46px', borderRadius: numbered ? 23 : 12, background: done ? c.accent : c.surface, border: `2px solid ${c.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.mono, fontSize: 20, fontWeight: 700, color: c.bg, transform: `scale(${done ? 1 + Math.max(0, 0.25 - (frame - ats[k]) * 0.04) : 1})`, zIndex: 1 }}>
                  {numbered ? <span style={{ color: done ? c.bg : c.accent }}>{String(k + 1).padStart(2, '0')}</span> : done ? '✓' : ''}
                </div>
                <div style={{ fontFamily: f.body, fontSize: 32, color: done ? c.light : c.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it}</div>
              </div>
            );
          })}
          <Cursor c={c} targets={ats.map((at, k) => ({ x: 30, y: k * ROW + ROW / 2, at }))} start={{ x: 500, y: 420 }} />
        </div>
      </Card>
      {ats.map((at, k) => <Sfx key={k} at={at} name="click" volume={0.5} />)}
    </div>
  );
}

function Stat({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const raw = s.stat || '';
  const m = raw.match(/(\d+(?:[.,]\d+)?)/);
  const target = m ? parseFloat(m[1].replace(',', '.')) : 0;
  const end = Math.min(dur * 0.5, 50);
  const k = interpolate(frame, [8, end], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });
  const dec = m && (m[1].includes(',') || m[1].includes('.')) ? 1 : 0;
  const num = m ? raw.replace(m[1], (target * k).toFixed(dec).replace('.', ',')) : raw;
  const pct = /%/.test(raw) ? Math.min(target, 100) / 100 : 0.75;
  const R = 230, L = 2 * Math.PI * R;
  const enter = pop(frame, fps);
  return (
    <div style={{ position: 'absolute', top: 170, left: 0, right: 0, textAlign: 'center', opacity: enter }}>
      <Tag brand={brand}>{s.tag || 'dado'}</Tag>
      {VAR === 1 ? (
        <div style={{ margin: '40px 50px 30px' }}>
          <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: num.length > 5 ? 170 : 240, color: c.light, letterSpacing: -6, lineHeight: 1, transform: `scale(${interpolate(frame, [0, 4, 8, end, end + 5, end + 14], [1, 0.92, 1, 1, 1.11, 1], clamp)})` }}>{num}</div>
          <div style={{ height: 26, borderRadius: 13, border: `3px solid ${c.light}`, marginTop: 24, overflow: 'hidden', background: c.surface }}>
            <div style={{ width: `${pct * k * 100}%`, height: '100%', background: c.accent }} />
          </div>
        </div>
      ) : (
      <div style={{ position: 'relative', width: 500, height: 500, margin: '10px auto 0' }}>
        <svg width="500" height="500" viewBox="0 0 500 500" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
          <circle cx="250" cy="250" r={R} stroke={`${c.light}14`} strokeWidth="14" fill="none" />
          <circle cx="250" cy="250" r={R} stroke={c.accent} strokeWidth="14" fill="none" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - pct * k)} style={{ filter: `drop-shadow(0 0 12px ${c.accent})` }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.display, fontWeight: 700, fontSize: num.length > 5 ? 120 : 170, color: c.light, letterSpacing: -4, transform: `scale(${interpolate(frame, [0, 4, 8, end, end + 5, end + 14], [1, 0.92, 1, 1, 1.11, 1], clamp)})` }}>{num}</div>
      </div>
      )}
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 44, color: c.light, lineHeight: 1.15, padding: '0 50px', marginTop: -20, opacity: pop(frame, fps, 18) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} /></div>
      {s.items[0] ? <div style={{ fontFamily: f.mono, fontSize: 20, color: c.muted, marginTop: 14, opacity: pop(frame, fps, 30) }}>{s.items[0]}</div> : null}
      <Sfx at={end} name="ding" volume={0.35} />
    </div>
  );
}

function Chat({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const items = s.items.slice(0, 4);
  const enter = pop(frame, fps);
  const ats = items.map((_, k) => itemAt(k, items.length, dur, 34));
  // mensagem do cliente sendo digitada na caixa de texto
  const typingIdx = items.findIndex((_, k) => k % 2 === 0 && frame >= ats[k] - 28 && frame < ats[k]);
  const typed = typingIdx >= 0 ? items[typingIdx].slice(0, Math.floor(interpolate(frame, [ats[typingIdx] - 28, ats[typingIdx] - 6], [0, items[typingIdx].length], clamp))) : '';
  const sfx = [];
  items.forEach((_, k) => {
    if (k % 2 === 0) for (let t = ats[k] - 28; t < ats[k] - 6; t += 3) sfx.push(<Sfx key={`t${k}-${t}`} at={t} name="tick" volume={0.18} />);
    sfx.push(<Sfx key={`p${k}`} at={ats[k]} name="pop" volume={0.35} />);
  });
  return (
    <div style={{ position: 'absolute', top: 170, left: 56, right: 56, opacity: enter, transform: `scale(${0.9 + enter * 0.1})` }}>
      <Card c={c} style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '22px 28px', borderBottom: `1px solid ${c.light}14` }}>
          <div style={{ width: 52, height: 52, borderRadius: 26, background: c.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.mono, fontWeight: 700, color: c.bg, fontSize: 22 }}>IA</div>
          <div>
            <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 28, color: c.light }}>{s.heading || 'Agente de IA'}</div>
            <div style={{ fontFamily: f.mono, fontSize: 18, color: c.accent }}>● online</div>
          </div>
        </div>
        <div style={{ padding: 24, height: 420, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 14 }}>
          {items.map((it, k) => {
            const at = ats[k];
            const me = k % 2 === 0;
            const typingDots = !me && frame >= at - 18 && frame < at;
            const p = pop(frame, fps, at);
            if (typingDots) return <div key={k} style={{ alignSelf: 'flex-start', background: `${c.light}14`, borderRadius: 22, padding: '14px 22px', fontSize: 30, color: c.muted, letterSpacing: 4 }}>{'•'.repeat(1 + (Math.floor(frame / 5) % 3))}</div>;
            if (frame < at) return null;
            return (
              <div key={k} style={{
                alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '82%', opacity: p, transform: `translateY(${(1 - p) * 24}px) scale(${0.8 + p * 0.2})`, transformOrigin: me ? 'right bottom' : 'left bottom',
                background: me ? c.accent : `${c.light}14`, color: me ? c.bg : c.light, borderRadius: 24,
                borderBottomRightRadius: me ? 6 : 24, borderBottomLeftRadius: me ? 24 : 6,
                padding: '15px 22px', fontFamily: f.body, fontSize: 27, lineHeight: 1.3,
              }}>{it}</div>
            );
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', borderTop: `1px solid ${c.light}14` }}>
          <div style={{ flex: 1, background: `${c.light}0f`, borderRadius: 30, padding: '14px 22px', fontFamily: f.body, fontSize: 24, color: typed ? c.light : c.muted, whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {typed || 'Mensagem'}{typed ? <span style={{ opacity: frame % 14 < 7 ? 1 : 0, color: c.accent }}>|</span> : null}
          </div>
          <div style={{ width: 54, height: 54, borderRadius: 27, background: c.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', color: c.bg, fontSize: 26, fontWeight: 700 }}>➤</div>
        </div>
      </Card>
      {sfx}
    </div>
  );
}

function Compare({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const half = Math.ceil(s.items.length / 2);
  const cols = [['ANTES', s.items.slice(0, half)], ['DEPOIS', s.items.slice(half)]];
  const turn = Math.round(dur * 0.42);
  return (
    <div style={{ position: 'absolute', top: 190, left: 36, right: 36 }}>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 48, color: c.light, lineHeight: 1.1, marginBottom: 28, opacity: pop(frame, fps) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} underline frame={frame} /></div>
      <div style={{ display: 'flex', gap: 18 }}>
        {cols.map(([label, list], ci) => {
          const base = ci === 0 ? 6 : turn;
          const p = pop(frame, fps, base);
          const dim = ci === 0 && frame > turn ? 0.55 : 1;
          return (
            <Card key={ci} c={c} style={{ flex: 1, padding: 24, opacity: p * dim, transform: `translateY(${(1 - p) * 60}px) rotate(${(1 - p) * (ci ? 4 : -4)}deg) scale(${ci && frame > turn ? 1.03 : 1})`, borderColor: ci ? c.accent : `${c.light}1a`, background: ci ? `${c.accent}14` : c.surface }}>
              <div style={{ fontFamily: f.mono, fontSize: 22, color: ci ? c.accent : c.muted, letterSpacing: 2, marginBottom: 12 }}>{ci ? '✓ ' : '✕ '}{label}</div>
              {list.map((it, k) => {
                const at = base + 10 + k * 9;
                const strike = ci === 0 ? interpolate(frame, [turn - 14 + k * 4, turn - 4 + k * 4], [0, 100], clamp) : 0;
                return (
                  <div key={k} style={{ position: 'relative', fontFamily: f.body, fontSize: 25, color: ci ? c.light : c.muted, lineHeight: 1.3, padding: '12px 0', borderTop: `1px solid ${c.light}14`, opacity: pop(frame, fps, at) }}>
                    {it}
                    {ci === 0 ? <span style={{ position: 'absolute', left: 0, top: '50%', height: 3, width: `${strike}%`, background: '#FF5F57' }} /> : null}
                  </div>
                );
              })}
            </Card>
          );
        })}
      </div>
      <Sfx at={turn} name="whoosh" volume={0.3} />
    </div>
  );
}

function Cta({ s, brand }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const clickAt = 34;
  const pressed = frame >= clickAt && frame < clickAt + 6;
  const pulse = 1 + Math.sin(frame / 6) * 0.03;
  return (
    <div style={{ position: 'absolute', top: 230, left: 52, right: 52, textAlign: 'center' }}>
      {brand.logo ? <Img src={brand.logo} style={{ height: 70, objectFit: 'contain', opacity: pop(frame, fps), marginBottom: 40, filter: STYLE === 'creme' ? 'brightness(0)' : undefined }} /> : null /* logo branco some no creme: vira preto */}
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 62, color: c.light, lineHeight: 1.08, opacity: pop(frame, fps, 4) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} underline frame={frame} /></div>
      <div style={{ position: 'relative', display: 'inline-block', marginTop: 50 }}>
        <div style={{ padding: '24px 44px', borderRadius: 60, background: c.accent, color: c.bg, fontFamily: f.display, fontWeight: 700, fontSize: 36, transform: `scale(${pop(frame, fps, 14) * (pressed ? 0.92 : pulse)})`, boxShadow: `0 0 ${frame > clickAt ? 50 : 0}px ${c.accent}` }}>{s.items[0] || 'Comente "EU QUERO"'}</div>
        <Cursor c={c} targets={[{ x: 200, y: 50, at: clickAt }]} start={{ x: 420, y: 260 }} />
      </div>
      <div style={{ fontFamily: f.mono, fontSize: 28, color: c.muted, marginTop: 36, opacity: pop(frame, fps, 22) }}>{brand.handle}</div>
      <Sfx at={clickAt} name="click" volume={0.5} />
      <Sfx at={clickAt + 2} name="ding" volume={0.3} />
    </div>
  );
}

// imagem de fundo da cena: zoom lento (Ken Burns) + véu na cor do fundo para o texto continuar legível
function SceneImage({ src, c, dur, idx, visual }) {
  const frame = useCurrentFrame();
  const k = frame / Math.max(dur, 1);
  const zoom = 1.08 + k * 0.12;
  const dx = (idx % 2 ? -1 : 1) * k * 24, dy = -k * 18;
  const open = visual === 'hook' || visual === 'cta'; // abertura e CTA mostram mais a foto
  const fade = interpolate(frame, [0, 10], [0, 1], clamp);
  if (STYLE === 'creme') return (
    <AbsoluteFill style={{ opacity: fade }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom}) translate(${dx}px, ${dy}px)`, filter: 'saturate(0.85)' }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${c.bg}d9 0%, ${c.bg}${open ? '99' : 'c7'} 40%, ${c.bg}${open ? 'b3' : 'd9'} 70%, ${c.bg}f2 100%)` }} />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom}) translate(${dx}px, ${dy}px)` }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${c.bg}e6 0%, ${c.bg}${open ? '73' : 'b8'} 38%, ${c.bg}${open ? '99' : 'cc'} 68%, ${c.bg}f7 100%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 40%, ${c.accent}22 0%, transparent 60%)` }} />
    </AbsoluteFill>
  );
}

const VISUALS = { hook: Hook, list: List, steps: (p) => <List {...p} numbered />, stat: Stat, chat: Chat, compare: Compare, cta: Cta };

function Scene({ s, a, brand, idx, total, dur, startFrame, totalFrames }) {
  const frame = useCurrentFrame();
  const V = VISUALS[s.visual] || Hook;
  const { fps } = useVideoConfig();
  const inK = interpolate(frame, [0, 10], [0, 1], { ...clamp, easing: ease });
  // ritmo: "soco" de zoom nas palavras-chave (destaque, números) e reenquadramento no meio de cenas longas
  const hi = (s.highlight || '').toLowerCase().split(/\s+/).filter(Boolean);
  const norm = (w) => w.toLowerCase().replace(/[.,!?;:"]/g, '');
  const keys = a.words.filter((w) => /\d/.test(w.text) || hi.includes(norm(w.text)) || /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}$/.test(w.text.replace(/[.,!?]/g, ''))).map((w) => Math.round(w.start * fps));
  const punch = keys.reduce((acc, kf) => acc + (frame >= kf && frame < kf + 12 ? Math.sin(((frame - kf) / 12) * Math.PI) * 0.035 : 0), 0);
  const mid = dur > 150 ? Math.round(dur * 0.5) : null;
  const re = mid ? interpolate(frame, [mid, mid + 10], [0, 1], { ...clamp, easing: ease }) : 0;
  const zoom = 0.94 + inK * 0.06 + (frame / dur) * 0.025 + punch + re * 0.035; // entra e vai aproximando devagar (câmera)
  const shake = punch > 0 ? Math.sin(frame * 2.3) * punch * 90 : 0;
  const shiftY = re * -14;
  // entrada varia por cena: zoom com desfoque, desliza da lateral, cai de cima grande, gira
  const variant = idx === 0 ? 0 : idx % 4;
  const o = 1 - inK;
  const enterT = [
    `translateX(${shake}px)`,
    `translateX(${o * (idx % 8 < 4 ? 160 : -160) + shake}px)`,
    `translateX(${shake}px) scale(${1 + o * 0.3})`,
    `translate(${shake}px, ${o * 90}px) rotate(${o * -7}deg)`,
  ][variant];
  return (
    <AbsoluteFill>
      {a.audio ? <Audio src={staticFile(a.audio)} /> : null}
      {idx > 0 ? <Sfx at={0} name="whoosh" volume={0.3} /> : null}
      {mid ? <Sfx at={mid} name="pop" volume={0.18} /> : null}
      {s.img ? <SceneImage src={s.img} c={brand.colors} dur={dur} idx={idx} visual={s.visual} /> : null}
      <AbsoluteFill style={{ opacity: Math.min(1, inK * 1.6), transform: `${enterT} translateY(${shiftY}px) scale(${zoom})`, filter: `blur(${(1 - inK) * (variant === 0 ? 8 : 3)}px)` }}>
        <V s={{ ...s, items: s.items || [] }} brand={brand} dur={dur} />
      </AbsoluteFill>
      <Top brand={brand} idx={idx} total={total} progress={(startFrame + frame) / totalFrames} />
      <Captions words={a.words} brand={brand} highlight={s.highlight} />
      {idx > 0 ? <Wipe c={brand.colors} /> : null}
      {idx > 0 ? <AbsoluteFill style={{ pointerEvents: 'none', background: STYLE === 'creme' ? '#fff' : brand.colors.accent, opacity: interpolate(frame, [0, 6], [0.28, 0], clamp) }} /> : null}
    </AbsoluteFill>
  );
}

// mascote enviado pelo cliente (imagem): pula ao andar, estica/achata, balança ao falar, pula na comemoração
function ImgMascot({ src, frame, walking, dir, pose, poseT, talking }) {
  const hop = walking ? Math.abs(Math.sin(frame / 3.2)) * 26 : 0;
  const jumpK = pose === 'jump' || pose === 'cheer' ? Math.max(0, Math.sin(Math.min(poseT, 36) / 36 * Math.PI)) : (pose === 'wave' ? Math.max(0, Math.sin(poseT / 5)) * 0.25 : 0);
  const sq = walking ? 1 + Math.sin(frame / 1.6) * 0.06 : 1 + Math.sin(frame / 14) * 0.025;
  const tilt = talking ? Math.sin(frame / 3) * 4 : walking ? Math.sin(frame / 3.2) * 6 : pose === 'point' ? -8 : 0;
  return (
    <div style={{ width: 200, height: 240, position: 'relative' }}>
      <div style={{ position: 'absolute', left: 30, right: 30, bottom: 6, height: 14, borderRadius: '50%', background: 'rgba(0,0,0,0.35)', transform: `scaleX(${1 - jumpK * 0.4})` }} />
      <Img src={staticFile(src)} style={{ position: 'absolute', left: 0, bottom: 14, width: 200, transformOrigin: '50% 100%',
        transform: `translateY(${-hop - jumpK * 60}px) scaleX(${dir * (2 - sq)}) scaleY(${sq}) rotate(${tilt}deg)` }} />
    </div>
  );
}

// mascote atravessa o vídeo: anda até um lugar novo a cada cena e reage ao conteúdo
const SPOTS = [70, 450, 110, 470, 90, 430, 120, 460];
function MascotLayer({ script, audio, starts, durs, brand }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  let i = starts.findIndex((st, k) => frame >= st && frame < st + durs[k]);
  if (i < 0) i = starts.length - 1;
  const f = frame - starts[i];
  const s = script.scenes[i];
  const isCta = s.visual === 'cta';
  const to = isCta ? 265 : SPOTS[i % SPOTS.length];
  const from = i === 0 ? -260 : (script.scenes[i - 1].visual === 'cta' ? 265 : SPOTS[(i - 1) % SPOTS.length]);
  const W = 28;
  const k = interpolate(f, [0, W], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const x = from + (to - from) * k;
  const walking = f < W && Math.abs(to - from) > 5;
  const dir = walking ? Math.sign(to - from) : (x < 300 ? 1 : -1);
  let pose = 'idle', poseT = f - W;
  if (!walking) {
    if (s.visual === 'hook' || isCta) pose = isCta ? 'cheer' : 'wave';
    else if (s.visual === 'stat') { const end = Math.min(durs[i] * 0.5, 50); pose = f >= end && f < end + 40 ? 'jump' : 'idle'; poseT = f - end; }
    else if (['list', 'steps', 'compare'].includes(s.visual)) pose = 'point';
  }
  const t = f / fps;
  const talking = audio[i].words.some((w) => t >= w.start && t < w.end);
  const enter = i === 0 ? interpolate(f, [0, 8], [0, 1], clamp) : 1;
  return (
    <div style={{ position: 'absolute', left: x, top: 985, opacity: enter }}>
      {brand.mascotImg
        ? <ImgMascot src={brand.mascotImg} frame={frame} walking={walking} dir={dir} pose={pose} poseT={poseT} talking={talking} />
        : <Mascot frame={frame} walk={walking ? 1 : 0} dir={dir} pose={pose} poseT={poseT} talking={talking} c={brand.colors} size={180} />}
    </div>
  );
}

// trilha baixa por baixo da voz: abaixa quando tem fala, sobe um pouco nas pausas
function Music({ src, audio, starts, fps }) {
  const vol = (f) => {
    let i = starts.findIndex((st, k) => f >= st && (k === starts.length - 1 || f < starts[k + 1]));
    if (i < 0) i = 0;
    const t = (f - starts[i]) / fps;
    let dist = 9;
    for (const w of audio[i].words) {
      if (t >= w.start && t <= w.end) { dist = 0; break; }
      dist = Math.min(dist, Math.abs(t - w.start), Math.abs(t - w.end));
    }
    return 0.1 + 0.1 * Math.min(1, Math.max(0, (dist - 0.12) / 0.35));
  };
  return <Audio src={staticFile(src)} volume={vol} />;
}

export function Reel({ script, brand: rawBrand, audio, music }) {
  STYLE = rawBrand.style === 'creme' ? 'creme' : 'tech';
  const look = rawBrand.look;
  BG = STYLE !== 'creme' && look?.background ? look.background : 'pontos';
  const pal = STYLE !== 'creme' && look && PALETTES[look.palette];
  VAR = [...(script.title || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 3;
  const brand = STYLE === 'creme' ? { ...rawBrand, colors: { ...rawBrand.colors, ...CREME, accent: '#FF6A1A' } } // creme aprovado: laranja fixo para todos os clientes
    : pal ? { ...rawBrand, colors: { bg: pal[0], surface: pal[1], muted: pal[2], light: pal[3], accent: pal[4] }, fonts: { ...rawBrand.fonts, display: look.font || rawBrand.fonts.display }, mascot: look.mascot === false ? false : rawBrand.mascot }
    : rawBrand;
  useFonts(brand.fonts);
  const { fps } = useVideoConfig();
  const durs = audio.map((a) => Math.ceil(a.duration * fps));
  const total = durs.reduce((a, b) => a + b, 0);
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ fontFamily: brand.fonts.body, overflow: 'hidden' }}>
      <Background c={brand.colors} />
      {music ? <Music src={music} audio={audio} starts={starts} fps={fps} /> : null}
      {script.scenes.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={durs[i]}>
          <Scene s={s} a={audio[i]} brand={brand} idx={i} total={script.scenes.length} dur={durs[i]} startFrame={starts[i]} totalFrames={total} />
        </Sequence>
      ))}
      {brand.mascot === false ? null : <MascotLayer script={script} audio={audio} starts={starts} durs={durs} brand={brand} />}
    </AbsoluteFill>
  );
}
