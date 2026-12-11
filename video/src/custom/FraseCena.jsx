// Composição sob medida para a INSERT (11/12): "De uma frase no papel a uma cena de cinema".
// Estilo tirado da referência escura (anúncio de app de motion, fundo preto com luz vermelha): objeto voando do escuro
// girando em 3D, câmera mergulhando no objeto, luz de projetor com tipografia preta em 3D e tarja, texto com brilho
// sobre preto, barras verticais passando na frente, logo com brilho no fim. Cores trocadas pela marca (navy + ciano).
// Roteiro: video/custom/frase-cena/roteiro.txt. Cada elemento entra na palavra exata (tempo medido no áudio).
// Props: { scenes: [{ narration, start, end, words: [{text,start,end}] }], voice, music, total }
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing, random,
} from 'remotion';
import { useFonts, Sfx, cueOf, norm } from './lib.jsx';

const BG = '#030817', SURF = '#0F1D38', MUTED = '#B4C1D1', LIGHT = '#F2F6FB', CY = '#4FC8FF', DEEP = '#0A1A3A';
const WARM = '#FFD9A0'; // luz de lâmpada (só dentro da "cena": porta, vitrine, xícara)
const FONT = 'Archivo', MONO = 'IBM Plex Mono', HAND = 'Caveat';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const W = 1080, H = 1920;

// ---------- utilitários ----------
const sp = (f, at, fps, cfg = { damping: 15, mass: 0.6 }) => spring({ frame: f - at, fps, config: cfg });
const lin = (f, a, b) => interpolate(f, [a, b], [0, 1], { ...cl, easing: ease });
/** interpolate que aceita pontos de tempo vindos da fala fora de ordem/colados: força entrada crescente (fala rápida juntava as palavras e quebrava o render). */
const mono = (xs) => xs.reduce((o, x, i) => [...o, i ? Math.max(x, o[i - 1] + 1) : x], []);
const ip = (f, xs, ys, opt = cl) => interpolate(f, mono(xs), ys, opt);
const blurIn = (a, dy = 30) => ({ opacity: a, filter: a < 0.99 ? `blur(${(1 - a) * 14}px)` : undefined, transform: `translateY(${(1 - a) * dy}px)` });
const monoS = (size = 24, color = MUTED, ls = 5) => ({ fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap' });
const glow = (c = CY, r = 30) => `0 0 ${r}px ${c}88, 0 0 ${r * 2}px ${c}33`;

/** Desfoque de movimento só na horizontal (o "rastro" da referência). Devolve [defs, filtro CSS]. */
function hblur(id, amount) {
  if (amount < 0.6) return [null, undefined];
  return [
    <svg key={id} width="0" height="0" style={{ position: 'absolute' }}><filter id={id} x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation={`${amount} 0`} /></filter></svg>,
    `url(#${id})`,
  ];
}

/** Fonte manuscrita do guardanapo. */
function useHand() {
  const [h] = useState(() => delayRender('hand'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${HAND}:wght@500;700&display=block`;
    const done = () => continueRender(h);
    const t = setTimeout(done, 9000);
    l.onload = () => document.fonts.load(`700 80px "${HAND}"`).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); done(); };
    document.head.appendChild(l);
  }, []);
}

/** Palavra que entra no tempo em que é dita: sai do blur com rastro horizontal. */
function Word({ f, at, children, style, id, dx = 160 }) {
  const a = interpolate(f, [at - 2, at + 7], [0, 1], { ...cl, easing: ease });
  const [defs, flt] = hblur(id, (1 - a) * 40);
  if (a <= 0) return <span style={{ ...style, opacity: 0 }}>{children}</span>;
  return (
    <span style={{ display: 'inline-block', opacity: a, transform: `translateX(${(1 - a) * dx}px)`, filter: flt, ...style }}>{defs}{children}</span>
  );
}

// ---------- peças ----------
const PHRASE = ['Um café que', 'acorda o bairro', 'inteiro.'];

/** Guardanapo de papel com a frase escrita à mão (write = 0..1 quanto já foi escrito). */
function Napkin({ size = 640, write = 1, frame = 0 }) {
  return (
    <div style={{ position: 'relative', width: size, height: size, borderRadius: 6, overflow: 'hidden',
      background: 'radial-gradient(circle at 35% 30%, #FBF8F2 0%, #EEE7DA 60%, #DDD3C2 100%)', boxShadow: `0 40px 90px #000000aa, 0 0 70px ${CY}44` }}>
      {/* vincos da dobra */}
      <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 3, marginLeft: -1, background: 'linear-gradient(90deg, #0000001a, #ffffff66, #0000000d)' }} />
      <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 3, marginTop: -1, background: 'linear-gradient(180deg, #0000001a, #ffffff66, #0000000d)' }} />
      {/* relevo da borda, como guardanapo de café */}
      <div style={{ position: 'absolute', inset: 26, border: '3px dotted #00000018', borderRadius: 4 }} />
      <div style={{ position: 'absolute', inset: 40, border: '1.5px solid #00000010', borderRadius: 2 }} />
      {/* textura */}
      <div style={{ position: 'absolute', inset: 0, opacity: 0.25, backgroundImage: 'radial-gradient(#00000022 0.7px, transparent 1px)', backgroundSize: '4px 4px' }} />
      {/* mancha de café */}
      <div style={{ position: 'absolute', right: 60, bottom: 70, width: 150, height: 150, borderRadius: '50%', border: '7px solid #8B5A2B22', boxShadow: 'inset 0 0 18px #8B5A2B18' }} />
      <div style={{ position: 'absolute', left: 70, top: 150, right: 50 }}>
        {PHRASE.map((l, i) => {
          const p = interpolate(write, [i / 3, (i + 1) / 3], [0, 1], cl);
          return (
            <div key={i} style={{ fontFamily: HAND, fontWeight: 700, fontSize: size * 0.135, lineHeight: 1.08, color: '#1D2E7A', transform: `rotate(${-4 + i * 1.5}deg)`,
              clipPath: `inset(-20% ${100 - p * 100}% -20% 0)`, whiteSpace: 'nowrap' }}>{l}</div>
          );
        })}
      </div>
    </div>
  );
}

/** Silhueta de mulher de avental, cabelo preso (contraluz). */
const Baker = ({ h = 420, c = '#02050F' }) => (
  <svg width={h * 0.45} height={h} viewBox="0 0 90 200" style={{ overflow: 'visible' }}>
    <circle cx="45" cy="22" r="14" fill={c} /><circle cx="49" cy="8" r="7" fill={c} />
    <path d="M38 34 h14 l2 8 c14 3 20 10 22 24 l4 50 h-9 l-4-42 l-2 36 l4 88 h-14 l-6-70 l-6 70 h-14 l4-88 l-2-36 l-4 42 h-9 l4-50 c2-14 8-21 22-24 z" fill={c} />
  </svg>
);

