// Reel "mascote 3D": clipe animado do mascote por cena + etiqueta de título fixa no topo + legenda de uma palavra
// numa plaquinha + elementos gráficos (contador tipo odômetro, barras, camadas, celular, CTA com comentário/seguir/direct).
// Props: { script, brand, audio, music }
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const PAL = { // fundo da plaquinha, texto, destaque
  neon_roxo: ['#2A1747', '#FFFFFF', '#B44CFF'], por_do_sol: ['#7A3418', '#FFF4EC', '#FF7A3D'], verde_menta: ['#0F3D2C', '#F0FFF7', '#2EE59D'],
  vermelho_forte: ['#5A1212', '#FFF2F2', '#FF3B3B'], creme_laranja: ['#8A4A1C', '#FFF6EC', '#FF6A1A'], preto_amarelo: ['#1A1A1A', '#FFD400', '#FFD400'],
  rosa_choque: ['#5A1240', '#FFF0FB', '#FF3EA5'], oceano_profundo: ['#0B3550', '#EEF8FF', '#3FD0FF'], terra_quente: ['#6B3E1E', '#FFF6EC', '#E0A458'],
  branco_minimal: ['#1A1A1A', '#FFFFFF', '#FF4D2E'], vinho_dourado: ['#4A0F22', '#FFF5F0', '#E8B84A'], lima_eletrico: ['#22300A', '#F8FFEC', '#B6FF2E'],
};

function useFonts() {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Rubik:wght@800;900&display=block';
    document.head.appendChild(l);
    const done = () => continueRender(handle);
    const t = setTimeout(done, 8000);
    l.onload = () => document.fonts.ready.then(() => Promise.all([document.fonts.load('400 40px "Archivo Black"'), document.fonts.load('900 40px "Rubik"')])).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); done(); };
  }, []);
}

const Sfx = ({ at = 0, name, volume = 0.3 }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={30} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>
);

// etiqueta branca do topo: entra girando quando o título muda, fica parada enquanto o bloco continua
function TitleTag({ text, isNew }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = isNew ? spring({ frame, fps, config: { damping: 12, mass: 0.5 } }) : 1;
  return (
    <div style={{ position: 'absolute', top: 92, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: '#fff', color: '#111', fontFamily: '"Archivo Black"', fontSize: 34, letterSpacing: 0.5, padding: '10px 22px', borderRadius: 6,
        boxShadow: '0 6px 0 rgba(0,0,0,0.35)', transform: `rotate(${-2 + (1 - s) * 12}deg) scale(${0.6 + s * 0.4})`, opacity: s, whiteSpace: 'nowrap' }}>{text}</div>
      {isNew ? <Sfx name="pop" volume={0.25} /> : null}
    </div>
  );
}

