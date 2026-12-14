// Motion 1 de dezembro para a INSERT: "Você tem 2 segundos" (por que o vídeo da marca é pulado + 3 aberturas que seguram).
// Estilo: preto + âmbar (variação de cor pedida pelo Davi; azul fica para outro motion), cronômetro como fio condutor,
// celular com feed real, carimbo "PULADO", número 3 em profundidade, e cenas REAIS do showreel da Insert
// (site-filmmaker/public/media/showreel.mp4, cortes em public/clips; ver custom/dois-segundos/LEIA.md).
// Movimento contínuo (lição do insert-ad v2): nada de easeInOut encadeado; toda cena tem deriva de câmera.
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing, random,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#070708', AMB = '#FFB21A', AMB2 = '#FFD36B', HOT = '#FF4D1F', INK = '#F4EFE6', MUT = '#8C8579';
const FONT = 'Archivo', MONO = 'IBM Plex Mono', SERIF = 'Instrument Serif';
const W = 1080, H = 1920;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 26, color = MUT, ls = 6) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const glow = (c = AMB, r = 28) => `0 0 ${r * 0.4}px ${c}, 0 0 ${r}px ${c}aa, 0 0 ${r * 2.2}px ${c}55`;
function dblur(id, x, y = 0) {
  if (x < 0.6 && y < 0.6) return [null, undefined];
  return [<svg key={id} width="0" height="0" style={{ position: 'absolute' }}><filter id={id} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={`${x} ${y}`} /></filter></svg>, `url(#${id})`];
}
/** quadro (relativo ao início da cena na tela) em que a palavra é dita */
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};

