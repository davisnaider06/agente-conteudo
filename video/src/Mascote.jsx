// Reel "mascote 3D": clipe animado do mascote por cena + etiqueta de título fixa no topo + legenda de uma palavra
// numa plaquinha + elementos gráficos (contador tipo odômetro, barras, camadas, celular, CTA com comentário/seguir/direct).
// Props: { script, brand, audio, music }
import { useEffect, useState } from 'react';
import { World3D, PROPS_3D } from './World3D.jsx';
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
    l.href = 'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Rubik:wght@800;900&family=Instrument+Serif:ital@0;1&family=Inter:wght@700;800&display=block';
    document.head.appendChild(l);
    const done = () => continueRender(handle);
    const t = setTimeout(done, 8000);
    l.onload = () => document.fonts.ready.then(() => Promise.all([document.fonts.load('400 40px "Archivo Black"'), document.fonts.load('900 40px "Rubik"'), document.fonts.load('italic 400 40px "Instrument Serif"'), document.fonts.load('800 40px "Inter"')])).finally(() => { clearTimeout(t); done(); });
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
    <div style={{ position: 'absolute', bottom: 290, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: pal[0], color: pal[1], fontFamily: '"Rubik"', fontWeight: 900, fontSize: 50, padding: '6px 22px 10px', borderRadius: 12,
        border: '3px solid rgba(255,255,255,0.18)', boxShadow: '0 7px 0 rgba(0,0,0,0.45)', transform: `translateY(${(1 - s) * 30}px) scale(${0.7 + s * 0.3})` }}>{txt}</div>
    </div>
  );
}