// legenda: uma palavra por vez numa plaquinha
function WordPlate({ words, pal }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const t = frame / fps;
  const i = words.findIndex((w, k) => t >= w.start - 0.03 && t < (words[k + 1]?.start ?? w.end + 0.3));
  if (i < 0) return null;
  const w = words[i];
  const s = spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 10, mass: 0.4 } });
  const txt = w.text.replace(/[.,!?;:"“”…]/g, '');
  return (
    <div style={{ position: 'absolute', bottom: 210, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: pal[0], color: pal[1], fontFamily: '"Rubik"', fontWeight: 900, fontSize: 50, padding: '6px 22px 10px', borderRadius: 12,
        border: '3px solid rgba(255,255,255,0.18)', boxShadow: '0 7px 0 rgba(0,0,0,0.45)', transform: `translateY(${(1 - s) * 30}px) scale(${0.7 + s * 0.3})` }}>{txt}</div>
    </div>
  );
}

// contador estilo odômetro: cada dígito rola até o valor final
function Counter({ value, label, pal }) {
  const frame = useCurrentFrame();
  const digits = String(value).replace(/\D/g, '').slice(0, 8) || '0';
  const show = Number(digits) >= 1e6 ? digits.padStart(7, '0') : digits.padStart(6, '0');
  return (
    <div style={{ position: 'absolute', top: 210, right: 40, background: '#141414', borderRadius: 14, padding: 10, boxShadow: '0 8px 0 rgba(0,0,0,0.4)' }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {show.split('').map((d, k) => {
          const p = interpolate(frame, [4 + k * 3, 34 + k * 5], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
          const n = Number(d) + 10 * (3 + k); const y = -p * n * 52;
          return <div key={k} style={{ width: 38, height: 52, overflow: 'hidden', background: '#fff', borderRadius: 6 }}>
            <div style={{ transform: `translateY(${y}px)` }}>{Array.from({ length: n + 1 }, (_, m) => <div key={m} style={{ height: 52, lineHeight: '52px', textAlign: 'center', fontFamily: '"Archivo Black"', fontSize: 36, color: '#111' }}>{m % 10}</div>)}</div>
          </div>;
        })}
      </div>
      <div style={{ color: pal[2], fontFamily: '"Archivo Black"', fontSize: 18, textAlign: 'center', marginTop: 6 }}>▶ {label || 'VIEWS'}</div>
      <Sfx at={4} name="tick" volume={0.3} /><Sfx at={20} name="tick" volume={0.3} /><Sfx at={36} name="ding" volume={0.3} />
    </div>
  );
}

function Bars({ items, pal }) {
  const frame = useCurrentFrame();
  const labels = items.length ? items.slice(0, 7) : ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 240, height: 300, display: 'flex', alignItems: 'flex-end', gap: 10 }}>
      {labels.map((l, k) => {
        const h = interpolate(frame, [6 + k * 4, 22 + k * 4], [0, 50 + k * 34], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
        return <div key={k} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div style={{ width: '100%', height: h, background: k === labels.length - 1 ? pal[2] : '#ffffffd9', borderRadius: 8, boxShadow: '0 5px 0 rgba(0,0,0,0.35)' }} />
          <div style={{ background: '#fff', color: '#111', fontFamily: '"Archivo Black"', fontSize: 15, padding: '2px 6px', borderRadius: 4 }}>{l}</div>
        </div>;
      })}
    </div>
  );
}

function Layers({ items, pal, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const list = items.slice(0, 4);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 230, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {list.map((l, k) => {
        const at = Math.round((k / list.length) * dur * 0.7);
        const s = spring({ frame: frame - at, fps, config: { damping: 12 } });
        return <div key={k} style={{ transform: `translateX(${(1 - s) * (k % 2 ? 400 : -400)}px) rotate(${k % 2 ? 2 : -2}deg)`, opacity: s }}>
          <span style={{ display: 'inline-block', background: '#fff', color: '#111', fontFamily: '"Archivo Black"', fontSize: 34, padding: '8px 18px', borderRadius: 6, boxShadow: `0 6px 0 ${pal[2]}` }}>{l}</span>
          <Sfx at={at} name="pop" volume={0.22} />
        </div>;
      })}
    </div>
  );
}

function Phone({ value, pal }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 12 } });
  return (
    <div style={{ position: 'absolute', left: 190, top: 250, width: 340, height: 600, borderRadius: 36, background: `linear-gradient(160deg, ${pal[2]}, #FF5E7E 60%, #FFC94A)`, border: '10px solid #111', boxShadow: '0 14px 0 rgba(0,0,0,0.4)', transform: `scale(${0.5 + s * 0.5}) rotate(${(1 - s) * -10}deg)` }}>
      <div style={{ position: 'absolute', left: 120, top: 250, width: 90, height: 90, borderRadius: '50%', background: '#111', color: '#fff', fontSize: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>▶</div>
      {value ? <div style={{ position: 'absolute', left: 20, right: 20, top: 120, textAlign: 'center' }}><span style={{ background: '#fff', fontFamily: '"Archivo Black"', fontSize: 30, padding: '6px 12px', transform: 'rotate(-4deg)', display: 'inline-block' }}>{value}</span></div> : null}
      <Sfx name="whoosh" volume={0.25} />
    </div>
  );
}

// CTA encenado: comentário com a palavra, botão Seguir -> Seguindo, mensagem no direct
function Cta({ value, handle, pal, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const a = spring({ frame: frame - 2, fps, config: { damping: 12 } });
  const b = spring({ frame: frame - Math.round(dur * 0.3), fps, config: { damping: 12 } });
  const followed = frame > dur * 0.5;
  const c = spring({ frame: frame - Math.round(dur * 0.6), fps, config: { damping: 12 } });
  const card = { background: '#fff', borderRadius: 16, padding: '12px 16px', fontFamily: '"Rubik"', fontWeight: 800, color: '#111', boxShadow: '0 6px 0 rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', gap: 12, fontSize: 24 };
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 200, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ ...card, transform: `translateX(${(1 - a) * -500}px)` }}>💬 <span style={{ color: pal[2] === '#FFD400' ? '#111' : pal[2], fontFamily: '"Archivo Black"' }}>{value}</span></div>
      <div style={{ ...card, justifyContent: 'space-between', transform: `translateX(${(1 - b) * 500}px)` }}>
        <span>👤 {handle}</span>
        <span style={{ background: followed ? '#E5E5E5' : '#0095F6', color: followed ? '#111' : '#fff', padding: '6px 14px', borderRadius: 10, fontSize: 20 }}>{followed ? 'Seguindo ✓' : 'Seguir'}</span>
      </div>
      <div style={{ ...card, alignSelf: 'flex-end', background: pal[2], color: '#111', transform: `scale(${c})`, opacity: c }}>📩 Te mandei o link no direct!</div>
      <Sfx at={2} name="pop" /><Sfx at={dur * 0.5} name="click" /><Sfx at={dur * 0.6} name="ding" volume={0.3} />
    </div>
  );
}