/** Xícara com pires, de lado, com brilho na borda. */
function Cup({ w = 420, steam = 0, frame = 0 }) {
  return (
    <svg width={w} height={w * 1.25} viewBox="0 0 200 250" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id="cupg" x1="0" x2="1"><stop offset="0" stopColor="#E9EEF5" /><stop offset="0.55" stopColor="#FFFFFF" /><stop offset="1" stopColor="#8A97AA" /></linearGradient>
        <radialGradient id="coffee"><stop offset="0" stopColor="#6B3D1E" /><stop offset="1" stopColor="#2B160A" /></radialGradient>
      </defs>
      {[0, 1, 2].map((k) => {
        const ph = frame / 14 + k * 2.1;
        const d = `M${80 + k * 20} 108 C ${70 + k * 20 + Math.sin(ph) * 14} 80, ${95 + k * 20 + Math.cos(ph) * 16} 60, ${82 + k * 20 + Math.sin(ph * 1.3) * 12} 30 S ${92 + k * 20} -10, ${86 + k * 20 + Math.sin(ph) * 10} -30`;
        return <path key={k} d={d} fill="none" stroke="#FFFFFF" strokeWidth={7 - k} strokeLinecap="round" opacity={steam * (0.42 - k * 0.08)} style={{ filter: 'blur(3px)' }}
          strokeDasharray="260" strokeDashoffset={260 - steam * 260} />;
      })}
      <ellipse cx="100" cy="226" rx="96" ry="16" fill="#C9D2DE" /><ellipse cx="100" cy="222" rx="96" ry="14" fill="#F4F7FB" />
      <path d="M150 140 c34 0 34 44 0 44" fill="none" stroke="url(#cupg)" strokeWidth="11" />
      <path d="M38 110 h124 c0 60 -18 104 -62 104 s-62 -44 -62 -104 z" fill="url(#cupg)" />
      <ellipse cx="100" cy="110" rx="62" ry="13" fill="#DDE3EC" /><ellipse cx="100" cy="112" rx="54" ry="9" fill="url(#coffee)" />
      <path d="M44 120 c2 40 14 74 40 88" fill="none" stroke={CY} strokeOpacity="0.55" strokeWidth="2.5" />
    </svg>
  );
}

/** Fachadas de rua antes do amanhecer; lit = 0..1 vitrine acesa. */
function Street({ w = W, h = 900, lit = 0, frame = 0, pan = 0 }) {
  const blds = [[0, 520, 300], [300, 640, 260], [560, 470, 280], [840, 600, 320], [1160, 540, 260], [1420, 660, 300]];
  return (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, #02040B 0%, #071233 55%, #10265A 82%, #0A1636 100%)` }} />
      {Array.from({ length: 30 }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: random(`st${i}`) * w, top: random(`sy${i}`) * h * 0.4, width: 2, height: 2, borderRadius: 1, background: LIGHT, opacity: 0.2 + random(`so${i}`) * 0.4 * (0.6 + Math.sin(frame / 10 + i) * 0.4) }} />
      ))}
      <div style={{ position: 'absolute', left: -pan, top: 0, width: 1800, height: h }}>
        {blds.map(([x, bh, bw], i) => (
          <div key={i} style={{ position: 'absolute', left: x, bottom: 120, width: bw - 12, height: bh, background: i === 3 ? '#0B1634' : '#060D24', borderTop: `2px solid ${CY}22` }}>
            {Array.from({ length: Math.floor(bh / 90) * 3 }, (_, k) => (
              <div key={k} style={{ position: 'absolute', left: 26 + (k % 3) * ((bw - 60) / 3), top: 30 + Math.floor(k / 3) * 90, width: (bw - 90) / 3, height: 46, background: '#0C1838', border: '1px solid #ffffff08' }} />
            ))}
            {i === 3 ? (
              // a padaria: vitrine no térreo
              <div style={{ position: 'absolute', left: 30, right: 30, bottom: 0, height: 210, background: lit > 0 ? `linear-gradient(180deg, ${WARM} 0%, #FFB347 100%)` : '#0C1838',
                opacity: 0.25 + lit * 0.75, boxShadow: lit > 0 ? `0 0 ${80 * lit}px ${WARM}cc, 0 0 ${200 * lit}px ${WARM}55` : 'none', border: `3px solid #000` }}>
                <div style={{ position: 'absolute', left: '50%', top: 20, bottom: 0, width: 6, background: '#1a1208', opacity: 0.6 }} />
                <div style={{ position: 'absolute', left: 30, bottom: 34, width: 60, height: 60, borderRadius: '50%', background: '#B86A2E', opacity: lit * 0.8 }} />
                <div style={{ position: 'absolute', left: 100, bottom: 34, width: 80, height: 46, borderRadius: 30, background: '#C98A3E', opacity: lit * 0.8 }} />
              </div>
            ) : null}
          </div>
        ))}
        {/* luz da vitrine no chão */}
        <div style={{ position: 'absolute', left: 820, bottom: 0, width: 360, height: 140, background: `radial-gradient(ellipse at 50% 0%, ${WARM}${Math.round(lit * 150).toString(16).padStart(2, '0')} 0%, transparent 70%)` }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120, background: 'linear-gradient(180deg, #050A1C, #02040B)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 118, height: 2, background: `${CY}33` }} />
    </div>
  );
}

// ---------- cenas ----------

// 1. "Isso aqui era só uma frase, escrita num guardanapo." — o guardanapo voa do escuro girando (como o celular da referência)
function S1({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cEsc = cueOf(scene, fps, 'escrita', 0, 1.4), cGua = cueOf(scene, fps, 'guardanapo', 0, 2.2);
  const fly = spring({ frame: f - 2, fps, config: { damping: 18, mass: 1.1, stiffness: 60 } });
  const write = ip(f, [cEsc - 4, Math.max(cEsc + 20, len - 6)], [0, 1]);
  const rotY = interpolate(fly, [0, 1], [520, -16]), rotX = interpolate(fly, [0, 1], [70, 14]), z = interpolate(fly, [0, 1], [-2600, 0]);
  const drift = Math.sin(f / 30) * 3;
  const lbl = lin(f, cGua, cGua + 10);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: W / 2 - 520, top: 120, width: 1040, height: 1040, borderRadius: '50%', background: `radial-gradient(circle, ${CY}55 0%, ${CY}18 35%, transparent 68%)`, opacity: fly }} />
      <AbsoluteFill style={{ perspective: 1600 }}>
        <div style={{ position: 'absolute', left: W / 2 - 320, top: 330, transform: `translateZ(${z}px) rotateY(${rotY + drift}deg) rotateX(${rotX}deg) rotateZ(${-6 + drift}deg)`, transformStyle: 'preserve-3d' }}>
          <Napkin size={640} write={write} frame={f} />
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1090, textAlign: 'center', ...monoS(24, CY, 8), ...blurIn(lbl, 16) }}>IDEIA ORIGINAL // 1 FRASE</div>
      <Sfx at={2} name="whoosh" volume={0.55} />
      <Sfx at={Math.round(fps * 0.9)} name="impact" volume={0.35} />
      <Sfx at={cEsc} name="type" volume={0.25} />
      <Sfx at={cEsc + 6} name="type" volume={0.2} />
      <Sfx at={cEsc + 12} name="type" volume={0.2} />
    </AbsoluteFill>
  );
}