// ---------- peças ----------
/** Moldura de cinema com cantos (vídeo ou imagem), deriva 3D contínua. */
function Frame({ f, src, img, w = 980, h = 551, top = 520, tilt = 1, kb = 0, children }) {
  const ry = Math.sin(f / 40) * 4 * tilt - 3 * tilt, rx = 4 * tilt + Math.cos(f / 52) * 2 * tilt;
  const sc = 1.04 + f * 0.0009;
  return (
    <div style={{ position: 'absolute', left: (W - w) / 2, top, width: w, height: h, perspective: 1600 }}>
      <div style={{ position: 'absolute', inset: 0, transform: `rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`, borderRadius: 18, overflow: 'hidden', boxShadow: `0 40px 90px #000c, 0 0 0 2px ${AMB}55` }}>
        {src ? <OffthreadVideo src={staticFile(src)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        {img ? <Img src={staticFile(img)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.06 + kb * f * 0.0016}) translateX(${-kb * f * 0.25}px)` }} /> : null}
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, #0000 60%, #0007 100%)' }} />
        {children}
      </div>
      {/* cantos de visor */}
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y], i) => (
        <div key={i} style={{ position: 'absolute', left: x ? w - 34 + 22 : -22, top: y ? h - 34 + 22 : -22, width: 34, height: 34,
          borderTop: y ? 'none' : `5px solid ${AMB}`, borderBottom: y ? `5px solid ${AMB}` : 'none', borderLeft: x ? 'none' : `5px solid ${AMB}`, borderRight: x ? `5px solid ${AMB}` : 'none' }} />
      ))}
    </div>
  );
}
/** Rótulo de capítulo: número vazado gigante + nome. */
function Chapter({ f, fps, n, name, at = 0 }) {
  const a = sp(f, at, fps);
  return (
    <div style={{ position: 'absolute', left: 70, top: 200, display: 'flex', alignItems: 'flex-end', gap: 28, opacity: a, transform: `translateX(${(1 - a) * -60}px)` }}>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 250, lineHeight: 0.8, color: 'transparent', WebkitTextStroke: `4px ${AMB}`, letterSpacing: -8, transform: `translateY(${Math.sin(f / 18) * 4}px)` }}>{n}</div>
      <div style={{ paddingBottom: 14 }}>
        <div style={monoS(24, AMB, 8)}>abertura</div>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 84, color: INK, letterSpacing: -2, lineHeight: 1 }}>{name}</div>
      </div>
    </div>
  );
}
/** Celular 2D com tela (children), inclinação 3D com deriva. */
function Phone({ f, children, y = 0, glowOn = 0 }) {
  const ry = -10 + Math.sin(f / 45) * 5, rx = 7 + Math.cos(f / 60) * 2;
  return (
    <div style={{ position: 'absolute', left: (W - 600) / 2, top: 330 + y, width: 600, height: 1180, perspective: 1800 }}>
      <div style={{ position: 'absolute', inset: 0, transform: `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${-2 + Math.sin(f / 70)}deg)`, borderRadius: 78, background: 'linear-gradient(135deg,#3a3a40,#121214 40%,#2a2a2e)', padding: 16,
        boxShadow: `0 60px 120px #000, inset 0 0 0 2px #55555c, 0 0 ${80 * glowOn}px ${AMB}55` }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 64, overflow: 'hidden', background: '#000' }}>
          {children}
          <div style={{ position: 'absolute', left: '50%', top: 18, width: 170, height: 46, marginLeft: -85, borderRadius: 23, background: '#000' }} />
          <AbsoluteFill style={{ background: 'linear-gradient(115deg, #ffffff14 0%, #0000 35%)', pointerEvents: 'none' }} />
        </div>
      </div>
    </div>
  );
}
const FEED = ['st/mar.jpg', 'st/menino.jpg', 'st/trem.jpg', 'st/criancas.jpg', 'st/rua.jpg', 'st/menina.jpg', 'st/vila.jpg', 'st/holo.jpg', 'st/agua.jpg', 'st/leoes.jpg', 'st/estrada.jpg', 'st/terra.jpg'];
/** Tela do feed: cada swipe sobe um post inteiro, com rastro proporcional à velocidade. */
function FeedScreen({ f, swipes, fps }) {
  const TH = 1148;
  let pos = 0, vel = 0;
  swipes.forEach((s) => { const k = lin(f, s, s + 9, Easing.bezier(0.5, 0, 0.2, 1)); pos += k; const k2 = lin(f - 1, s, s + 9, Easing.bezier(0.5, 0, 0.2, 1)); vel += Math.abs(k - k2); });
  const [defs, flt] = dblur('feedblur', 0, vel * 90);
  return (
    <AbsoluteFill>
      {defs}
      <div style={{ position: 'absolute', left: 0, right: 0, top: -pos * TH, filter: flt }}>
        {FEED.map((s, i) => (
          <div key={i} style={{ position: 'relative', width: 568, height: TH }}>
            <Img src={staticFile(s)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', left: 30, bottom: 120, display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 52, height: 52, borderRadius: 26, background: `linear-gradient(135deg, ${AMB}, ${HOT})` }} />
              <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 28, color: '#fff' }}>{['marca', 'loja', 'estúdio', 'agência', 'café', 'clínica'][i % 6]}.oficial</div>
            </div>
            <div style={{ position: 'absolute', right: 26, bottom: 130, display: 'flex', flexDirection: 'column', gap: 34 }}>
              {[0, 1, 2].map((k) => <div key={k} style={{ width: 50, height: 50, borderRadius: 14, border: '4px solid #fff', opacity: 0.9 }} />)}
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}
/** Polegar (marca de toque) subindo a cada swipe. */
function Thumb({ f, swipes }) {
  const s = [...swipes].reverse().find((x) => f >= x - 4);
  if (s === undefined) return null;
  const k = lin(f, s - 4, s + 8);
  const op = interpolate(f, [s - 4, s - 1, s + 6, s + 10], [0, 0.9, 0.9, 0], cl);
  return <div style={{ position: 'absolute', left: 330, top: 1200 - k * 520, width: 120, height: 120, borderRadius: 60, background: '#ffffff55', border: '4px solid #fff', opacity: op, boxShadow: '0 0 40px #fff8' }} />;
}

// ---------- cenas ----------
const FEED_BG = ['st/trem.jpg', 'st/menina.jpg', 'st/vila.jpg', 'st/criancas.jpg', 'st/mar.jpg', 'st/rua.jpg', 'st/holo.jpg', 'st/agua.jpg', 'st/menino.jpg'];
function S1(P) { // "Você tem dois segundos. Depois disso, ninguém mais vê a sua marca."
  const { f } = P;
  const nin = cue(P, 'ninguem', 0, 2.2);
  const dim = lin(f, nin, nin + 10);
  return (
    <AbsoluteFill>
      {/* feed real passando atrás, escuro e desfocado */}
      <AbsoluteFill style={{ opacity: 0.32 - dim * 0.18, filter: 'blur(5px) saturate(0.8)', transform: `rotate(-8deg) scale(1.35)` }}>
        {[0, 1, 2].map((c) => (
          <div key={c} style={{ position: 'absolute', left: 40 + c * 350, top: -600 + ((f * (c === 1 ? -5 : 6)) % 1100) + (c === 1 ? 300 : 0), display: 'flex', flexDirection: 'column', gap: 24 }}>
            {[0, 1, 2, 3, 4].map((r) => <Img key={r} src={staticFile(FEED_BG[(c * 3 + r) % 9])} style={{ width: 320, height: 560, objectFit: 'cover', borderRadius: 22 }} />)}
          </div>
        ))}
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1160, textAlign: 'center', opacity: dim, transform: `translateY(${(1 - dim) * 30}px)` }}>
        <span style={{ ...monoS(30, HOT, 10) }}>depois disso: 0 views</span>
      </div>
    </AbsoluteFill>
  );
}
function S2(P) { // polegar decide
  const { f } = P;
  const p = cue(P, 'polegar', 0, 0.8);
  const swipes = [p, p + 13, p + 24, p + 33, p + 41, p + 49].map((x) => x);
  const a = sp(f, 0, P.fps, { damping: 16 });
  return (
    <AbsoluteFill style={{ transform: `translateY(${(1 - a) * 900}px)` }}>
      <Phone f={P.gf}><FeedScreen f={f} swipes={swipes} fps={P.fps} /></Phone>
      <Thumb f={f} swipes={swipes} />
    </AbsoluteFill>
  );
}
function GenericVideo({ f }) {
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%, #6b6b70 0%, #3a3a3e 55%, #26262a 100%)' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, display: 'flex', justifyContent: 'center', perspective: 800 }}>
        <div style={{ width: 230, height: 230, borderRadius: 40, background: 'linear-gradient(135deg,#9a9aa0,#5a5a60)', transform: `rotateY(${f * 4}deg)`, display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 46, color: '#2a2a2e', letterSpacing: 1, textAlign: 'center', lineHeight: 1 }}>SUA<br />MARCA</div>
      </div>
      <div style={{ position: 'absolute', left: 50, right: 50, top: 760, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 40, color: '#d8d8dc', background: '#0006', padding: '14px 10px', borderRadius: 14 }}>bom dia, pessoal!</div>
      <div style={{ position: 'absolute', left: 40, right: 40, bottom: 110, height: 8, borderRadius: 4, background: '#ffffff33' }}>
        <div style={{ width: `${4 + f * 0.05}%`, height: '100%', borderRadius: 4, background: '#cfcfd4' }} />
      </div>
      <div style={{ position: 'absolute', left: 40, bottom: 140, ...monoS(22, '#bdbdc2', 2) }}>♪ música calma · 0:0{Math.min(9, Math.floor(f / 30))}</div>
    </AbsoluteFill>
  );
}
function Tag({ f, at, fps, text, x, y, side = 1 }) {
  const a = sp(f, at, fps, { damping: 12, mass: 0.6 });
  if (f < at) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${0.6 + a * 0.4}) translateX(${(1 - a) * 80 * side}px) rotate(${side * -3}deg)`, opacity: Math.min(1, a * 1.4), transformOrigin: side > 0 ? 'left center' : 'right center',
      padding: '18px 30px', borderRadius: 50, background: '#000c', border: `4px solid ${AMB}`, boxShadow: glow(AMB, 14), fontFamily: FONT, fontWeight: 800, fontSize: 46, color: INK, whiteSpace: 'nowrap' }}>{text}</div>
  );
}
function S3(P) { // vídeo de marca genérico
  const { f, fps } = P;
  return (
    <AbsoluteFill>
      <Phone f={P.gf}><GenericVideo f={f} /></Phone>
      <Tag f={f} fps={fps} at={cue(P, 'logo', 0, 2.5)} text="logo girando" x={40} y={560} side={-1} />
      <Tag f={f} fps={fps} at={cue(P, 'musica', 0, 3.2)} text="música calma" x={520} y={860} />
      <Tag f={f} fps={fps} at={cue(P, 'bom', 0, 4)} text="“bom dia, pessoal”" x={60} y={1160} side={-1} />
    </AbsoluteFill>
  );
}
function S4(P) { // PULADO
  const { f, fps } = P;
  const fly = lin(f, 0, 9, Easing.in(Easing.cubic));
  const [defs, flt] = dblur('flyb', 0, fly * 40);
  const st = sp(f, 3, fps, { damping: 9, mass: 0.5, stiffness: 220 });
  const shake = f < 16 ? (random(`sh${f}`) - 0.5) * 30 * (1 - f / 16) : 0;
  const rgb = interpolate(f, [3, 6, 14], [0, 16, 0], cl);
  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${shake * 0.6}px)` }}>
      {defs}
      {fly < 1 ? <AbsoluteFill style={{ transform: `translateY(${-fly * 2200}px)`, filter: flt }}><Phone f={P.gf}><GenericVideo f={f + 120} /></Phone></AbsoluteFill> : null}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', opacity: f >= 3 ? 1 : 0 }}>
        <div style={{ transform: `scale(${2.2 - st * 1.2}) rotate(-9deg)`, padding: '20px 60px', border: `14px solid ${AMB}`, borderRadius: 26, fontFamily: FONT, fontWeight: 900, fontSize: 230, letterSpacing: -6, color: AMB,
          textShadow: `${rgb}px 0 0 ${HOT}cc, ${-rgb}px 0 0 #2ad1ffaa, ${glow(AMB, 20)}`, boxShadow: glow(AMB, 24) }}>PULADO</div>
      </div>
    </AbsoluteFill>
  );
}
function S5(P) { // "o contrário ... três jeitos": 3 em profundidade
  const { f, fps } = P;
  const tr = cue(P, 'tres', 0, 3.2);
  const a = sp(f, tr - 4, fps, { damping: 13, mass: 0.9 });
  const ry = interpolate(a, [0, 1], [80, -16]) + Math.sin(f / 26) * 8;
  const ctr = cue(P, 'contrario', 0, 1.6);
  const flip = sp(f, ctr - 2, fps, { damping: 12 });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 46%, ${AMB}44 0%, #0000 52%)`, opacity: a }} />
      {/* seta virando: "o contrário" */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', opacity: flip * (1 - a * 0.85) }}>
        <svg width="260" height="260" viewBox="0 0 24 24" style={{ transform: `rotate(${flip * 180}deg)` }}><path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke={AMB} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 330, height: 900, display: 'flex', justifyContent: 'center', alignItems: 'center', perspective: 1400, opacity: Math.min(1, a * 1.5) }}>
        <div style={{ position: 'relative', transform: `rotateY(${ry}deg) rotateX(${8 + Math.cos(f / 30) * 4}deg) scale(${0.6 + a * 0.4})`, transformStyle: 'preserve-3d' }}>
          {Array.from({ length: 16 }, (_, k) => (
            <div key={k} style={{ position: k ? 'absolute' : 'relative', left: 0, top: 0, transform: `translateZ(${-k * 7}px)`, fontFamily: FONT, fontWeight: 900, fontSize: 820, lineHeight: 0.9,
              color: k ? `rgb(${120 - k * 6}, ${70 - k * 4}, 0)` : AMB, textShadow: k ? 'none' : glow(AMB2, 30) }}>3</div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1210, textAlign: 'center', opacity: a }}>
        <span style={monoS(30, AMB2, 10)}>aberturas que seguram</span>
      </div>
    </AbsoluteFill>
  );
}
function FilmStrip({ f, top, hi }) {
  const x = -((f * 3) % 250);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top, height: 190, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 60 + x * 0, top: 0, display: 'flex', gap: 14, transform: `translateX(${Math.sin(f / 50) * 20}px)` }}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} style={{ position: 'relative' }}>
            <Img src={staticFile(`st/mar_f${i}.jpg`)} style={{ width: 230, height: 130, objectFit: 'cover', borderRadius: 8, opacity: i === 0 ? 1 : 0.45, outline: i === 0 ? `5px solid ${AMB}` : 'none', boxShadow: i === 0 ? glow(AMB, 16 * hi) : 'none' }} />
            <div style={{ ...monoS(20, i === 0 ? AMB : MUT, 2), marginTop: 10 }}>quadro {i + 1}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
