// Reel 720x1280: motion graphics de interface + narração + legenda palavra por palavra.
// Props: { script, brand, audio: [{ audio, words: [{text,start,end}], duration }] } (1 item de audio por cena)
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

function useFonts(fonts) {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const fams = [...new Set([fonts.display, fonts.body, fonts.mono].filter(Boolean))];
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${fams.map((f) => `family=${encodeURIComponent(f)}:wght@400;500;700`).join('&')}&display=block`;
    document.head.appendChild(link);
    const done = () => continueRender(handle);
    const t = setTimeout(done, 8000); // sem internet: segue com a fonte do sistema
    link.onload = () => document.fonts.ready.then(() => Promise.all(fams.map((f) => document.fonts.load(`700 40px "${f}"`)))).finally(() => { clearTimeout(t); done(); });
    link.onerror = () => { clearTimeout(t); done(); };
  }, []);
}

// destaca a palavra (ou trecho) de highlight dentro de um texto
function Hi({ text = '', hi, color }) {
  if (!hi || !text.toLowerCase().includes(hi.toLowerCase())) return <>{text}</>;
  const i = text.toLowerCase().indexOf(hi.toLowerCase());
  return <>{text.slice(0, i)}<span style={{ color }}>{text.slice(i, i + hi.length)}</span>{text.slice(i + hi.length)}</>;
}

const pop = (frame, fps, delay = 0) => spring({ frame: frame - delay, fps, config: { damping: 14, mass: 0.6 } });

// ---------- fundo, topo e legenda ----------
function Background({ c }) {
  const frame = useCurrentFrame();
  const x = 50 + Math.sin(frame / 90) * 25, y = 35 + Math.cos(frame / 110) * 15;
  return (
    <AbsoluteFill style={{ background: c.bg }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${c.muted}33 1.4px, transparent 1.4px)`, backgroundSize: '28px 28px', backgroundPosition: `0 ${-frame * 0.3}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${x}% ${y}%, ${c.accent}2e 0%, transparent 45%)` }} />
    </AbsoluteFill>
  );
}

function Top({ brand, idx, total, progress }) {
  const { colors: c, fonts: f } = brand;
  return (
    <div style={{ position: 'absolute', top: 54, left: 48, right: 48 }}>
      <div style={{ height: 6, borderRadius: 3, background: `${c.light}1f`, overflow: 'hidden' }}>
        <div style={{ width: `${progress * 100}%`, height: '100%', background: c.accent }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, fontFamily: f.mono, fontSize: 22, color: c.muted, letterSpacing: 1 }}>
        <span>{String(idx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
        <span>{brand.handle}</span>
      </div>
    </div>
  );
}

function chunks(words) {
  const out = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= 3 || /[.,!?;:]$/.test(w.text)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

function Captions({ words, brand }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const { colors: c, fonts: f } = brand;
  const groups = chunks(words);
  const g = groups.find((x, i) => t >= x[0].start - 0.05 && t < (groups[i + 1]?.[0].start ?? 1e9)) ;
  if (!g) return null;
  const since = Math.round((t - g[0].start) * fps);
  const s = pop(since, fps);
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 905, display: 'flex', justifyContent: 'center' }}>
      <div style={{
        transform: `scale(${0.85 + s * 0.15})`, opacity: s, textAlign: 'center',
        fontFamily: f.display, fontWeight: 700, fontSize: 58, lineHeight: 1.1, textTransform: 'uppercase',
        color: c.light, textShadow: '0 4px 24px rgba(0,0,0,.65)',
      }}>
        {g.map((w, i) => {
          const on = t >= w.start && t < (g[i + 1]?.start ?? w.end + 0.3);
          return <span key={i} style={{ color: on ? c.accent : c.light, marginRight: 14, display: 'inline-block' }}>{w.text}</span>;
        })}
      </div>
    </div>
  );
}

// ---------- visuais por tipo de cena ----------
const Card = ({ c, children, style }) => (
  <div style={{ background: c.surface, border: `2px solid ${c.light}1a`, borderRadius: 30, padding: 34, boxShadow: '0 30px 60px rgba(0,0,0,.35)', ...style }}>{children}</div>
);
const Tag = ({ brand, children }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: brand.fonts.mono, fontSize: 22, color: brand.colors.accent, border: `2px solid ${brand.colors.accent}66`, borderRadius: 40, padding: '8px 18px', letterSpacing: 1, textTransform: 'uppercase' }}>
    <i style={{ width: 10, height: 10, borderRadius: 5, background: brand.colors.accent }} />{children}
  </div>
);
// quando cada item aparece: espalhado ao longo da fala da cena
const itemAt = (k, n, durFrames) => Math.round(10 + (k / Math.max(n, 1)) * durFrames * 0.7);