// 2. "Um café que acorda o bairro inteiro." — mergulho na frase; luz de projetor e tipografia 3D com tarja (como o "make it move")
function S2({ scene, fps, len }) {
  const f = useCurrentFrame();
  const ws = scene.words.map((w) => Math.round((w.start - scene.start) * fps));
  const rot = interpolate(f, [0, len], [-13, -5]);
  const sc = interpolate(f, [0, len], [0.96, 1.08]);
  // a "câmera" sobe acompanhando a linha que está sendo dita
  const line = ws[5] !== undefined && f >= ws[5] - 3 ? 2 : ws[3] !== undefined && f >= ws[3] - 3 ? 1 : 0;
  const ty = ip(f, [ws[3] - 4, ws[3] + 8, ws[5] - 4, ws[5] + 8, ws[6] - 4, ws[6] + 8], [60, -60, -60, -170, -170, -230], cl);
  const box = interpolate(f, [ws[3], ws[3] + 7], [0, 1], { ...cl, easing: ease });
  const big = { fontFamily: FONT, fontWeight: 900, fontSize: 150, letterSpacing: -5, color: BG, lineHeight: 1 };
  return (
    <AbsoluteFill>
      {/* luz de projetor branca com vinheta (fundo claro da referência) */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 62% 45% at 50% 42%, #FFFFFF 0%, #EEF2F7 45%, #9AA6B8 78%, ${BG} 100%)` }} />
      <AbsoluteFill style={{ opacity: 0.08, backgroundImage: `repeating-linear-gradient(90deg, ${BG} 0 2px, transparent 2px 120px)` }} />
      <div style={{ position: 'absolute', left: 150, top: 560, width: 900, transform: `translateY(${ty}px) rotate(${rot}deg) scale(${sc})`, transformOrigin: '30% 50%' }}>
        <div style={{ ...big }}>
          <Word f={f} at={ws[0]} id="w0" style={{ marginRight: 34 }}>Um</Word>
          <Word f={f} at={ws[1]} id="w1">café</Word>
        </div>
        <div style={{ ...big, display: 'flex', alignItems: 'center', gap: 26, marginTop: 10 }}>
          <Word f={f} at={ws[2]} id="w2" style={{ fontSize: 96, fontWeight: 700, color: '#3B4A66' }}>que</Word>
          <span style={{ position: 'relative', display: 'inline-block', padding: '4px 26px 14px' }}>
            <span style={{ position: 'absolute', inset: 0, background: BG, transform: `scaleX(${box})`, transformOrigin: 'left', boxShadow: `0 18px 40px ${BG}55` }} />
            <Word f={f} at={ws[3]} id="w3" style={{ position: 'relative', color: box > 0.5 ? LIGHT : BG }}>acorda</Word>
          </span>
        </div>
        <div style={{ ...big, marginTop: 6 }}>
          <Word f={f} at={ws[4]} id="w4" style={{ marginRight: 34, fontSize: 120 }}>o</Word>
          <Word f={f} at={ws[5]} id="w5">bairro</Word>
        </div>
        <div style={{ ...big, marginTop: 6, position: 'relative', display: 'inline-block' }}>
          <Word f={f} at={ws[6]} id="w6" style={{ color: '#0A62A8' }}>inteiro.</Word>
          <div style={{ position: 'absolute', left: 0, bottom: -8, height: 16, width: '100%', background: CY, transform: `scaleX(${lin(f, ws[6] + 4, ws[6] + 14)})`, transformOrigin: 'left' }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1420, textAlign: 'center', ...monoS(22, BG, 8), opacity: 0.55 * (line >= 0 ? 1 : 0) }}>A FRASE DA MARCA</div>
      {ws.map((at, i) => <Sfx key={i} at={at - 2} name={i === 3 ? 'impact' : 'swipe'} volume={i === 3 ? 0.3 : 0.32} />)}
    </AbsoluteFill>
  );
}

// 3. "Toda marca tem uma frase assim. Mas no papel, ela não arrepia ninguém." — slogans genéricos caem e ficam cinza; emoção em linha reta
function S3({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cToda = cueOf(scene, fps, 'toda', 0, 0.1), cPapel = cueOf(scene, fps, 'papel', 0, 1.6), cArr = cueOf(scene, fps, 'arrepia', 0, 2.6), cNing = cueOf(scene, fps, 'ninguem', 0, 3.1);
  const slips = ['Um café que acorda o bairro inteiro.', 'Qualidade em primeiro lugar.', 'Feito com carinho.', 'O melhor da cidade.'];
  const fall = lin(f, cPapel - 2, cPapel + 14);
  const meter = sp(f, cArr - 4, fps);
  const glitchOn = f >= cNing && f < cNing + 10;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ perspective: 1400, perspectiveOrigin: '50% 20%' }}>
        {slips.map((s, i) => {
          const a = sp(f, cToda + i * 4, fps);
          const y = 300 + i * 150;
          const gray = i === 0 ? fall : Math.min(1, fall * 1.2);
          return (
            <div key={i} style={{ position: 'absolute', left: 120 + (i % 2) * 40, top: y, width: 800, padding: '26px 34px', borderRadius: 8,
              background: i === 0 ? '#EEE7DA' : '#D9DEE6', color: BG, fontFamily: i === 0 ? HAND : FONT, fontWeight: 700, fontSize: i === 0 ? 62 : 46,
              opacity: a * (1 - fall * 0.45), filter: `grayscale(${gray}) brightness(${1 - gray * 0.55}) ${a < 0.99 ? `blur(${(1 - a) * 12}px)` : ''}`,
              transform: `translateY(${(1 - a) * -80 + fall * 90}px) rotateX(${fall * 62}deg) rotateZ(${(i % 2 ? 3 : -3) * (1 - fall)}deg)`, transformOrigin: 'bottom',
              boxShadow: '0 20px 50px #00000088' }}>{s}</div>
          );
        })}
      </AbsoluteFill>
      {/* medidor de emoção: linha reta */}
      <div style={{ position: 'absolute', left: 110, top: 1080, width: 860, height: 230, border: `1.5px solid ${CY}55`, borderRadius: 12, background: `${SURF}dd`, ...blurIn(meter, 30),
        transform: `translateX(${glitchOn ? (random(`gx${f}`) - 0.5) * 40 : 0}px)`, filter: glitchOn ? `drop-shadow(8px 0 0 #FF2E88aa) drop-shadow(-8px 0 0 ${CY}aa)` : (meter < 0.99 ? `blur(${(1 - meter) * 14}px)` : undefined) }}>
        <div style={{ position: 'absolute', left: 28, top: 20, ...monoS(22, CY, 6) }}>REAÇÃO DE QUEM LÊ</div>
        <div style={{ position: 'absolute', right: 28, top: 14, fontFamily: FONT, fontWeight: 800, fontSize: 54, color: f >= cNing ? '#FF5A7A' : LIGHT }}>{Math.round(ip(f, [cArr, cNing], [12, 0]))}%</div>
        <svg width="860" height="230" style={{ position: 'absolute', left: 0, top: 0 }}>
          <path d={`M30 150 ${Array.from({ length: 40 }, (_, k) => { const x = 30 + k * 20.5; const amp = ip(f, [cArr, cNing], [26, 0]); return `L${x} ${150 + (k % 7 === 3 ? -amp * 2 : Math.sin(k * 1.7) * amp * 0.3)}`; }).join(' ')}`}
            fill="none" stroke={f >= cNing ? '#FF5A7A' : CY} strokeWidth="4" strokeDasharray="1000" strokeDashoffset={1000 - meter * 1000} style={{ filter: `drop-shadow(0 0 8px ${CY})` }} />
        </svg>
      </div>
      <Sfx at={cToda} name="pop" volume={0.3} />
      <Sfx at={cToda + 4} name="pop" volume={0.25} />
      <Sfx at={cToda + 8} name="pop" volume={0.25} />
      <Sfx at={cPapel - 2} name="whoosh" volume={0.35} />
      <Sfx at={cNing - 1} name="glitch" volume={0.45} />
    </AbsoluteFill>
  );
}