function S6(P) { // 01 movimento no primeiro quadro
  const { f, fps } = P;
  const q = cue(P, 'quadro', 0, 2.2);
  const par = cue(P, 'parada', 0, 4);
  const hi = lin(f, q, q + 8);
  const card = sp(f, par - 2, fps);
  return (
    <AbsoluteFill>
      <Chapter f={f} fps={fps} n="1" name="Movimento" />
      <Frame f={f} src="clips/mar.mp4" top={560} />
      <div style={{ opacity: hi, transform: `translateY(${(1 - hi) * 40}px)` }}><FilmStrip f={f} top={1170} hi={hi} /></div>
      {f >= par - 2 ? (
        <div style={{ position: 'absolute', left: 620, top: 470, transform: `scale(${card}) rotate(4deg)`, transformOrigin: 'center', padding: '16px 22px', background: '#1a1a1c', border: `3px solid ${MUT}`, borderRadius: 18, display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 20px 50px #000' }}>
          <svg width="46" height="46" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke={HOT} strokeWidth="3.6" strokeLinecap="round" /></svg>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 34, color: INK, lineHeight: 1.05 }}>tela parada<br /><span style={{ color: MUT, fontWeight: 600, fontSize: 28 }}>esperando o texto…</span></div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
function Typed({ text, f, at, cps = 22 }) {
  if (f < at) return null;
  const n = Math.min(text.length, Math.floor((f - at) * (cps / 30)) + 1);
  const caret = n < text.length || Math.floor(f / 15) % 2 === 0;
  return <span>{text.slice(0, n)}<span style={{ opacity: caret ? 1 : 0, color: AMB }}>|</span></span>;
}
function S7(P) { // 02 pergunta
  const { f, fps } = P;
  const v = cue(P, 'voce', 0, 3);
  const cab = cue(P, 'cabeca', 0, 2.4);
  const th = sp(f, cab - 2, fps);
  return (
    <AbsoluteFill>
      <Chapter f={f} fps={fps} n="2" name="Pergunta" />
      <Frame f={f} img="padaria.webp" top={560} kb={1} />
      {/* balão de pensamento: "responde na cabeça" */}
      {f >= cab - 2 && f < v ? (
        <div style={{ position: 'absolute', left: 760, top: 470, transform: `scale(${th})`, display: 'flex', gap: 12, padding: '22px 30px', background: INK, borderRadius: 50, boxShadow: '0 16px 40px #000a' }}>
          {[0, 1, 2].map((k) => <div key={k} style={{ width: 22, height: 22, borderRadius: 11, background: '#111', opacity: 0.35 + 0.65 * ((Math.floor(f / 6) + k) % 3 === 0 ? 1 : 0) }} />)}
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 80, right: 80, top: 1180, fontFamily: SERIF, fontStyle: 'italic', fontSize: 104, lineHeight: 1.02, color: INK, textShadow: '0 6px 30px #000' }}>
        <Typed text="Você lembra do cheiro do pão da sua avó?" f={f} at={v} cps={24} />
      </div>
    </AbsoluteFill>
  );
}
function S8(P) { // 03 conflito
  const { f, fps } = P;
  const q = cue(P, 'quer', 0, 2), c = cue(P, 'caminho', 0, 4);
  const a = sp(f, q - 3, fps), b = sp(f, c - 3, fps);
  const pos = 0.5 + 0.22 * a - 0.3 * b + Math.sin(f / 5) * 0.03 * b;
  return (
    <AbsoluteFill>
      <Chapter f={f} fps={fps} n="3" name="Conflito" />
      <Frame f={f} src="clips/leoes.mp4" top={560} />
      <div style={{ position: 'absolute', left: 90, right: 90, top: 1200, opacity: a, transform: `translateY(${(1 - a) * 40}px)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 18 }}>
          <span style={monoS(40, AMB, 6)}>quer</span><span style={{ ...monoS(40, INK, 6), opacity: b }}>obstáculo</span>
        </div>
        <div style={{ position: 'relative', height: 40, borderRadius: 20, background: '#ffffff24' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pos * 100}%`, borderRadius: 13, background: `linear-gradient(90deg, ${AMB}, ${HOT})`, boxShadow: glow(AMB, 12) }} />
          <div style={{ position: 'absolute', left: `${pos * 100}%`, top: -16, width: 72, height: 72, marginLeft: -36, borderRadius: 36, background: INK, boxShadow: '0 0 20px #fff8' }} />
        </div>
      </div>
    </AbsoluteFill>
  );
}
const REEL = ['trem', 'menino', 'rua', 'criancas', 'menina', 'vila', 'arvore', 'agua', 'estrada', 'terra'];
function S9(P) { // a Insert: rajada de filmes reais
  const { f, fps } = P;
  const ins = cue(P, 'insert', 0, 0.6);
  const cena = cue(P, 'cena', 0, 4);
  const step = Math.max(9, Math.floor((cena - ins) / REEL.length));
  const k = Math.max(0, Math.min(REEL.length - 1, Math.floor((f - ins) / step)));
  const lf = f - ins - k * step;
  const flash = f >= ins ? interpolate(lf, [0, 3], [0.5, 0], cl) : 0;
  const big = sp(f, cena - 4, fps);
  const lab = sp(f, ins - 3, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 220, opacity: lab, display: 'flex', alignItems: 'center', gap: 22 }}>
        <Img src={staticFile('logo.png')} style={{ height: 64 }} />
        <span style={monoS(24, AMB, 6)}>filmes reais</span>
      </div>
      <Frame f={f} top={560} tilt={0.6}>
        {REEL.map((c, i) => (
          <Sequence key={c} from={ins + i * step} durationInFrames={i === REEL.length - 1 ? 9999 : step} layout="none">
            <AbsoluteFill><OffthreadVideo src={staticFile(`clips/${c}.mp4`)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.02 + lf * 0.004})` }} /></AbsoluteFill>
          </Sequence>
        ))}
        {f < ins ? <Img src={staticFile('st/trem_w.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.5)' }} /> : null}
        <AbsoluteFill style={{ background: '#fff', opacity: flash }} />
      </Frame>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1180, textAlign: 'center', opacity: big, transform: `scale(${0.8 + big * 0.2})` }}>
        <div style={monoS(28, MUT, 8)}>o primeiro segundo</div>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 150, color: AMB, letterSpacing: -4, textShadow: glow(AMB, 22), lineHeight: 1.05 }}>já é cena.</div>
      </div>
    </AbsoluteFill>
  );
}
function S10(P) { // CTA + logo
  const { f, fps } = P;
  const card = sp(f, 2, fps);
  const pf = cue(P, 'primeira', 0, 2);
  const end = Math.round((P.scene.end - P.t0) * fps);
  const logo = sp(f, end + 4, fps, { damping: 18 });
  const out = lin(f, end, end + 10);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 760, opacity: card * (1 - out), transform: `translateY(${(1 - card) * 120 - out * 80}px) rotateX(${(1 - card) * 30}deg)` }}>
        <div style={{ ...monoS(26, MUT, 6), marginBottom: 22 }}>comentários</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '30px 34px', background: '#161618', borderRadius: 40, border: `3px solid ${AMB}`, boxShadow: glow(AMB, 16) }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, flexShrink: 0, background: `linear-gradient(135deg, ${AMB}, ${HOT})` }} />
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 50, color: INK, lineHeight: 1.15, minHeight: 116, flex: 1 }}>
            {f < pf ? <span style={{ color: MUT }}>Adicione um comentário…</span> : <Typed text="A primeira frase do meu vídeo é…" f={f} at={pf} cps={20} />}
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0004})`, filter: logo < 0.98 ? `blur(${(1 - logo) * 20}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 620, filter: `drop-shadow(0 0 18px ${AMB}66)` }} />
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 46, color: INK }}>Dê Play na sua imaginação.</div>
      </div>
    </AbsoluteFill>
  );
}
const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];
// legenda escondida onde o texto já está na tela (PULADO; pergunta digitada; "já é cena"; comentário)
const CAP_OFF = { 3: () => 0, 6: (P) => cue(P, 'voce', 0, 3), 8: (P) => cue(P, 'primeiro', 0, 3), 9: (P) => cue(P, 'primeira', 0, 2) };

// ---------- cronômetro: fio condutor das cenas 1 a 4 ----------
function Timer({ t, tEnd, t1, fps }) {
  if (t > tEnd + 1.2) return null;
  const v = Math.max(0, 2 * (1 - t / tEnd));
  const k = interpolate(t, [t1 - 0.2, t1 + 0.35], [0, 1], { ...cl, easing: ease }); // gigante -> canto
  const zero = t >= tEnd;
  const boom = interpolate(t, [tEnd, tEnd + 0.15, tEnd + 1.0], [0, 1, 1], cl);
  const inA = interpolate(t, [0, 0.35], [0, 1], { ...cl, easing: ease });
  const size = interpolate(k, [0, 1], [330, 96]);
  const x = interpolate(k, [0, 1], [W / 2, 250]), y = interpolate(k, [0, 1], [700, 190]);
  const c = zero ? HOT : AMB;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.7 + inA * 0.3) * (1 + boom * 0.25)})`, opacity: inA * (1 - interpolate(t, [tEnd + 0.6, tEnd + 1.1], [0, 1], cl)), textAlign: 'center' }}>
      <div style={{ ...monoS(interpolate(k, [0, 1], [30, 20]), zero ? HOT : MUT, 8), marginBottom: 6 }}>atenção restante</div>
      <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 0.95, color: c, letterSpacing: -size * 0.03, fontVariantNumeric: 'tabular-nums', textShadow: glow(c, size * 0.08), whiteSpace: 'nowrap' }}>
        {v.toFixed(2).replace('.', ',')}<span style={{ fontSize: size * 0.4 }}>s</span>
      </div>
      {/* anel de progresso */}
      {k < 1 ? <svg width={520} height={40} style={{ opacity: 1 - k, marginTop: 10 }}><rect x="0" y="16" width="520" height="8" rx="4" fill="#ffffff1c" /><rect x="0" y="16" width={520 * (v / 2)} height="8" rx="4" fill={c} /></svg> : null}
    </div>
  );
}