function Scene({ sh, a, dur, i, pal, isNewTitle, handle }) {
  const frame = useCurrentFrame();
  const punch = interpolate(frame, [0, 6], [1.08, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const k = frame / Math.max(dur, 1);
  const o = sh.overlay || {};
  const clipFrames = (sh.dur || 4) * 30;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {a.audio ? <Audio src={staticFile(a.audio)} /> : null}
      <AbsoluteFill style={{ transform: `scale(${punch})` }}>
        {sh.clip
          ? <OffthreadVideo src={staticFile(sh.clip)} muted playbackRate={Math.min(1, Math.max(0.55, clipFrames / dur))} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : sh.img ? <Img src={staticFile(sh.img)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.05 + k * 0.1})` }} /> : null}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, transparent 18%, transparent 75%, rgba(0,0,0,0.4) 100%)' }} />
      {o.type === 'contador' ? <Counter value={o.value} label={o.items?.[0]} pal={pal} /> : null}
      {o.type === 'barras' ? <Bars items={o.items || []} pal={pal} /> : null}
      {o.type === 'camadas' ? <Layers items={o.items || []} pal={pal} dur={dur} /> : null}
      {o.type === 'celular' ? <Phone value={o.value} pal={pal} /> : null}
      {o.type === 'cta' ? <Cta value={o.value} handle={o.items?.[0] || handle} pal={pal} dur={dur} /> : null}
      <TitleTag text={sh.title} isNew={isNewTitle} />
      <WordPlate words={a.words} pal={pal} />
      {i > 0 ? <Sfx name="whoosh" volume={0.18} /> : null}
    </AbsoluteFill>
  );
}

function Music({ src, audio, starts, fps }) {
  const vol = (f) => {
    let i = starts.findIndex((st, k) => f >= st && (k === starts.length - 1 || f < starts[k + 1]));
    if (i < 0) i = 0;
    const t = (f - starts[i]) / fps;
    return audio[i].words.some((w) => t >= w.start - 0.1 && t <= w.end + 0.1) ? 0.1 : 0.18;
  };
  return <Audio src={staticFile(src)} volume={vol} />;
}

export function Mascote({ script, brand, audio, music }) {
  useFonts();
  const { fps } = useVideoConfig();
  const pal = PAL[script.palette] || PAL.por_do_sol;
  const durs = audio.map((a) => Math.ceil(a.duration * fps));
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((x, y) => x + y, 0));
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {music ? <Music src={music} audio={audio} starts={starts} fps={fps} /> : null}
      {script.shots.map((sh, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={durs[i]}>
          <Scene sh={sh} a={audio[i]} dur={durs[i]} i={i} pal={pal} isNewTitle={i === 0 || sh.title !== script.shots[i - 1].title} handle={brand?.handle || ''} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