// 4. "Pra virar cena de cinema, essa frase precisa responder quatro perguntas." — 4 girando em 3D, letras orbitando, CENA vazada ao fundo
function S4({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cCena = cueOf(scene, fps, 'cena', 0, 0.4), cQuat = cueOf(scene, fps, 'quatro', 0, 2.4), cPerg = cueOf(scene, fps, 'perguntas', 0, 2.9);
  const bg = 0.45 + 0.55 * lin(f, cCena - 2, cCena + 12);
  const four = spring({ frame: f - cQuat + 3, fps, config: { damping: 11, mass: 0.7 } });
  const spin = f * 2.4 + (1 - four) * 220;
  const orbit = sp(f, cPerg - 2, fps);
  const words = ['QUEM', 'ONDE', 'COMO', 'SENTE'];
  return (
    <AbsoluteFill>
      {/* palavra vazada repetida, em diagonal (o "MOVE MOVE" da referência) */}
      <AbsoluteFill style={{ opacity: bg * 0.5, transform: `rotate(-24deg) scale(1.6)`, overflow: 'visible' }}>
        {Array.from({ length: 11 }, (_, r) => (
          <div key={r} style={{ position: 'absolute', left: -600 + ((r * 170 + f * (r % 2 ? 3 : -3)) % 340), top: -300 + r * 230, whiteSpace: 'nowrap', fontFamily: FONT, fontWeight: 900, fontSize: 220,
            color: 'transparent', WebkitTextStroke: `2px ${CY}55`, letterSpacing: 4 }}>CENA CENA CENA CENA CENA</div>
        ))}
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: W / 2 - 480, top: 200, width: 960, height: 960, borderRadius: '50%', background: `radial-gradient(circle, ${CY}66 0%, ${CY}1c 38%, transparent 66%)`, opacity: 0.4 + four * 0.6 }} />
      <AbsoluteFill style={{ perspective: 1400 }}>
        <div style={{ position: 'absolute', left: W / 2, top: 690, transformStyle: 'preserve-3d', transform: `scale(${four}) rotateX(-8deg) rotateY(${spin}deg)` }}>
          {Array.from({ length: 14 }, (_, k) => (
            <div key={k} style={{ position: 'absolute', left: -170, top: -270, width: 340, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 520, lineHeight: 1,
              color: k === 13 ? LIGHT : k === 0 ? '#BFEFFF' : `hsl(200, 70%, ${14 + k * 2}%)`, transform: `translateZ(${k * 5 - 35}px)`, textShadow: k === 13 ? glow(CY, 26) : undefined, backfaceVisibility: 'visible' }}>4</div>
          ))}
        </div>
        {words.map((w, i) => {
          const ang = (f * 1.6 + i * 90) * (Math.PI / 180);
          const x = Math.cos(ang) * 330, z = Math.sin(ang) * 330;
          const front = (Math.sin(ang) + 1) / 2;
          return (
            <div key={w} style={{ position: 'absolute', left: W / 2 + x - 120, top: 655 + Math.sin(ang) * 330, width: 240, textAlign: 'center', ...monoS(46, front > 0.5 ? LIGHT : CY, 6), fontWeight: 600,
              opacity: orbit * (0.35 + front * 0.65), transform: `translateZ(${z}px) scale(${0.8 + front * 0.4})`, filter: `blur(${(1 - front) * 3 + (1 - orbit) * 12}px)` }}>{w}</div>
          );
        })}
      </AbsoluteFill>
      {/* antes do 4: "cena de cinema" no centro, sai no blur quando o número chega */}
      {four < 0.98 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 128, lineHeight: 1, letterSpacing: -4, color: LIGHT,
          opacity: lin(f, cCena - 3, cCena + 6) * (1 - four), filter: `blur(${four * 20}px)`, transform: `scale(${1 + four * 0.5})`, textShadow: glow(CY, 26) }}>
          cena de<br /><span style={{ color: CY }}>cinema</span>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1150, textAlign: 'center', ...monoS(26, CY, 10), ...blurIn(orbit, 16) }}>4 PERGUNTAS</div>
      <Sfx at={cCena - 2} name="riser" volume={0.3} />
      <Sfx at={cQuat - 3} name="impact" volume={0.55} />
      <Sfx at={cPerg} name="swipe" volume={0.35} />
    </AbsoluteFill>
  );
}

/** Rótulo de pergunta "01 — QUEM" no topo das cenas 5 a 8. */
function QLabel({ n, t, f, at }) {
  const a = sp(f, at - 3, fps30);
  return (
    <div style={{ position: 'absolute', left: 110, top: 210, display: 'flex', alignItems: 'baseline', gap: 22, ...blurIn(a, 20) }}>
      <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 110, color: CY, textShadow: glow(CY, 20), letterSpacing: -3 }}>{String(n).padStart(2, '0')}</span>
      <span style={{ ...monoS(34, LIGHT, 10), fontWeight: 600 }}>{t}</span>
    </div>
  );
}
const fps30 = 30;