// ---------- legenda: blocos curtos, palavra falada em âmbar ----------
function chunks(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => { cur.push(w); if (cur.length >= 4 || /[.,:?!]$/.test(w.text) || i === words.length - 1) { out.push(cur); cur = []; } });
  return out;
}
function Caption({ scene, t }) {
  const cs = chunks(scene.words);
  const c = cs.find((g, i) => t >= g[0].start - 0.08 && t < (cs[i + 1] ? cs[i + 1][0].start - 0.08 : g[g.length - 1].end + 0.35));
  if (!c) return null;
  const a = interpolate(t, [c[0].start - 0.08, c[0].start + 0.1], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1560, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 24}px)`, filter: a < 0.98 ? `blur(${(1 - a) * 8}px)` : undefined }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03;
        const now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '0 12px', fontFamily: FONT, fontWeight: 900, fontSize: 74, letterSpacing: -1.5, lineHeight: 1.1,
          color: now ? AMB : on ? INK : '#ffffff55', transform: `scale(${now ? 1.06 : 1})`, textShadow: now ? glow(AMB, 10) : '0 4px 18px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'up', 'none', 'cut', 'left', 'up', 'left', 'up', 'flash', 'up'];
export const DoisSegundos = ({ scenes, voice, music }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.max(0, s.start - 0.18)));
  let idx = starts.findIndex((st, i) => t < (starts[i + 1] ?? 1e9));
  if (idx < 0) idx = scenes.length - 1;
  const from = Math.round(starts[idx] * fps);
  const local = frame - from;
  const Scene = SCENES[idx] || S1;
  const P = { f: local, gf: frame, fps, scene: scenes[idx], t0: starts[idx] };
  // entrada em chicote (sem corte seco) + deriva de câmera contínua
  const kind = ENTER[idx];
  const inK = kind && kind !== 'none' && kind !== 'cut' && kind !== 'flash' ? interpolate(local, [0, 7], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }) : 0;
  const dx = kind === 'left' ? inK * 700 : 0, dy = kind === 'up' ? inK * 900 : 0;
  const [defs, flt] = dblur('whip', inK * 40 * (dx ? 1 : 0), inK * 40 * (dy ? 1 : 0));
  const drift = `scale(${1.0 + local * 0.0006}) rotate(${Math.sin(frame / 90) * 0.6}deg)`;
  const flash = kind === 'flash' ? interpolate(local, [0, 2, 9], [0.9, 0.7, 0], cl) : kind === 'cut' ? interpolate(local, [0, 4], [0.4, 0], cl) : 0;
  const tPul = scenes[3] ? scenes[3].start : 12;
  const capFrom = CAP_OFF[idx] ? CAP_OFF[idx](P) : 1e9;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 38%, #2a1a05 0%, ${BG} 60%)` }} />
      {defs}
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) ${drift}`, filter: flt }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      <Timer t={t} tEnd={tPul} t1={scenes[1] ? starts[1] : 3} fps={fps} />
      {local < capFrom ? <Caption scene={scenes[idx]} t={t} /> : null}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, #000000c0 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: 'radial-gradient(#ffffff 0.8px, transparent 1.2px)', backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash, pointerEvents: 'none' }} />
      {/* som: whoosh em cada chicote, impacto no PULADO e no flash, tique do cronômetro, pops nas etiquetas */}
      {scenes.map((s, i) => (i > 0 && ENTER[i] !== 'none' ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 5} name={ENTER[i] === 'cut' ? 'impact' : ENTER[i] === 'flash' ? 'impact' : 'whoosh'} volume={ENTER[i] === 'cut' ? 0.7 : 0.4} /> : null))}
      {scenes[3] ? <Sfx at={Math.round((starts[3]) * fps) + 3} name="glitch" volume={0.5} /> : null}
      {Array.from({ length: Math.floor(tPul / 0.5) }, (_, k) => <Sfx key={`tk${k}`} at={Math.round(k * 0.5 * fps)} name="tick" volume={0.14} />)}
      {scenes[2] ? ['logo', 'musica', 'bom'].map((w) => { const x = scenes[2].words.find((q) => norm(q.text).startsWith(w)); return x ? <Sfx key={w} at={Math.round(x.start * fps) - 1} name="pop" volume={0.45} /> : null; }) : null}
      {scenes[1] ? (() => { const x = scenes[1].words.find((q) => norm(q.text).startsWith('polegar')); return x ? [0, 13, 24, 33, 41, 49].map((d) => <Sfx key={d} at={Math.round(x.start * fps) + d} name="swipe" volume={0.3} />) : null; })() : null}
      {scenes[9] ? <Sfx at={Math.round((scenes[9].end + 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.13, 0.13, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