function Hook({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const words = (s.heading || '').split(' ');
  return (
    <div style={{ position: 'absolute', top: 230, left: 52, right: 52 }}>
      <div style={{ opacity: pop(frame, fps), marginBottom: 34 }}><Tag brand={brand}>{s.tag || brand.name}</Tag></div>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 82, lineHeight: 1.02, color: c.light, letterSpacing: -1.5 }}>
        {words.map((w, i) => {
          const p = pop(frame, fps, 4 + i * 3);
          const hot = s.highlight && s.highlight.toLowerCase().split(' ').includes(w.toLowerCase().replace(/[.,!?]/g, ''));
          return <span key={i} style={{ display: 'inline-block', marginRight: 20, opacity: p, transform: `translateY(${(1 - p) * 40}px)`, color: hot ? c.accent : c.light }}>{w}</span>;
        })}
      </div>
    </div>
  );
}

function List({ s, brand, dur, numbered }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const items = s.items.slice(0, 5);
  const enter = pop(frame, fps);
  return (
    <div style={{ position: 'absolute', top: 200, left: 44, right: 44, opacity: enter, transform: `translateY(${(1 - enter) * 60}px)` }}>
      <Card c={c}>
        <div style={{ fontFamily: f.mono, fontSize: 22, color: c.muted, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 14 }}>{s.tag || 'checklist'}</div>
        <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 46, color: c.light, lineHeight: 1.1, marginBottom: 26 }}><Hi text={s.heading} hi={s.highlight} color={c.accent} /></div>
        {items.map((it, k) => {
          const p = pop(frame, fps, itemAt(k, items.length, dur));
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '16px 0', borderTop: `1px solid ${c.light}14`, opacity: p, transform: `translateX(${(1 - p) * -40}px)` }}>
              <div style={{ width: 44, height: 44, flex: '0 0 44px', borderRadius: numbered ? 22 : 12, background: p > 0.5 ? c.accent : 'transparent', border: `2px solid ${c.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.mono, fontSize: 20, fontWeight: 700, color: c.bg }}>
                {numbered ? String(k + 1).padStart(2, '0') : '✓'}
              </div>
              <div style={{ fontFamily: f.body, fontSize: 32, color: c.light, lineHeight: 1.25 }}>{it}</div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

function Stat({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const raw = s.stat || '';
  const m = raw.match(/(\d+(?:[.,]\d+)?)/);
  const target = m ? parseFloat(m[1].replace(',', '.')) : 0;
  const k = interpolate(frame, [6, Math.min(dur * 0.5, 45)], [0, 1], { ...clamp, easing: (x) => 1 - (1 - x) ** 3 });
  const num = m ? raw.replace(m[1], (target * k).toFixed(m[1].includes(',') || m[1].includes('.') ? 1 : 0).replace('.', ',')) : raw;
  const enter = pop(frame, fps);
  return (
    <div style={{ position: 'absolute', top: 240, left: 44, right: 44, textAlign: 'center', opacity: enter }}>
      <Tag brand={brand}>{s.tag || 'dado'}</Tag>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 190, color: c.accent, lineHeight: 1, margin: '40px 0 20px', letterSpacing: -4, textShadow: `0 0 60px ${c.accent}55` }}>{num}</div>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 46, color: c.light, lineHeight: 1.15, transform: `translateY(${(1 - pop(frame, fps, 12)) * 30}px)`, opacity: pop(frame, fps, 12) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} /></div>
      {s.items[0] ? <div style={{ fontFamily: f.mono, fontSize: 22, color: c.muted, marginTop: 26, opacity: pop(frame, fps, 30) }}>{s.items[0]}</div> : null}
    </div>
  );
}

function Chat({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const items = s.items.slice(0, 4);
  const enter = pop(frame, fps);
  return (
    <div style={{ position: 'absolute', top: 180, left: 56, right: 56, opacity: enter, transform: `scale(${0.9 + enter * 0.1})` }}>
      <Card c={c} style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '22px 28px', borderBottom: `1px solid ${c.light}14` }}>
          <div style={{ width: 50, height: 50, borderRadius: 25, background: c.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: f.mono, fontWeight: 700, color: c.bg, fontSize: 22 }}>IA</div>
          <div>
            <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 28, color: c.light }}>{s.heading || 'Agente de IA'}</div>
            <div style={{ fontFamily: f.mono, fontSize: 18, color: c.accent }}>● online</div>
          </div>
        </div>
        <div style={{ padding: 26, minHeight: 440, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {items.map((it, k) => {
            const at = itemAt(k, items.length, dur);
            const me = k % 2 === 0; // pares: cliente; ímpares: agente
            const typing = !me && frame >= at - 14 && frame < at;
            const p = pop(frame, fps, at);
            if (typing) return <div key={k} style={{ alignSelf: 'flex-start', background: `${c.light}14`, borderRadius: 22, padding: '16px 22px', fontSize: 30, color: c.muted, letterSpacing: 4 }}>{'•'.repeat(1 + (Math.floor(frame / 5) % 3))}</div>;
            if (frame < at) return null;
            return (
              <div key={k} style={{
                alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '82%', opacity: p, transform: `translateY(${(1 - p) * 20}px)`,
                background: me ? c.accent : `${c.light}14`, color: me ? c.bg : c.light, borderRadius: 24,
                borderBottomRightRadius: me ? 6 : 24, borderBottomLeftRadius: me ? 24 : 6,
                padding: '16px 22px', fontFamily: f.body, fontSize: 28, lineHeight: 1.3,
              }}>{it}</div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function Compare({ s, brand, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const half = Math.ceil(s.items.length / 2);
  const cols = [['ANTES', s.items.slice(0, half), c.muted], ['DEPOIS', s.items.slice(half), c.accent]];
  return (
    <div style={{ position: 'absolute', top: 190, left: 36, right: 36 }}>
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 48, color: c.light, lineHeight: 1.1, marginBottom: 28, opacity: pop(frame, fps) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} /></div>
      <div style={{ display: 'flex', gap: 18 }}>
        {cols.map(([label, list, col], ci) => {
          const base = ci === 0 ? 6 : Math.round(dur * 0.4);
          const p = pop(frame, fps, base);
          return (
            <Card key={ci} c={c} style={{ flex: 1, padding: 26, opacity: p, transform: `translateY(${(1 - p) * 50}px)`, borderColor: ci ? `${c.accent}88` : `${c.light}1a` }}>
              <div style={{ fontFamily: f.mono, fontSize: 22, color: col, letterSpacing: 2, marginBottom: 16 }}>{label}</div>
              {list.map((it, k) => (
                <div key={k} style={{ fontFamily: f.body, fontSize: 26, color: ci ? c.light : c.muted, lineHeight: 1.3, padding: '12px 0', borderTop: `1px solid ${c.light}14`, opacity: pop(frame, fps, base + 8 + k * 8), textDecoration: ci ? 'none' : 'line-through' }}>{it}</div>
              ))}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Cta({ s, brand }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const { colors: c, fonts: f } = brand;
  const pulse = 1 + Math.sin(frame / 6) * 0.03;
  return (
    <div style={{ position: 'absolute', top: 230, left: 52, right: 52, textAlign: 'center' }}>
      {brand.logo ? <Img src={brand.logo} style={{ height: 70, objectFit: 'contain', opacity: pop(frame, fps), marginBottom: 40 }} /> : null}
      <div style={{ fontFamily: f.display, fontWeight: 700, fontSize: 64, color: c.light, lineHeight: 1.08, opacity: pop(frame, fps, 4) }}><Hi text={s.heading} hi={s.highlight} color={c.accent} /></div>
      <div style={{ display: 'inline-block', marginTop: 50, padding: '24px 44px', borderRadius: 60, background: c.accent, color: c.bg, fontFamily: f.display, fontWeight: 700, fontSize: 36, transform: `scale(${pop(frame, fps, 14) * pulse})` }}>{s.items[0] || 'Comente "EU QUERO"'}</div>
      <div style={{ fontFamily: f.mono, fontSize: 28, color: c.muted, marginTop: 36, opacity: pop(frame, fps, 22) }}>{brand.handle}</div>
    </div>
  );
}

const VISUALS = { hook: Hook, list: List, steps: (p) => <List {...p} numbered />, stat: Stat, chat: Chat, compare: Compare, cta: Cta };

function Scene({ s, a, brand, idx, total, dur, startFrame, totalFrames }) {
  const frame = useCurrentFrame();
  const V = VISUALS[s.visual] || Hook;
  const fade = interpolate(frame, [0, 6], [0, 1], clamp);
  return (
    <AbsoluteFill>
      {a.audio ? <Audio src={staticFile(a.audio)} /> : null}
      <AbsoluteFill style={{ opacity: fade }}>
        <V s={{ ...s, items: s.items || [] }} brand={brand} dur={dur} />
      </AbsoluteFill>
      <Top brand={brand} idx={idx} total={total} progress={(startFrame + frame) / totalFrames} />
      <Captions words={a.words} brand={brand} />
    </AbsoluteFill>
  );
}

export function Reel({ script, brand, audio }) {
  useFonts(brand.fonts);
  const { fps } = useVideoConfig();
  const durs = audio.map((a) => Math.ceil(a.duration * fps));
  const total = durs.reduce((a, b) => a + b, 0);
  let from = 0;
  return (
    <AbsoluteFill style={{ fontFamily: brand.fonts.body }}>
      <Background c={brand.colors} />
      {script.scenes.map((s, i) => {
        const start = from; from += durs[i];
        return (
          <Sequence key={i} from={start} durationInFrames={durs[i]}>
            <Scene s={s} a={audio[i]} brand={brand} idx={i} total={script.scenes.length} dur={durs[i]} startFrame={start} totalFrames={total} />
          </Sequence>
        );
      })}
      <div style={{ position: 'absolute', bottom: 60, left: 0, right: 0, textAlign: 'center', fontFamily: brand.fonts.mono, fontSize: 20, color: `${brand.colors.muted}`, letterSpacing: 3 }}>{brand.name}</div>
    </AbsoluteFill>
  );
}