// 5. "Primeira: quem está ali? Uma padeira, cinco da manhã, abrindo a porta sozinha." — relógio 05:00, porta abrindo em contraluz
function S5({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cQuem = cueOf(scene, fps, 'primeira', 0, 0.1), cPad = cueOf(scene, fps, 'padeira', 0, 1.6), cCinco = cueOf(scene, fps, 'cinco', 0, 2.3), cAbr = cueOf(scene, fps, 'abrindo', 0, 3.3), cSoz = cueOf(scene, fps, 'sozinha', 0, 4.2);
  const door = interpolate(f, [cAbr - 2, cAbr + 22], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const baker = sp(f, cPad - 3, fps);
  const clock = sp(f, cCinco - 3, fps);
  const solo = lin(f, cSoz - 2, cSoz + 10);
  const mins = Math.round(interpolate(f, [cCinco - 3, cCinco + 14], [52, 60], cl));
  const hh = mins >= 60 ? '05' : '04', mm = mins >= 60 ? '00' : String(mins).padStart(2, '0');
  return (
    <AbsoluteFill>
      <QLabel n={1} t="QUEM" f={f} at={cQuem} />
      {/* relógio */}
      <div style={{ position: 'absolute', right: 110, top: 225, fontFamily: MONO, fontWeight: 600, fontSize: 70, color: LIGHT, letterSpacing: 4, ...blurIn(clock, 20), textShadow: glow(CY, 14) }}>{hh}:{mm}<span style={{ fontSize: 28, color: CY, marginLeft: 12 }}>AM</span></div>
      {/* parede e porta */}
      <AbsoluteFill style={{ perspective: 1500 }}>
        <div style={{ position: 'absolute', left: 140, top: 400, width: 800, height: 860, background: 'linear-gradient(180deg, #08112A, #050B1D)', border: `1px solid ${CY}22` }}>
          {/* vão da porta com luz */}
          <div style={{ position: 'absolute', left: 230, top: 150, width: 340, height: 710, background: `linear-gradient(180deg, ${WARM} 0%, #FFB45A 100%)`, opacity: 0.1 + door * 0.9, boxShadow: door > 0.05 ? `0 0 ${140 * door}px ${WARM}88` : 'none' }} />
          {/* silhueta */}
          <div style={{ position: 'absolute', left: 400 - 95, top: 860 - 420, opacity: baker, transform: `translateY(${(1 - baker) * 30}px)`, filter: baker < 0.99 ? `blur(${(1 - baker) * 10}px)` : undefined }}><Baker h={420} c={door > 0.3 ? '#02050F' : '#1B2A4E'} /></div>
          {/* folha da porta */}
          <div style={{ position: 'absolute', left: 230, top: 150, width: 340, height: 710, transformOrigin: 'left', transform: `rotateY(${-door * 78}deg)`, background: 'linear-gradient(90deg, #0E1A3A, #132550)', border: `2px solid ${CY}44`, boxShadow: '0 0 40px #000' }}>
            <div style={{ position: 'absolute', left: 40, right: 40, top: 50, height: 260, border: `2px solid ${CY}33` }} />
            <div style={{ position: 'absolute', left: 40, right: 40, top: 360, height: 300, border: `2px solid ${CY}33` }} />
            <div style={{ position: 'absolute', right: 30, top: 380, width: 16, height: 16, borderRadius: 8, background: CY }} />
          </div>
          {/* luz no chão */}
          <div style={{ position: 'absolute', left: 120, right: 120, top: 860, height: 200, background: `radial-gradient(ellipse at 50% 0%, ${WARM}99 0%, transparent 65%)`, opacity: door }} />
          <div style={{ position: 'absolute', left: 20, top: 30, ...monoS(20, `${CY}aa`, 4), opacity: baker }}>PERSONAGEM: PADEIRA</div>
          <div style={{ position: 'absolute', right: 20, top: 30, ...monoS(20, `${CY}aa`, 4), opacity: solo }}>1 PESSOA · RUA VAZIA</div>
        </div>
      </AbsoluteFill>
      <Sfx at={cPad - 2} name="pop" volume={0.3} />
      <Sfx at={cCinco - 2} name="tick" volume={0.45} />
      <Sfx at={cCinco + 4} name="tick" volume={0.4} />
      <Sfx at={cAbr - 1} name="whoosh" volume={0.4} />
    </AbsoluteFill>
  );
}

// 6. "Segunda: onde? Uma rua ainda escura, e a única luz acesa no quarteirão é a dela." — vitrine acende na rua escura
function S6({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cOnde = cueOf(scene, fps, 'segunda', 0, 0.1), cRua = cueOf(scene, fps, 'rua', 0, 1.2), cLuz = cueOf(scene, fps, 'luz', 0, 2.6), cDela = cueOf(scene, fps, 'dela', 0, 3.8);
  const lit = ip(f, [cLuz - 2, cLuz + 4, cLuz + 6, cLuz + 12], [0, 0.85, 0.5, 1], cl);
  const street = sp(f, 0, fps);
  const pan = interpolate(f, [0, len], [120, 380]);
  const tag = lin(f, cDela - 2, cDela + 10);
  return (
    <AbsoluteFill>
      <QLabel n={2} t="ONDE" f={f} at={cOnde} />
      <div style={{ position: 'absolute', left: 60, top: 400, width: 960, height: 860, borderRadius: 16, overflow: 'hidden', border: `1.5px solid ${CY}44`, ...blurIn(street, 30) }}>
        <div style={{ transform: `scale(${1 + lit * 0.06})`, transformOrigin: '60% 80%' }}><Street w={960} h={860} lit={lit} frame={f} pan={pan} /></div>
      </div>
      <div style={{ position: 'absolute', left: 120, top: 1180, ...monoS(22, WARM, 5), opacity: tag }}>● ÚNICA LUZ ACESA · 05:02</div>
      <Sfx at={cRua - 2} name="swipe" volume={0.3} />
      <Sfx at={cLuz - 2} name="shutter" volume={0.5} />
      <Sfx at={cLuz} name="ding" volume={0.25} />
    </AbsoluteFill>
  );
}

// 7. "Terceira: como a câmera olha? Bem de perto, no vapor subindo da primeira xícara." — visor de câmera foca a xícara
function S7({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cComo = cueOf(scene, fps, 'terceira', 0, 0.1), cPerto = cueOf(scene, fps, 'perto', 0, 1.7), cVap = cueOf(scene, fps, 'vapor', 0, 2.3), cXic = cueOf(scene, fps, 'xicara', 0, 3.4);
  const vf = sp(f, cComo - 3, fps);
  const zoom = interpolate(f, [cPerto - 3, cPerto + 16], [1, 1.55], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const focus = interpolate(f, [cPerto - 3, cPerto + 10, cPerto + 14], [12, 6, 0], cl);
  const steam = lin(f, cVap - 3, cVap + 24);
  const ok = f >= cPerto + 12;
  const ln = `3px solid ${ok ? CY : LIGHT}`;
  return (
    <AbsoluteFill>
      <QLabel n={3} t="CÂMERA" f={f} at={cComo} />
      <div style={{ position: 'absolute', left: 80, top: 400, width: 920, height: 860, borderRadius: 18, overflow: 'hidden', background: 'radial-gradient(circle at 50% 55%, #1A2A4A 0%, #060C1E 70%)', ...blurIn(vf, 30) }}>
        {/* luz quente atrás da xícara */}
        <div style={{ position: 'absolute', left: 260, top: 260, width: 400, height: 400, borderRadius: '50%', background: WARM, opacity: 0.22, filter: 'blur(90px)' }} />
        <div style={{ position: 'absolute', left: 460 - 190, top: 170, transform: `scale(${zoom})`, transformOrigin: '50% 30%', filter: focus > 0.3 ? `blur(${focus}px)` : undefined }}>
          <Cup w={380} steam={steam} frame={f} />
        </div>
        {/* visor */}
        {[{ left: 40, top: 40, borderLeft: ln, borderTop: ln }, { right: 40, top: 40, borderRight: ln, borderTop: ln }, { left: 40, bottom: 40, borderLeft: ln, borderBottom: ln }, { right: 40, bottom: 40, borderRight: ln, borderBottom: ln }]
          .map((s, i) => <div key={i} style={{ position: 'absolute', width: 60, height: 60, ...s }} />)}
        <div style={{ position: 'absolute', left: 460 - 110 * (ok ? 0.8 : 1), top: 300 - 80, width: 220 * (ok ? 0.8 : 1), height: 160 * (ok ? 0.8 : 1), border: `3px solid ${ok ? CY : LIGHT}`, boxShadow: ok ? glow(CY, 12) : 'none' }} />
        <div style={{ position: 'absolute', left: 70, top: 66, ...monoS(22, LIGHT, 4), display: 'flex', gap: 10, alignItems: 'center' }}><span style={{ width: 14, height: 14, borderRadius: 7, background: '#FF3B4E', opacity: Math.floor(f / 12) % 2 ? 0.3 : 1 }} />REC</div>
        <div style={{ position: 'absolute', right: 70, top: 66, ...monoS(22, ok ? CY : LIGHT, 4) }}>{ok ? 'AF ✓ FOCO' : 'AF ···'}</div>
        <div style={{ position: 'absolute', left: 70, bottom: 64, ...monoS(22, MUTED, 4) }}>85MM · F/1.4</div>
        <div style={{ position: 'absolute', right: 70, bottom: 64, ...monoS(22, WARM, 4), opacity: lin(f, cXic, cXic + 8) }}>1ª XÍCARA DO DIA</div>
      </div>
      <Sfx at={cComo - 2} name="shutter" volume={0.35} />
      <Sfx at={cPerto + 12} name="tick" volume={0.5} />
      <Sfx at={cVap - 2} name="whoosh" volume={0.2} />
    </AbsoluteFill>
  );
}

// 8. "E a quarta, a mais importante: o que quem assiste sente? Que o dia de todo mundo começa ali." — texto com brilho sobre preto, barras passando
function S8({ scene, fps, len }) {
  const f = useCurrentFrame();
  const ws = scene.words.map((w) => Math.round((w.start - scene.start) * fps));
  const idxOf = (p, n = 0) => { const k = scene.words.map((w, i) => [norm(w.text), i]).filter(([t]) => t === p); return (k[n] || k[0] || [0, 0])[1]; };
  const iO = idxOf('o', 0), iSente = idxOf('sente'), iQue = idxOf('que', 1), iCom = idxOf('comeca');
  const phaseB = f >= ws[iO] - 4, phaseC = f >= ws[iQue] - 4;
  const aA = 1 - lin(f, ws[iO] - 6, ws[iO]);
  const aB = phaseC ? 1 - lin(f, ws[iQue] - 6, ws[iQue]) : 1;
  const sente = spring({ frame: f - ws[iSente] + 2, fps, config: { damping: 10, mass: 0.6 } });
  const tilt = ip(f, [ws[iQue], len], [-8, -3]);
  const bars = ip(f, [ws[iCom] - 4, len + 6], [-150, 2700], cl);
  const words = scene.words;
  const W8 = (i, style) => <Word key={i} f={f} at={ws[i]} id={`s8w${i}`} style={{ marginRight: '0.24em', ...style }}>{words[i].text.replace(/[,:?.]/g, '')}</Word>;
  return (
    <AbsoluteFill style={{ background: '#01030A' }}>
      <div style={{ position: 'absolute', left: W / 2 - 560, top: 300, width: 1120, height: 1120, borderRadius: '50%', background: `radial-gradient(circle, ${CY}2a 0%, transparent 60%)`, opacity: phaseB ? 1 : 0.5 }} />
      {/* fase A: "E a quarta, a mais importante" */}
      {aA > 0 ? (
        <div style={{ position: 'absolute', left: 110, top: 520, opacity: aA, filter: aA < 0.99 ? `blur(${(1 - aA) * 16}px)` : undefined }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
            <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 210, color: CY, textShadow: glow(CY, 34), letterSpacing: -6, opacity: lin(f, ws[2] - 3, ws[2] + 6) }}>04</span>
            <span style={{ ...monoS(36, LIGHT, 10), opacity: lin(f, ws[2], ws[2] + 8) }}>A ÚLTIMA</span>
          </div>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 92, color: LIGHT, lineHeight: 1.05, marginTop: 20 }}>
            {[3, 4, 5].map((i) => (i < iO ? W8(i, { color: i === 5 ? CY : LIGHT, textShadow: i === 5 ? glow(CY, 18) : undefined }) : null))}
          </div>
        </div>
      ) : null}
      {/* fase B: "o que quem assiste SENTE?" */}
      {phaseB && aB > 0 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', opacity: aB, filter: aB < 0.99 ? `blur(${(1 - aB) * 16}px)` : undefined }}>
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 70, color: MUTED }}>{Array.from({ length: iSente - iO }, (_, k) => W8(iO + k))}</div>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 250, letterSpacing: -8, color: LIGHT, marginTop: 10, opacity: Math.min(1, sente * 1.4),
            transform: `scale(${0.6 + sente * 0.4})`, textShadow: `0 0 30px ${CY}, 0 0 80px ${CY}aa, 0 0 160px ${CY}66` }}>sente?</div>
        </div>
      ) : null}
      {/* fase C: "Que o dia de todo mundo começa ali." empilhado e inclinado */}
      {phaseC ? (
        <div style={{ position: 'absolute', left: 100, top: 500, width: 900, transform: `rotate(${tilt}deg)` }}>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 84, color: MUTED }}>{Array.from({ length: Math.max(0, idxOf('todo') - iQue) }, (_, k) => W8(iQue + k))}</div>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 130, color: LIGHT, letterSpacing: -3, lineHeight: 1 }}>{Array.from({ length: Math.max(0, iCom - idxOf('todo')) }, (_, k) => W8(idxOf('todo') + k))}</div>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 170, color: CY, letterSpacing: -5, lineHeight: 1.05, textShadow: glow(CY, 30) }}>{Array.from({ length: words.length - iCom }, (_, k) => W8(iCom + k, { color: CY }))}</div>
        </div>
      ) : null}
      {/* barras verticais passando na frente (parallax, como na referência) */}
      {f >= ws[iCom] - 4 ? Array.from({ length: 7 }, (_, k) => (
        <div key={k} style={{ position: 'absolute', top: 200, height: 1400, width: 84, borderRadius: 42, left: bars - k * 230,
          background: `linear-gradient(90deg, #050A18, #2A3B60 30%, #9FB2D4 46%, #2A3B60 62%, #050A18)`, boxShadow: `inset 0 0 10px #000, 0 0 30px #000` }} />
      )) : null}
      <Sfx at={ws[2] - 2} name="impact" volume={0.3} />
      <Sfx at={ws[iSente] - 3} name="impact" volume={0.55} />
      <Sfx at={ws[iSente] - 10} name="riser" volume={0.25} />
      <Sfx at={ws[iQue] - 3} name="whoosh" volume={0.3} />
      <Sfx at={ws[iCom] - 3} name="whoosh" volume={0.45} />
    </AbsoluteFill>
  );
}