// look "arcade": tira de papel rasgado presa com fita, palavra destacada em serifa itálica colorida (*palavra*)
function TapeTitle({ text, isNew, pal }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = isNew ? spring({ frame, fps, config: { damping: 14, mass: 0.5 } }) : 1;
  const parts = String(text || '').split(/(\*[^*]+\*)/).filter(Boolean);
  const tape = { position: 'absolute', top: -8, width: 70, height: 30, background: 'rgba(235,225,190,0.85)', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' };
  return (
    <div style={{ position: 'absolute', top: 70, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
      <div style={{ position: 'relative', background: '#F4EFE4', padding: '12px 46px 14px', minWidth: 460, textAlign: 'center',
        clipPath: 'polygon(0 6%,3% 0,20% 4%,40% 0,60% 5%,80% 1%,97% 4%,100% 0,99% 50%,100% 100%,80% 95%,60% 100%,40% 96%,20% 100%,2% 95%,0 100%,1% 50%)',
        boxShadow: '0 6px 12px rgba(0,0,0,0.35)', transform: `translateY(${(1 - s) * -80}px) rotate(${-1 + (1 - s) * -6}deg)`, opacity: s }}>
        {parts.map((p, k) => p.startsWith('*')
          ? <span key={k} style={{ fontFamily: '"Instrument Serif"', fontStyle: 'italic', fontSize: 44, color: pal[2] === '#FFFFFF' ? '#E8590C' : '#E8590C', margin: '0 4px' }}>{p.slice(1, -1)}</span>
          : <span key={k} style={{ fontFamily: '"Inter"', fontWeight: 800, fontSize: 34, color: '#141414' }}>{p}</span>)}
      </div>
      <div style={{ ...tape, left: 'calc(50% - 270px)', transform: 'rotate(-28deg)' }} />
      <div style={{ ...tape, right: 'calc(50% - 270px)', transform: 'rotate(28deg)' }} />
      {isNew ? <Sfx name="whoosh" volume={0.2} /> : null}
    </div>
  );
}

// look "arcade": legenda em recortes (grupo de até 3 palavras, cada uma num papelzinho; a palavra falada fica amarela e maior)
function CutoutCaption({ words }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const t = frame / fps;
  const i = words.findIndex((w, k) => t >= w.start - 0.03 && t < (words[k + 1]?.start ?? w.end + 0.3));
  if (i < 0) return null;
  const g0 = Math.floor(i / 3) * 3; const group = words.slice(g0, g0 + 3);
  return (
    <div style={{ position: 'absolute', bottom: 300, left: 30, right: 30, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
      {group.map((w, k) => {
        const on = g0 + k === i; const seen = g0 + k <= i;
        const s = spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 11, mass: 0.4 } });
        const txt = w.text.replace(/[.,!?;:"“”…]/g, '');
        return <div key={k} style={{ opacity: seen ? 1 : 0, transform: `rotate(${[-3, 2, -1][k]}deg) scale(${seen ? 0.8 + s * 0.2 : 0.8})`,
          background: on ? '#FFD43B' : '#F4EFE4', color: '#141414', fontFamily: on ? '"Archivo Black"' : '"Instrument Serif"', fontStyle: on ? 'normal' : 'italic',
          fontSize: on ? 46 : 40, padding: '2px 12px 4px', boxShadow: '0 4px 0 rgba(0,0,0,0.45)' }}>{txt}</div>;
      })}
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


const fmtK = (v) => { const n = Number(String(v).replace(/\D/g, '')) || 0; return n >= 1e6 ? `${(n / 1e6).toFixed(1).replace('.0', '')}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n); };

// selo de estrelas do GitHub: conta até o valor, com faíscas
function Stars({ value, repo, pal }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 10, mass: 0.5 } });
  const n = Number(String(value).replace(/\D/g, '')) || 100000;
  const cur = Math.round(n * interpolate(frame, [4, 34], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) }));
  return (
    <div style={{ position: 'absolute', top: 210, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div style={{ transform: `scale(${s}) rotate(${(1 - s) * 20 - 3}deg)`, background: '#161B22', border: '3px solid #30363D', borderRadius: 18, padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 8px 0 rgba(0,0,0,0.45)' }}>
        <span style={{ fontSize: 54, filter: `drop-shadow(0 0 ${8 + Math.sin(frame / 3) * 6}px #FFD400)` }}>⭐</span>
        <span style={{ fontFamily: '"Archivo Black"', fontSize: 56, color: '#fff' }}>+{fmtK(cur)}</span>
      </div>
      {repo ? <div style={{ fontFamily: '"Rubik"', fontWeight: 800, fontSize: 24, color: '#fff', background: '#161B22cc', padding: '4px 14px', borderRadius: 8, opacity: s }}>{repo}</div> : null}
      {Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2, d = interpolate(frame, [30, 50], [0, 170 + (k % 3) * 30], clamp), o = interpolate(frame, [30, 40, 58], [0, 1, 0], clamp);
        return <span key={k} style={{ position: 'absolute', top: 40 + Math.sin(a) * d, left: `calc(50% + ${Math.cos(a) * d}px)`, fontSize: 26, opacity: o }}>{k % 2 ? '✦' : '⭐'}</span>;
      })}
      <Sfx at={2} name="pop" /><Sfx at={34} name="ding" volume={0.35} />
    </div>
  );
}

// cartão de repositório do GitHub com botão Star sendo clicado
function Repo({ value, items, pal, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 12 } });
  const starred = frame > dur * 0.45;
  const [desc, stars, lang] = [items[0] || '', items[1] || '10k', items[2] || 'TypeScript'];
  return (
    <div style={{ position: 'absolute', top: 210, left: 46, right: 46, background: '#0D1117', border: '2px solid #30363D', borderRadius: 18, padding: '20px 22px', boxShadow: '0 10px 0 rgba(0,0,0,0.45)', transform: `translateY(${(1 - s) * -300}px) rotate(${(1 - s) * -6}deg)`, fontFamily: '"Rubik"', color: '#E6EDF3' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 900, fontSize: 28, color: '#58A6FF' }}>📦 {value || 'repo'}</span>
        <span style={{ fontWeight: 800, fontSize: 20, padding: '6px 12px', borderRadius: 8, border: '1px solid #30363D', background: starred ? '#FFD40022' : '#21262D', transform: `scale(${starred ? 1 + Math.max(0, 0.2 - (frame - dur * 0.45) / 40) : 1})` }}>{starred ? '⭐ Starred' : '☆ Star'}</span>
      </div>
      <div style={{ fontSize: 22, color: '#8B949E', margin: '10px 0 14px', fontWeight: 800 }}>{desc}</div>
      <div style={{ display: 'flex', gap: 22, fontSize: 20, fontWeight: 800, color: '#8B949E' }}>
        <span><span style={{ color: pal[2] }}>●</span> {lang}</span><span>⭐ {stars}</span><span>🍴 {Math.max(1, Math.round((parseFloat(stars) || 10) / 8))}k</span>
      </div>
      <Sfx at={2} name="whoosh" volume={0.25} /><Sfx at={dur * 0.45} name="click" />
    </div>
  );
}

// explosão de "+" e emojis subindo, com o ganho no meio
function Plus({ value, items, pal }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const emo = items.length ? items : ['🚀', '💰', '⚡', '✅'];
  const s = spring({ frame: frame - 4, fps, config: { damping: 9, mass: 0.5 } });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: 16 }, (_, k) => {
        const x = 60 + ((k * 137) % 600), d = (k % 5) * 6;
        const y = interpolate(frame - d, [0, 60], [1050, 250 + (k % 4) * 60], { ...clamp, easing: Easing.out(Easing.quad) });
        const o = interpolate(frame - d, [0, 8, 50, 70], [0, 1, 1, 0], clamp);
        const isPlus = k % 2 === 0;
        return <div key={k} style={{ position: 'absolute', left: x, top: y, opacity: o, transform: `rotate(${Math.sin(frame / 6 + k) * 15}deg) scale(${0.8 + (k % 3) * 0.2})`,
          ...(isPlus ? { width: 46, height: 46, borderRadius: 12, background: pal[2], color: '#111', fontFamily: '"Archivo Black"', fontSize: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 0 rgba(0,0,0,0.35)' } : { fontSize: 46 }) }}>{isPlus ? '+' : emo[k % emo.length]}</div>;
      })}
      {value ? <div style={{ position: 'absolute', top: 330, left: 0, right: 0, textAlign: 'center' }}>
        <span style={{ display: 'inline-block', background: '#fff', color: '#111', fontFamily: '"Archivo Black"', fontSize: 64, padding: '8px 22px', borderRadius: 14, boxShadow: `0 8px 0 ${pal[2]}`, transform: `scale(${s}) rotate(-3deg)` }}>{value}</span>
      </div> : null}
      <Sfx at={4} name="pop" /><Sfx at={14} name="pop" volume={0.2} /><Sfx at={24} name="ding" volume={0.25} />
    </AbsoluteFill>
  );
}

// gráfico de linha subindo com seta e rótulo
function Chart({ value, label, pal }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [4, 36], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const pts = [[0, 210], [80, 190], [160, 200], [240, 150], [320, 160], [400, 90], [480, 40]];
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const len = 640;
  return (
    <div style={{ position: 'absolute', top: 220, left: 70, width: 580, background: '#ffffffee', borderRadius: 18, padding: 18, boxShadow: '0 8px 0 rgba(0,0,0,0.4)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: '"Archivo Black"', fontSize: 24, color: '#111' }}><span>{label || 'CRESCIMENTO'}</span><span style={{ color: '#16A34A', opacity: p }}>{value || '+240%'} ▲</span></div>
      <svg width={520} height={230} viewBox="0 0 500 230" style={{ marginTop: 8 }}>
        {[60, 120, 180].map((y) => <line key={y} x1={0} x2={500} y1={y} y2={y} stroke="#0001" strokeWidth={2} />)}
        <path d={`${d} L480 230 L0 230 Z`} fill={pal[2]} opacity={0.18 * p} />
        <path d={d} fill="none" stroke={pal[2] === '#FFD400' ? '#111' : pal[2]} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        <circle cx={pts[6][0]} cy={pts[6][1]} r={12 * p} fill="#16A34A" />
      </svg>
      <Sfx at={4} name="whoosh" volume={0.2} /><Sfx at={36} name="ding" volume={0.3} />
    </div>
  );
}

// time de mascotes pequenos, cada um com uma tarefa
function Team({ items, pal, img }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const list = (items.length ? items : ['PESQUISA', 'CRIA', 'TESTA']).slice(0, 4);
  return (
    <div style={{ position: 'absolute', top: 230, left: 30, right: 30, display: 'flex', justifyContent: 'space-around' }}>
      {list.map((t, k) => {
        const s = spring({ frame: frame - k * 6, fps, config: { damping: 10 } });
        const hop = Math.abs(Math.sin(frame / 4 + k)) * 14;
        return <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, transform: `scale(${s})` }}>
          <div style={{ background: '#fff', color: '#111', fontFamily: '"Archivo Black"', fontSize: 18, padding: '4px 10px', borderRadius: 6, boxShadow: `0 4px 0 ${pal[2]}` }}>{t}</div>
          {img ? <Img src={staticFile(img)} style={{ width: 110, transform: `translateY(${-hop}px) rotate(${Math.sin(frame / 5 + k) * 6}deg)` }} />
            : <div style={{ width: 90, height: 80, borderRadius: 18, background: pal[2], transform: `translateY(${-hop}px)` }} />}
          <Sfx at={k * 6} name="pop" volume={0.18} />
        </div>;
      })}
    </div>
  );
}

// ícones flutuando o tempo todo (vida no fundo)
function Ambient({ pal }) {
  const frame = useCurrentFrame();
  const icons = ['✦', '+', '⭐', '✦', '+', '•'];
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {icons.map((ic, k) => {
        const x = (k * 151 + 40) % 680, y = 1100 - ((frame * (0.8 + k * 0.15) + k * 230) % 1000);
        return <span key={k} style={{ position: 'absolute', left: x, top: y, color: k % 2 ? pal[2] : '#fff', opacity: 0.35, fontSize: 22 + (k % 3) * 8, fontFamily: '"Archivo Black"', transform: `rotate(${frame * (k % 2 ? 2 : -2)}deg)` }}>{ic}</span>;
      })}
    </AbsoluteFill>
  );
}

// notificações caindo no celular (estilo iOS), uma por item
function Notifs({ value, items, pal, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const list = (items.length ? items : [value || 'Nova mensagem']).slice(0, 4);
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 220, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {list.map((t, k) => {
        const at = 3 + Math.round(k * Math.min(14, (dur * 0.6) / list.length));
        const s = spring({ frame: frame - at, fps, config: { damping: 13, mass: 0.6 } });
        return <div key={k} style={{ transform: `translateY(${(1 - s) * -160}px) scale(${0.9 + s * 0.1})`, opacity: s, background: 'rgba(245,245,247,0.96)', borderRadius: 26, padding: '16px 20px', display: 'flex', gap: 14, alignItems: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.35)' }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, background: pal[2], display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, flexShrink: 0 }}>{['💬', '🔔', '💸', '📈'][k % 4]}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: '"Rubik"', fontWeight: 900, fontSize: 20, color: '#111' }}><span>{value || 'Agora'}</span><span style={{ color: '#888', fontWeight: 400, fontSize: 17 }}>agora</span></div>
            <div style={{ fontFamily: '"Rubik"', fontSize: 23, color: '#222', lineHeight: 1.2 }}>{t}</div>
          </div>
          <Sfx at={at} name="ding" volume={0.22} />
        </div>;
      })}
    </div>
  );
}

// conversa de mensagens: bolhas alternando (eu à direita), com "digitando..."
function Chat({ value, items, pal, dur }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const list = items.slice(0, 5);
  const step = Math.max(8, Math.round((dur * 0.75) / Math.max(1, list.length)));
  return (
    <div style={{ position: 'absolute', left: 36, right: 36, top: 200, background: 'rgba(11,20,26,0.92)', borderRadius: 28, padding: '18px 18px 22px', boxShadow: '0 14px 0 rgba(0,0,0,0.35)' }}>
      <div style={{ fontFamily: '"Rubik"', fontWeight: 900, fontSize: 24, color: '#fff', marginBottom: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
        <span style={{ width: 40, height: 40, borderRadius: '50%', background: pal[2], display: 'inline-block' }} />{value || 'Conversa'}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {list.map((t, k) => {
          const at = 2 + k * step; const me = k % 2 === 1;
          const s = spring({ frame: frame - at, fps, config: { damping: 12, mass: 0.5 } });
          const typing = !me && frame >= at - 8 && frame < at;
          if (frame < at - 8) return null;
          return <div key={k} style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '82%', transform: `scale(${typing ? 1 : 0.6 + s * 0.4})`, transformOrigin: me ? 'right bottom' : 'left bottom',
            background: me ? '#005C4B' : '#202C33', color: '#fff', fontFamily: '"Rubik"', fontSize: 26, lineHeight: 1.25, padding: '10px 16px', borderRadius: 18 }}>
            {typing ? '• • •' : t}
          </div>;
        })}
      </div>
      {list.map((_, k) => <Sfx key={k} at={2 + k * step} name="pop" volume={0.18} />)}
    </div>
  );
}

// recibo/fatura imprimindo linha por linha, total no fim
function Receipt({ value, items, pal, dur }) {
  const frame = useCurrentFrame();
  const list = items.slice(0, 6);
  const step = Math.max(5, Math.round((dur * 0.55) / Math.max(1, list.length + 1)));
  const grow = interpolate(frame, [0, step * (list.length + 1)], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: 130, right: 130, top: 200, overflow: 'hidden', height: 120 + grow * (list.length * 46 + 90) }}>
      <div style={{ background: '#FBFAF5', padding: '22px 26px', fontFamily: '"Courier New", monospace', color: '#111', boxShadow: '0 12px 0 rgba(0,0,0,0.35)', clipPath: 'polygon(0 0,100% 0,100% 100%,95% 98%,90% 100%,85% 98%,80% 100%,75% 98%,70% 100%,65% 98%,60% 100%,55% 98%,50% 100%,45% 98%,40% 100%,35% 98%,30% 100%,25% 98%,20% 100%,15% 98%,10% 100%,5% 98%,0 100%)' }}>
        <div style={{ textAlign: 'center', fontWeight: 900, fontSize: 24, borderBottom: '2px dashed #111', paddingBottom: 10, marginBottom: 10 }}>RECIBO</div>
        {list.map((t, k) => {
          const [a, b] = String(t).split('|');
          return <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 23, height: 46, alignItems: 'center', opacity: frame >= step * (k + 1) ? 1 : 0 }}>
            <span>{a}</span><span>{b || ''}</span><Sfx at={step * (k + 1)} name="tick" volume={0.2} /></div>;
        })}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, fontWeight: 900, borderTop: '2px dashed #111', paddingTop: 10, marginTop: 6, color: pal[2] === '#fff' ? '#111' : '#111' }}>
          <span>TOTAL</span><span>{value}</span></div>
      </div>
      <Sfx at={step * (list.length + 1)} name="ding" volume={0.3} />
    </div>
  );
}

