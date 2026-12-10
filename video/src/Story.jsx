// História animada 3D: um corte por fala (imagem com movimento de câmera ou clipe animado), voz por personagem,
// legenda de uma palavra por vez (estilo dos reels de animação), trilha baixa. Props: { script, brand, audio, music }
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const CAP_FONT = 'Poppins';

function useFont() {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@800;900&family=Bebas+Neue&display=block';
    document.head.appendChild(link);
    const done = () => continueRender(handle);
    const t = setTimeout(done, 8000);
    link.onload = () => document.fonts.ready.then(() => Promise.all([document.fonts.load(`900 60px "${CAP_FONT}"`), document.fonts.load('400 60px "Bebas Neue"')])).finally(() => { clearTimeout(t); done(); });
    link.onerror = () => { clearTimeout(t); done(); };
  }, []);
}

// movimento de câmera sobre a imagem parada: alterna aproximar/afastar e o lado do deslocamento
function Still({ src, dur, i }) {
  const frame = useCurrentFrame();
  const k = interpolate(frame, [0, dur], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const zoomIn = i % 3 !== 1;
  const z = zoomIn ? 1.06 + k * 0.14 : 1.2 - k * 0.12;
  const dir = i % 2 ? 1 : -1;
  const x = dir * (k - 0.5) * 36, y = (i % 4 < 2 ? -1 : 1) * (k - 0.5) * 28;
  const drift = Math.sin(frame / 9) * 1.5; // leve "câmera na mão"
  return <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${z}) translate(${x + drift}px, ${y}px)` }} />;
}

function Shot({ sh, a, dur, i, accent }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const punch = interpolate(frame, [0, 5], [1.07, 1], { ...clamp, easing: Easing.out(Easing.cubic) }); // "soco" no corte
  // cortes dentro do clipe (ritmo de ~2-3 s das referências sem pagar mais clipes): em clipes de 5 s ou mais,
  // alterna enquadramento aberto / punch-in de 15% no rosto em fronteiras de palavra (sem cortar palavra no meio)
  const sub = [];
  if (sh.clip && dur >= 5 * fps && a.words?.length > 3) {
    const n = dur >= 7 * fps ? 3 : 2;
    for (let k = 1; k < n; k++) {
      const target = (dur * k) / n;
      const w = a.words.slice(1).map((x) => Math.round(x.start * fps)).reduce((b, f) => (Math.abs(f - target) < Math.abs(b - target) ? f : b), Math.round(target));
      if (w > 30 && w < dur - 30) sub.push(w);
    }
  }
  const part = sub.filter((f) => frame >= f).length;
  const tight = part % 2 === 1 ? 1.15 : 1;
  const subPunch = sub.length && part ? interpolate(frame, [sub[part - 1], sub[part - 1] + 4], [1.04, 1], clamp) : 1;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {a.audio ? <Audio src={staticFile(a.audio)} /> : null}
      <AbsoluteFill style={{ transform: `scale(${punch * tight * subPunch})`, transformOrigin: '50% 38%' }}>
        {sh.clip
          ? <OffthreadVideo src={staticFile(sh.clip)} startFrom={Math.round((sh.from || 0) * fps)} muted={!sh.dur} volume={a.narr ? 0.35 : 1} playbackRate={sh.dur ? 1 : Math.min(1, 148 / dur)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : sh.img ? <Still src={sh.img} dur={dur} i={i} /> : null}
      </AbsoluteFill>
      {/* vinheta para a legenda ler bem sobre qualquer imagem */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,0.45) 100%)' }} />
      {TINT[sh.light] ? <AbsoluteFill style={{ background: TINT[sh.light], mixBlendMode: 'soft-light' }} /> : null}
      {sh.on_screen ? <OnScreen text={sh.on_screen} light={sh.light} /> : null}
      <Word words={a.words} accent={accent} />
    </AbsoluteFill>
  );
}

const TINT = { vermelho: 'rgba(255,40,30,0.45)', verde: 'rgba(40,255,110,0.35)', frio: 'rgba(60,110,255,0.35)', quente: 'rgba(255,170,60,0.25)' };

// número/texto que aparece numa tela (views, saldo): escrito pelo código, nunca pela IA (que erra letra)
function OnScreen({ text, light }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 3, fps, config: { damping: 12, mass: 0.6 } });
  const color = light === 'vermelho' ? '#FF4B3E' : light === 'verde' ? '#3DFF8A' : '#fff';
  return (
    <div style={{ position: 'absolute', left: 40, right: 40, top: 430, display: 'flex', justifyContent: 'center' }}>
      <span style={{ fontFamily: `"${CAP_FONT}"`, fontWeight: 900, fontSize: text.length > 12 ? 64 : 92, color, letterSpacing: -1,
        textShadow: `0 0 28px ${color}88, 0 4px 0 rgba(0,0,0,0.6)`, WebkitTextStroke: '3px rgba(0,0,0,0.55)', paintOrder: 'stroke fill',
        transform: `scale(${0.7 + s * 0.3})`, opacity: Math.min(1, s * 1.4), display: 'inline-block', textAlign: 'center' }}>{text}</span>
    </div>
  );
}

// cartela "ANOS DEPOIS": tela preta, texto branco condensado que surge devagar
function Card({ text, dur }) {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [4, 18, dur - 8, dur], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: '#000', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ fontFamily: '"Bebas Neue"', fontSize: 96, letterSpacing: 3, color: '#fff', opacity: o, transform: `scale(${0.96 + o * 0.04})` }}>{text || 'ANOS DEPOIS'}</span>
    </AbsoluteFill>
  );
}

// legenda das referências (H3): uma palavra por vez, branca, negrito, contorno preto, no terço de baixo.
// Sem cor nem rotação; só a palavra do comentário do CTA (em MAIÚSCULAS no roteiro) aparece entre aspas e maior, como no H1.
function Word({ words }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const t = frame / fps;
  const idx = words.findIndex((w, k) => t >= w.start - 0.03 && t < (words[k + 1]?.start ?? w.end + 0.35));
  if (idx < 0) return null;
  const w = words[idx];
  const clean = w.text.replace(/[.,!?;:"“”…]/g, '');
  const cta = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}$/.test(clean);
  const s = spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 14, mass: 0.4 } });
  return (
    <div style={{ position: 'absolute', left: 30, right: 30, top: 900, display: 'flex', justifyContent: 'center' }}>
      <span style={{
        fontFamily: `"${CAP_FONT}"`, fontWeight: 800, fontSize: cta ? 64 : 46, color: '#fff',
        WebkitTextStroke: '7px #000', paintOrder: 'stroke fill', textShadow: '0 3px 6px rgba(0,0,0,0.5)',
        transform: `scale(${0.85 + s * 0.15})`, display: 'inline-block',
      }}>{cta ? `“${clean}”` : (clean || w.text)}</span>
    </div>
  );
}

function Music({ src, audio, starts, fps }) {
  const vol = (f) => {
    let i = starts.findIndex((st, k) => f >= st && (k === starts.length - 1 || f < starts[k + 1]));
    if (i < 0) i = 0;
    const t = (f - starts[i]) / fps;
    const talking = (audio[i].words || []).some((w) => t >= w.start - 0.1 && t <= w.end + 0.1);
    return talking ? 0.08 : 0.15;
  };
  return <Audio src={staticFile(src)} volume={vol} />;
}

export function Story({ script, brand, audio, music }) {
  useFont();
  const { fps } = useVideoConfig();
  const durs = audio.map((a) => Math.ceil(a.duration * fps));
  const starts = durs.map((_, i) => durs.slice(0, i).reduce((a, b) => a + b, 0));
  const accent = brand?.storyAccent || '#FFD400';
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {music ? <Music src={music} audio={audio} starts={starts} fps={fps} /> : null}
      {script.shots.map((sh, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={durs[i]}>
          {sh.type === 'cartela' ? <Card text={sh.on_screen} dur={durs[i]} /> : <Shot sh={sh} a={audio[i]} dur={durs[i]} i={i} accent={accent} />}
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