// 9. "Com essas quatro respostas, a Insert transforma a frase em filme: personagem, luz, câmera e som, com acabamento de cinema." — as 4 respostas montam o quadro de cinema
function S9({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cIns = cueOf(scene, fps, 'insert', 0, 1.2), cFil = cueOf(scene, fps, 'filme', 0, 2.4);
  const chips = [['PERSONAGEM', cueOf(scene, fps, 'personagem', 0, 3)], ['LUZ', cueOf(scene, fps, 'luz', 0, 3.6)], ['CÂMERA', cueOf(scene, fps, 'camera', 0, 4)], ['SOM', cueOf(scene, fps, 'som', 0, 4.5)]];
  const cAcab = cueOf(scene, fps, 'acabamento', 0, 5.2);
  const logo = sp(f, cIns - 3, fps);
  const film = spring({ frame: f - cFil + 3, fps, config: { damping: 14, mass: 0.8 } });
  const fin = lin(f, cAcab - 2, cAcab + 12);
  const flare = interpolate(f, [cFil, cFil + 20], [-0.4, 1.4], cl);
  const fw = 900, fh = 640;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 220, display: 'flex', justifyContent: 'center', ...blurIn(logo, 20) }}>
        <Img src={staticFile('logo.png')} style={{ width: 380, filter: `drop-shadow(0 0 18px ${CY}88)` }} />
      </div>
      {/* napkin -> filme: o guardanapo pequeno some dentro do quadro */}
      <div style={{ position: 'absolute', left: W / 2 - 150, top: 560, opacity: 1 - film, transform: `scale(${1 - film * 0.6}) rotate(${-8 + film * 8}deg)` }}><Napkin size={300} write={1} /></div>
      <div style={{ position: 'absolute', left: W / 2 - fw / 2, top: 400, width: fw, height: fh, borderRadius: 10, overflow: 'hidden', opacity: film, transform: `scale(${0.4 + film * 0.6})`,
        border: `1.5px solid ${CY}88`, boxShadow: `0 0 ${50 + fin * 60}px ${CY}55` }}>
        <div style={{ transform: `scale(${1.05 + f * 0.0015})`, transformOrigin: '65% 80%' }}><Street w={fw} h={fh} lit={1} frame={f} pan={interpolate(f, [0, len], [260, 330])} /></div>
        {/* personagem na porta, vapor */}
        <div style={{ position: 'absolute', left: 560 - 130 - 70 + 30, top: fh - 120 - 170, opacity: lin(f, chips[0][1], chips[0][1] + 8) }}><Baker h={170} /></div>
        {/* luz: brilho quente extra */}
        <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 62% 78%, ${WARM}55, transparent 45%)`, opacity: lin(f, chips[1][1], chips[1][1] + 8), mixBlendMode: 'screen' }} />
        {/* acabamento: tarjas de cinema, granulação, correção de cor */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 80 * fin, background: '#000' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 * fin, background: '#000' }} />
        <div style={{ position: 'absolute', inset: 0, opacity: 0.12 * fin, backgroundImage: 'radial-gradient(#fff 0.8px, transparent 1px)', backgroundSize: '5px 5px', backgroundPosition: `${(f * 7) % 5}px ${(f * 3) % 5}px` }} />
        <div style={{ position: 'absolute', top: 0, bottom: 0, width: 200, left: `${flare * 100}%`, background: `linear-gradient(90deg, transparent, ${LIGHT}44, transparent)`, transform: 'skewX(-18deg)', mixBlendMode: 'screen' }} />
        <div style={{ position: 'absolute', left: 24, top: 24 + 80 * fin, ...monoS(18, LIGHT, 3) }}>CENA 01 · TAKE 01</div>
        <div style={{ position: 'absolute', right: 24, top: 24 + 80 * fin, ...monoS(18, CY, 3), opacity: lin(f, chips[2][1], chips[2][1] + 6) }}>● REC</div>
        <div style={{ position: 'absolute', right: 24, bottom: 20 + 80 * fin, ...monoS(18, CY, 3), opacity: fin }}>COR · FINAL</div>
        {/* som: ondas */}
        <svg width={fw} height="80" style={{ position: 'absolute', left: 0, bottom: 10 + 80 * fin, opacity: lin(f, chips[3][1], chips[3][1] + 6) }}>
          {Array.from({ length: 60 }, (_, k) => { const hgt = 6 + Math.abs(Math.sin(k * 0.7 + f / 3)) * 30 * (0.5 + random(`sw${k}`) * 0.5); return <rect key={k} x={30 + k * 14} y={40 - hgt / 2} width="6" height={hgt} rx="3" fill={CY} opacity="0.8" />; })}
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 1090, display: 'flex', justifyContent: 'space-between' }}>
        {chips.map(([t, at], i) => {
          const a = sp(f, at - 3, fps);
          return (
            <div key={t} style={{ padding: '14px 22px', borderRadius: 40, border: `2px solid ${a > 0.5 ? CY : `${CY}44`}`, background: a > 0.5 ? `${CY}22` : 'transparent', ...monoS(24, a > 0.5 ? LIGHT : `${MUTED}88`, 3),
              boxShadow: a > 0.5 ? glow(CY, 10) : 'none', transform: `scale(${0.85 + a * 0.15})` }}>{t}</div>
          );
        })}
      </div>
      <Sfx at={cIns - 2} name="pop" volume={0.3} />
      <Sfx at={cFil - 3} name="impact" volume={0.5} />
      {chips.map(([t, at]) => <Sfx key={t} at={at - 2} name="tick" volume={0.4} />)}
      <Sfx at={cAcab - 2} name="shutter" volume={0.4} />
    </AbsoluteFill>
  );
}

// 10. "Qual é a frase da sua marca? Escreve ela aqui nos comentários, que a gente te mostra como ela vira cena." — campo de comentário + logo
function S10({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cQual = cueOf(scene, fps, 'qual', 0, 0.1), cEsc = cueOf(scene, fps, 'escreve', 0, 1.6), cCom = cueOf(scene, fps, 'comentarios', 0, 2.6), cVira = cueOf(scene, fps, 'vira', 0, 4.4);
  const q = sp(f, cQual - 3, fps);
  const box = sp(f, cEsc - 4, fps);
  const typed = 'A frase da minha marca é...';
  const n = Math.floor(ip(f, [cEsc, cCom + 10], [0, typed.length]));
  const send = sp(f, cCom + 6, fps, { damping: 8, mass: 0.5 });
  const endA = sp(f, cVira - 4, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 300, opacity: 1 - endA * 0.85, filter: endA > 0.01 ? `blur(${endA * 8}px)` : undefined }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 112, lineHeight: 1.02, letterSpacing: -3, color: LIGHT, ...blurIn(q, 30) }}>Qual é a <span style={{ color: CY, textShadow: glow(CY, 22) }}>frase</span> da sua marca?</div>
        <div style={{ marginTop: 80, borderRadius: 26, background: `${SURF}ee`, border: `1.5px solid ${CY}66`, padding: '28px 30px', display: 'flex', alignItems: 'center', gap: 22, ...blurIn(box, 40), boxShadow: `0 0 50px ${CY}22` }}>
          <div style={{ width: 74, height: 74, borderRadius: 37, background: `linear-gradient(135deg, ${CY}, #2B5DFF)`, flexShrink: 0 }} />
          <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 40, color: n ? LIGHT : `${MUTED}88`, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {n ? typed.slice(0, n) : 'Adicione um comentário...'}<span style={{ opacity: Math.floor(f / 8) % 2 ? 0 : 1, color: CY }}>|</span>
          </div>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: send > 0.5 ? CY : 'transparent', border: `2px solid ${CY}`, display: 'grid', placeItems: 'center', transform: `scale(${1 + Math.sin(send * Math.PI) * 0.25})` }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={send > 0.5 ? BG : CY} strokeWidth="2.4" strokeLinejoin="round"><path d="M4 12l16-8-6 16-3-6.5z" /></svg>
          </div>
        </div>
        <div style={{ marginTop: 24, ...monoS(22, `${CY}aa`, 5), opacity: lin(f, cCom, cCom + 8) }}>↓ NOS COMENTÁRIOS</div>
      </div>
      {/* fechamento com logo (como o fim da referência) */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 600, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: endA, transform: `scale(${0.9 + endA * 0.1})`, filter: endA < 0.99 ? `blur(${(1 - endA) * 14}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 720, filter: `drop-shadow(0 0 24px ${CY}aa) drop-shadow(0 0 60px ${CY}55)` }} />
        <div style={{ marginTop: 34, fontFamily: FONT, fontWeight: 500, fontSize: 40, color: LIGHT, letterSpacing: 1 }}>Dê Play na sua imaginação.</div>
        <div style={{ marginTop: 16, ...monoS(22, CY, 8) }}>FILMES COM IA GENERATIVA</div>
      </div>
      <Sfx at={cQual - 2} name="swipe" volume={0.3} />
      {Array.from({ length: 6 }, (_, k) => <Sfx key={k} at={cEsc + k * 5} name="type" volume={0.22} />)}
      <Sfx at={cCom + 6} name="pop" volume={0.4} />
      <Sfx at={cVira - 4} name="impact" volume={0.5} />
      <Sfx at={cVira + 2} name="ding" volume={0.3} />
    </AbsoluteFill>
  );
}

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];
// como cada cena entra (a referência alterna mergulho, chicote com rastro e flash de luz)
const ENTER = ['none', 'flash', 'whip', 'push', 'whip', 'whipL', 'push', 'cut', 'whip', 'push'];
const NOCAP = new Set([1, 7]); // nessas a própria tipografia é a fala: sem legenda embaixo
const KEYS = new Set(['frase', 'guardanapo', 'papel', 'ninguem', 'cinema', 'quatro', 'perguntas', 'padeira', 'cinco', 'porta', 'escura', 'luz', 'perto', 'vapor', 'xicara', 'insert', 'filme', 'comentarios', 'cena', 'marca']);

// ---------- legenda ----------
function phrasesOf(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const gap = words[i + 1] ? words[i + 1].start - w.end : 0;
    if (/[.,:?!]$/.test(w.text) || cur.length >= 5 || gap > 0.35) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out;
}
function Caption({ scene, frame, fps }) {
  const t = scene.start + frame / fps;
  const phrases = phrasesOf(scene.words);
  let idx = phrases.findIndex((p, i) => t < (phrases[i + 1]?.[0].start ?? 1e9) - 0.05);
  if (idx < 0) idx = phrases.length - 1;
  const p = phrases[idx];
  const nextStart = phrases[idx + 1]?.[0].start;
  const leave = nextStart ? interpolate((nextStart - t) * fps, [0, 5], [1, 0], cl) : 0;
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: 1360, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: 18, rowGap: 4,
      fontFamily: FONT, lineHeight: 1.12, opacity: 1 - leave, filter: leave ? `blur(${leave * 14}px)` : undefined, transform: `translateY(${-leave * 30}px)` }}>
      {p.map((w, i) => {
        const f = (t - w.start) * fps + 3;
        const a = interpolate(f, [0, 9], [0, 1], { ...cl, easing: ease });
        const key = KEYS.has(norm(w.text));
        return (
          <span key={i} style={{ display: 'inline-block', opacity: a, filter: a < 0.99 ? `blur(${(1 - a) * 16}px)` : undefined, transform: `translateY(${(1 - a) * 26}px)`,
            fontWeight: key ? 800 : 500, fontSize: key ? 72 : 62, color: key ? CY : LIGHT, letterSpacing: -0.5, textShadow: key ? glow(CY, 20) : `0 0 20px ${BG}, 0 2px 10px #000` }}>
            {w.text.replace(/['"“”‘’]/g, '')}
          </span>
        );
      })}
    </div>
  );
}