// acha o instante da palavra-gatilho na fala (sem acento/caixa; aceita prefixo)
const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
function cueFrame(cue, words, fps) {
  const c = norm(cue); if (!c || !words?.length) return 0;
  const w = words.find((x) => norm(x.text) === c) || words.find((x) => { const n = norm(x.text); return n.length > 2 && (n.startsWith(c) || c.startsWith(n)); });
  return w ? Math.max(0, Math.round(w.start * fps) - 2) : 0;
}

function Scene({ sh, a, dur, i, pal, isNewTitle, handle, img, look, three }) {
  const frame = useCurrentFrame();
  // clipe encadeado (termina no 1º quadro do próximo): sem "soco" nem balanço, para a emenda ficar contínua
  const punch = sh.chained ? 1 : interpolate(frame, [0, 6], [1.08, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const k = frame / Math.max(dur, 1);
  const o = sh.overlay || {};
  const clipFrames = (sh.dur || 4) * 30;
  const { fps } = useVideoConfig();
  const cf = o.type === 'cta' ? 0 : Math.min(cueFrame(o.cue, a.words, fps), Math.max(0, dur - 45));
  return (
    <AbsoluteFill style={{ background: three ? 'transparent' : '#000' }}>
      {a.audio ? <Audio src={staticFile(a.audio)} /> : null}
      {three ? null : <AbsoluteFill style={{ transform: sh.chained ? undefined : `scale(${punch + Math.sin(frame / 20) * 0.01}) translate(${Math.sin(frame / 17) * 6}px, ${Math.cos(frame / 23) * 5}px)` }}>
        {sh.clip
          ? <OffthreadVideo src={staticFile(sh.clip)} muted playbackRate={sh.chained ? Math.min(2, Math.max(0.8, clipFrames / dur)) : Math.min(1, Math.max(0.55, clipFrames / dur))} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : sh.img ? <Img src={staticFile(sh.img)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.05 + k * 0.1})` }} /> : null}
      </AbsoluteFill>}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, transparent 18%, transparent 75%, rgba(0,0,0,0.4) 100%)' }} />
      {three ? null : <Ambient pal={pal} />}
      <Sequence from={cf} layout="none">
      {three && PROPS_3D.includes(o.type) ? <><Sfx at={2} name="pop" volume={0.25} /><Sfx at={30} name="ding" volume={0.2} /></> : null}
      {o.type === 'contador' && !three ? <Counter value={o.value} label={o.items?.[0]} pal={pal} /> : null}
      {o.type === 'barras' ? <Bars items={o.items || []} pal={pal} /> : null}
      {o.type === 'camadas' && !three ? <Layers items={o.items || []} pal={pal} dur={dur - cf} /> : null}
      {o.type === 'celular' && !three ? <Phone value={o.value} pal={pal} /> : null}
      {o.type === 'cta' ? <Cta value={o.value} handle={o.items?.[0] || handle} pal={pal} dur={dur - cf} /> : null}
      {o.type === 'estrelas' ? <Stars value={o.value} repo={o.items?.[0]} pal={pal} /> : null}
      {o.type === 'repo' ? <Repo value={o.value} items={o.items || []} pal={pal} dur={dur - cf} /> : null}
      {o.type === 'mais' ? <Plus value={o.value} items={o.items || []} pal={pal} /> : null}
      {o.type === 'grafico' ? <Chart value={o.value} label={o.items?.[0]} pal={pal} /> : null}
      {o.type === 'bonecos' ? <Team items={o.items || []} pal={pal} img={img} /> : null}
      {o.type === 'notificacao' ? <Notifs value={o.value} items={o.items || []} pal={pal} dur={dur - cf} /> : null}
      {o.type === 'conversa' ? <Chat value={o.value} items={o.items || []} pal={pal} dur={dur - cf} /> : null}
      {o.type === 'recibo' ? <Receipt value={o.value} items={o.items || []} pal={pal} dur={dur - cf} /> : null}
      </Sequence>
      {look === 'arcade' ? <TapeTitle text={sh.title} isNew={isNewTitle} pal={pal} /> : <TitleTag text={String(sh.title || '').replace(/\*/g, '')} isNew={isNewTitle} />}
      {look === 'arcade' ? <CutoutCaption words={a.words} /> : <WordPlate words={a.words} pal={pal} />}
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
      {script.render3d ? <World3D look={script.look} starts={starts} moods={script.shots.map((sh) => sh.mood)} props={script.shots.map((sh, i) => {
        const o = sh.overlay || {};
        const cf = Math.min(cueFrame(o.cue, audio[i].words, fps), Math.max(0, durs[i] - 45));
        return { type: o.type, value: o.value, items: o.items, at: starts[i] + cf, end: starts[i] + durs[i] };
      })} /> : null}
      {script.shots.map((sh, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={durs[i]}>
          <Scene sh={sh} a={audio[i]} dur={durs[i]} i={i} pal={pal} isNewTitle={i === 0 || sh.title !== script.shots[i - 1].title} handle={brand?.handle || ''} img={brand?.mascotImg} look={script.look} three={!!script.render3d} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