// ---------- moldura: fundo, câmera, grão ----------
function Backdrop({ frame }) {
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${DEEP} 0%, ${BG} 60%, #000 100%)`, overflow: 'hidden' }}>
      {Array.from({ length: 30 }, (_, i) => {
        const x = random(`px${i}`) * W, y0 = random(`py${i}`) * H, s2 = 0.2 + random(`ps${i}`) * 0.5;
        return <div key={i} style={{ position: 'absolute', left: x + Math.sin(frame / 50 + i) * 20, top: (y0 - frame * s2 + H * 4) % H, width: 3, height: 3, borderRadius: 2, background: CY, opacity: 0.1 + random(`po${i}`) * 0.25 }} />;
      })}
    </AbsoluteFill>
  );
}

function Camera({ children, local, len, idx, fps }) {
  const kind = ENTER[idx];
  const e = interpolate(local, [0, 10], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) });
  const t = local / fps;
  const drift = interpolate(local, [0, len], [1, 1.035]);
  const rz = Math.sin(t * 0.7 + idx) * 0.6;
  let tf = `scale(${drift}) rotate(${rz}deg)`, flt;
  let defs = null;
  if (kind === 'whip' || kind === 'whipL') {
    const dir = kind === 'whip' ? 1 : -1;
    tf = `translateX(${e * 700 * dir}px) ${tf}`;
    [defs, flt] = hblur(`cam${idx}`, e * 80);
  } else if (kind === 'push') {
    tf = `scale(${drift * (1 - e * 0.35)}) rotate(${rz + e * 6}deg)`;
    flt = e > 0.03 ? `blur(${e * 18}px)` : undefined;
  } else if (kind === 'flash') {
    tf = `scale(${drift * (1 + e * 0.25)})`;
  }
  return <AbsoluteFill style={{ transform: tf, filter: flt }}>{defs}{children}</AbsoluteFill>;
}

export const FraseCena = ({ scenes, voice, music }) => {
  useFonts();
  useHand();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.max(0, s.start - 0.15)));
  let idx = starts.findIndex((st, i) => t < (starts[i + 1] ?? 1e9));
  if (idx < 0) idx = scenes.length - 1;
  const from = Math.round(starts[idx] * fps);
  const len = Math.round(((starts[idx + 1] ?? durationInFrames / fps) - starts[idx]) * fps);
  const local = frame - from;
  const Scene = SCENES[idx] || S1;
  const sc = scenes[idx];
  const kind = ENTER[idx];
  const rgb = idx > 0 && local < 7 ? interpolate(local, [0, 7], [14, 0], cl) : 0;
  const flash = kind === 'flash' ? interpolate(local, [0, 2, 9], [0.95, 0.8, 0], cl) : kind === 'cut' ? interpolate(local, [0, 4], [0.35, 0], cl) : 0;
  const fadeEnd = interpolate(frame, [durationInFrames - 14, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Backdrop frame={frame} />
      <div style={{ position: 'absolute', inset: 0, filter: rgb ? `drop-shadow(${rgb}px 0 0 #FF2E8888) drop-shadow(${-rgb}px 0 0 ${CY}88)` : undefined }}>
        <Camera local={local} len={len} idx={idx} fps={fps}>
          <Sequence from={from} durationInFrames={len} layout="none" key={idx}>
            <Scene scene={sc} fps={fps} len={len} />
          </Sequence>
        </Camera>
        {NOCAP.has(idx) ? null : <Caption scene={sc} frame={local} fps={fps} />}
      </div>
      {/* vinheta + grão de filme por cima de tudo */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, #000000bb 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ opacity: 0.07, backgroundImage: 'radial-gradient(#ffffff 0.8px, transparent 1.2px)', backgroundSize: '6px 6px', backgroundPosition: `${(frame * 7) % 6}px ${(frame * 5) % 6}px`, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: '#FFFFFF', opacity: flash, pointerEvents: 'none' }} />
      {scenes.map((s, i) => (i > 0 && ENTER[i] !== 'flash' ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 5} name="whoosh" volume={0.32} /> : null))}
      {scenes.map((s, i) => (ENTER[i] === 'flash' ? <Sfx key={`f${i}`} at={Math.round(starts[i] * fps) - 2} name="impact" volume={0.45} /> : null))}
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
