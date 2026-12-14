// Motion 4 de dezembro para a INSERT: "Vídeo com cara de IA: 4 sinais" (mãos, rosto que muda, fala fora de sincronia,
// luz de plástico) e o que separa o amador do profissional.
// Formato: laboratório/perícia em fundo claro (cinza papel + preto + vermelho de alerta), linhas de scanner, ilustrações
// vetoriais para os defeitos (nada de imagem da Insert "estragada") e cenas REAIS da Insert só nos exemplos bons.
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#E9E8E4', INK = '#111111', RED = '#FF2D2D', MUT = '#6F6D68', GRN = '#14A66B', CARD = '#FFFFFF';
const FONT = 'Archivo', MONO = 'IBM Plex Mono';
const W = 1080, H = 1920;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 4) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};
const box = { background: CARD, border: `5px solid ${INK}`, borderRadius: 28, boxShadow: `12px 12px 0 ${INK}` };

function Sign({ f, fps, n, t }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: 70, top: 210, display: 'flex', alignItems: 'center', gap: 24, opacity: a, transform: `translateX(${(1 - a) * -50}px)` }}>
      <div style={{ width: 120, height: 120, borderRadius: 60, background: RED, display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 80, color: '#fff', transform: `rotate(${(1 - a) * -90}deg)` }}>{n}</div>
      <div>
        <div style={monoS(24, RED, 6)}>sinal {n} de 4</div>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 76, color: INK, letterSpacing: -2, lineHeight: 1 }}>{t}</div>
      </div>
    </div>
  );
}
/** círculo de alerta desenhado à mão */
function Ring({ f, at, x, y, r = 90 }) {
  const d = lin(f, at, at + 12);
  if (d <= 0) return null;
  const L = 2 * Math.PI * r * 1.1;
  return <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}><ellipse cx={x} cy={y} rx={r * 1.1} ry={r} fill="none" stroke={RED} strokeWidth="9" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - d)} transform={`rotate(-12 ${x} ${y})`} /></svg>;
}
function Label({ f, at, fps, t, x, y, c = RED }) {
  if (f < at) return null;
  const a = sp(f, at, fps, { damping: 11 });
  return <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${a}) rotate(-4deg)`, padding: '12px 24px', background: c, color: '#fff', borderRadius: 12, fontFamily: FONT, fontWeight: 900, fontSize: 46, whiteSpace: 'nowrap', boxShadow: `6px 6px 0 ${INK}` }}>{t}</div>;
}

// ---------- cenas ----------
function S1(P) { // reconhece em 1 segundo
  const { f, fps } = P;
  const scan = (f * 22) % 1500;
  const seg = cue(P, 'segundo', 0, 2);
  const c = lin(f, 6, seg + 6, Easing.linear);
  const cli = cue(P, 'cliente', 0, 3.5);
  const eye = sp(f, cli - 3, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 380, height: 800, ...box, overflow: 'hidden' }}>
        <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, #0000 0 38px, #0000000d 38px 40px), repeating-linear-gradient(90deg, #0000 0 38px, #0000000d 38px 40px)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: scan - 200, height: 200, background: `linear-gradient(180deg, #0000, ${RED}33)`, borderBottom: `5px solid ${RED}` }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 210, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 250, color: INK, letterSpacing: -8, fontVariantNumeric: 'tabular-nums' }}>{c.toFixed(1).replace('.', ',')}<span style={{ fontSize: 110 }}>s</span></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 520, textAlign: 'center', ...monoS(30, RED, 8) }}>{c >= 1 ? '● IA detectada' : 'analisando…'}</div>
      </div>
      {f >= cli - 3 ? <div style={{ position: 'absolute', left: 700, top: 1110, transform: `scale(${eye}) rotate(6deg)`, padding: '18px 26px', ...box, display: 'flex', alignItems: 'center', gap: 14 }}>
        <svg width="70" height="70" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="2.2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" fill={INK} /></svg>
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 40 }}>seu cliente</span>
      </div> : null}
    </AbsoluteFill>
  );
}
function S2(P) { // marca barata + 4 sinais
  const { f, fps } = P;
  const b = cue(P, 'barata', 0, 2), q = cue(P, 'quatro', 0, 5);
  const st = sp(f, Math.min(b - 2, 6), fps, { damping: 9, mass: 0.5, stiffness: 200 });
  const four = sp(f, q - 4, fps, { damping: 12 });
  return (
    <AbsoluteFill>
      {f >= Math.min(b - 2, 6) ? <div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', opacity: 1 - four * 0.85, transform: `translateY(${-four * 120}px)` }}>
        <div style={{ transform: `scale(${2 - st}) rotate(-8deg)`, padding: '20px 50px', border: `12px solid ${RED}`, borderRadius: 24, color: RED, fontFamily: FONT, fontWeight: 900, fontSize: 130, letterSpacing: -2, background: '#ffffffcc' }}>MARCA BARATA</div>
      </div> : null}
      {f >= q - 4 ? (
        <div style={{ position: 'absolute', left: 100, right: 100, top: 520, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30 }}>
          {['mãos', 'rosto', 'fala', 'luz'].map((t, i) => {
            const a = sp(f, q - 4 + i * 4, fps, { damping: 12 });
            return (
              <div key={t} style={{ ...box, height: 330, transform: `scale(${a}) rotate(${[-3, 2, 2, -2][i]}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 150, color: RED, lineHeight: 1 }}>{i + 1}</div>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 52, color: INK }}>{t}</div>
              </div>
            );
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
function Hand({ f, extra = 1, melt = 0 }) {
  // mão aberta estilizada (palma + dedos); o 6º dedo aparece com `extra`
  const fingers = [[-150, -60, 0.8, -28], [-80, -170, 1, -10], [0, -200, 1.08, 0], [80, -175, 1, 10], [150, -110, 0.85, 24]];
  return (
    <svg width="760" height="760" viewBox="-380 -400 760 760">
      <g fill="#F2C9A5" stroke={INK} strokeWidth="8" strokeLinejoin="round">
        {fingers.map(([x, y, s, r], i) => <rect key={i} x={x - 34} y={y - 150 * s + 60} width="68" height={220 * s + (i === 2 ? melt * 160 : 0)} rx="34" transform={`rotate(${r + Math.sin(f / 14 + i) * 2} ${x} ${y + 60})`} />)}
        {extra > 0 ? <rect x={210 - 30} y={-40} width="60" height={180 * extra} rx="30" transform={`rotate(48 210 40)`} /> : null}
        <rect x="-190" y="-40" width="380" height="330" rx="120" />
        <rect x="-300" y="40" width="80" height="210" rx="40" transform="rotate(-38 -260 120)" />
      </g>
    </svg>
  );
}
function S3(P) { // mãos
  const { f, fps } = P;
  const mais = cue(P, 'mais', 0, 1.6), der = cue(P, 'derrete', 0, 3.4);
  const ex = sp(f, mais - 3, fps);
  const melt = lin(f, der - 2, der + 30, Easing.in(Easing.quad));
  return (
    <AbsoluteFill>
      <Sign f={f} fps={fps} n="1" t="As mãos" />
      <div style={{ position: 'absolute', left: 160, top: 470, ...box, width: 760, height: 900, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
        <div style={{ transform: `rotate(${Math.sin(f / 40) * 3}deg) scale(${1 + f * 0.0004})` }}><Hand f={f} extra={ex} melt={melt} /></div>
      </div>
      <Ring f={f} at={mais + 2} x={760} y={830} r={120} />
      <Label f={f} fps={fps} at={mais + 4} t="+1 dedo" x={700} y={600} />
      <Label f={f} fps={fps} at={der} t="derretendo" x={160} y={1280} />
    </AbsoluteFill>
  );
}
function Face({ k = 0 }) {
  // rosto vetorial; k = 0..2 troca nariz, cabelo e idade (o defeito "personagem que muda")
  const hair = ['M-150 -60 Q-140 -230 0 -230 Q150 -230 150 -60 Q100 -160 0 -150 Q-100 -160 -150 -60Z', 'M-170 0 Q-180 -260 0 -250 Q190 -250 170 0 L150 -80 Q60 -170 -60 -150 Q-150 -120 -170 0Z', 'M-140 -120 Q-60 -200 40 -190 Q120 -180 140 -120 Q60 -150 0 -145 Q-80 -150 -140 -120Z'][k];
  const nose = ['M0 -10 Q-18 40 0 50 Q14 50 18 44', 'M0 -20 Q-40 50 -10 64 Q20 66 26 54', 'M0 -6 Q-8 30 4 36'][k];
  return (
    <svg width="560" height="640" viewBox="-280 -300 560 640">
      <ellipse cx="0" cy="20" rx="160" ry="200" fill="#EFC3A0" stroke={INK} strokeWidth="8" />
      <path d={hair} fill={['#3A2418', '#C9A060', '#9A9A9A'][k]} stroke={INK} strokeWidth="8" />
      <circle cx="-60" cy="-10" r="14" fill={INK} /><circle cx="60" cy="-10" r="14" fill={INK} />
      <path d={nose} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M-50 110 Q0 135 50 110" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      {k === 2 ? <><path d="M-110 40 Q-95 60 -80 50" stroke={INK} strokeWidth="5" fill="none" /><path d="M110 40 Q95 60 80 50" stroke={INK} strokeWidth="5" fill="none" /><path d="M-60 -60 L-20 -55 M60 -60 L20 -55" stroke={INK} strokeWidth="5" /></> : null}
    </svg>
  );
}
function S4(P) { // rosto que muda
  const { f, fps } = P;
  const nar = cue(P, 'nariz', 0, 3), cab = cue(P, 'cabelo', 0, 3.6), ida = cue(P, 'idade', 0, 4.2);
  const k = f >= ida - 2 ? 2 : f >= nar - 2 ? 1 : 0;
  const glitch = [nar, ida].some((x) => f >= x - 2 && f < x + 4) ? 1 : 0;
  return (
    <AbsoluteFill>
      <Sign f={f} fps={fps} n="2" t="O rosto que muda" />
      <div style={{ position: 'absolute', left: 140, top: 470, ...box, width: 800, height: 760, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
        <div style={{ transform: `translateX(${glitch * 18}px) scale(${1 + f * 0.0003})`, filter: glitch ? 'blur(2px)' : undefined }}><Face k={k} /></div>
        <div style={{ position: 'absolute', left: 30, top: 24, ...monoS(26, RED, 4) }}>quadro {k === 0 ? '001' : k === 1 ? '048' : '096'}</div>
      </div>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 1280, display: 'flex', gap: 18 }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ flex: 1, height: 110, borderRadius: 14, border: `5px solid ${i === k ? RED : INK}`, background: i <= k ? CARD : '#ffffff55', display: 'grid', placeItems: 'center', ...monoS(24, i === k ? RED : INK, 2) }}>
            {['nariz', 'cabelo', 'idade'][i]} {i <= k && i > 0 ? '≠' : ''}
          </div>
        ))}
      </div>
      <Ring f={f} at={cab - 2} x={540} y={640} r={180} />
    </AbsoluteFill>
  );
}
function S5(P) { // fala fora de sincronia
  const { f, fps } = P;
  const som = cue(P, 'som', 0, 2.4);
  const lag = 9; // ~0,3 s
  const mouth = (x) => Math.max(0, Math.sin(x / 3.2)) * (0.5 + 0.5 * Math.abs(Math.sin(x / 11)));
  const open = mouth(f);
  const off = lin(f, som - 4, som + 6);
  return (
    <AbsoluteFill>
      <Sign f={f} fps={fps} n="3" t="Fala fora de sincronia" />
      <div style={{ position: 'absolute', left: 140, top: 470, ...box, width: 800, height: 560, display: 'grid', placeItems: 'center' }}>
        <svg width="520" height="320" viewBox="-260 -160 520 320">
          <path d={`M-200 0 Q0 ${-30 - open * 20} 200 0 Q0 ${30 + open * 150} -200 0Z`} fill="#7A1E1E" stroke={INK} strokeWidth="10" />
          <path d={`M-150 ${8 + open * 4} Q0 ${-4} 150 ${8 + open * 4}`} stroke="#fff" strokeWidth="18" fill="none" opacity={open > 0.15 ? 1 : 0} />
        </svg>
        <div style={{ position: 'absolute', left: 30, top: 24, ...monoS(26, INK, 4) }}>boca</div>
      </div>
      <div style={{ position: 'absolute', left: 140, top: 1080, width: 800, height: 200, ...box, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 30, top: 18, ...monoS(26, INK, 4) }}>som</div>
        <svg width="800" height="200" style={{ position: 'absolute', inset: 0 }}>
          {Array.from({ length: 60 }, (_, i) => { const x = i * 13 + 20; const h = 8 + mouth(f - lag * off - (60 - i) * 0.6) * 120; return <rect key={i} x={x} y={110 - h / 2} width="7" height={h} rx="3" fill={off > 0.5 ? RED : INK} />; })}
          <line x1="410" y1="0" x2="410" y2="200" stroke={RED} strokeWidth="4" />
        </svg>
      </div>
      <Label f={f} fps={fps} at={som + 4} t="+0,3 s de atraso" x={460} y={1300} />
    </AbsoluteFill>
  );
}
function S6(P) { // luz de plástico x luz real (imagem real da Insert à direita)
  const { f, fps } = P;
  const div = 540 + Math.sin(f / 22) * 160;
  const a = sp(f, 0, fps);
  return (
    <AbsoluteFill>
      <Sign f={f} fps={fps} n="4" t="Luz de plástico" />
      <div style={{ position: 'absolute', left: 90, top: 470, width: 900, height: 1000, ...box, overflow: 'hidden', transform: `scale(${0.9 + a * 0.1})` }}>
        <Img src={staticFile('st/girl-real.jpg')} style={{ position: 'absolute', left: -60, top: -200, width: 1016, height: 2040 }} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: div - 90, height: '100%', overflow: 'hidden' }}>
          <Img src={staticFile('st/girl-real.jpg')} style={{ position: 'absolute', left: -60, top: -200, width: 1016, height: 2040, filter: 'blur(4px) saturate(2.1) contrast(0.72) brightness(1.25)' }} />
          <AbsoluteFill style={{ background: 'radial-gradient(circle at 40% 30%, #ffffff66 0%, #0000 40%)' }} />
        </div>
        <div style={{ position: 'absolute', left: div - 90 - 4, top: 0, width: 8, height: '100%', background: '#fff', boxShadow: '0 0 12px #0006' }} />
        <div style={{ position: 'absolute', left: 24, bottom: 24, ...monoS(28, '#fff', 4), background: RED, padding: '8px 14px', borderRadius: 8 }}>plástico</div>
        <div style={{ position: 'absolute', right: 24, bottom: 24, ...monoS(28, '#fff', 4), background: GRN, padding: '8px 14px', borderRadius: 8 }}>luz real</div>
      </div>
    </AbsoluteFill>
  );
}
function S7(P) { // trabalho depois da geração
  const { f, fps } = P;
  const items = [['tomada', 'escolher a melhor tomada', 'clips/leoes.mp4'], ['refazer', 'refazer o que não ficou bom', 'clips/rua.mp4'], ['quadro', 'revisar quadro a quadro', 'clips/menino.mp4']];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 220, ...monoS(28, RED, 6) }}>depois da geração</div>
      {items.map(([w, t, clip], i) => {
        const at = cue(P, w, 0, 3 + i * 1.5) - 4;
        const a = sp(f, 2 + i * 6, fps, { damping: 13 });
        const ck = sp(f, at + 4, fps, { damping: 10 });
        return (
          <div key={w} style={{ position: 'absolute', left: 70, right: 70, top: 300 + i * 380, height: 340, ...box, overflow: 'hidden', display: 'flex', transform: `translateX(${(1 - a) * (i % 2 ? 1 : -1) * 1100}px) rotate(${[-1, 1, -1][i]}deg)` }}>
            <div style={{ width: 520, height: '100%', overflow: 'hidden', borderRight: `5px solid ${INK}` }}>{f >= 2 + i * 6 ? <OffthreadVideo src={staticFile(clip)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}</div>
            <div style={{ flex: 1, padding: '0 30px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
              <div style={{ width: 70, height: 70, borderRadius: 35, background: GRN, display: 'grid', placeItems: 'center', transform: `scale(${ck})` }}><svg width="44" height="44" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#fff" strokeWidth="3.6" fill="none" strokeLinecap="round" /></svg></div>
              <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 42, color: INK, lineHeight: 1.1 }}>{t}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
const REEL = ['trem', 'menina', 'criancas', 'agua', 'estrada', 'vila'];
function S8(P) { // na Insert, cada plano é dirigido
  const { f, fps } = P;
  const end = Math.max(30, Math.round((P.scene.end - P.t0) * fps));
  const step = Math.max(8, Math.floor((end + 6) / REEL.length));
  const k = Math.min(REEL.length - 1, Math.floor(f / step));
  const lf = f - k * step;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 220, display: 'flex', alignItems: 'center', gap: 22, opacity: sp(f, 0, fps) }}>
        <Img src={staticFile('logo.png')} style={{ height: 60, filter: 'brightness(0)' }} />
        <span style={monoS(26, RED, 6)}>plano a plano</span>
      </div>
      <div style={{ position: 'absolute', left: 50, top: 420, width: 980, height: 980, ...box, overflow: 'hidden' }}>
        {REEL.map((c, i) => (
          <Sequence key={c} from={i * step} durationInFrames={i === REEL.length - 1 ? 9999 : step} layout="none">
            <AbsoluteFill><OffthreadVideo src={staticFile(`clips/${c}.mp4`)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.04 + lf * 0.004})` }} /></AbsoluteFill>
          </Sequence>
        ))}
        <div style={{ position: 'absolute', left: 24, top: 20, ...monoS(26, '#fff', 4), textShadow: '0 2px 8px #000' }}>plano {String(k + 1).padStart(2, '0')} ✓</div>
        <AbsoluteFill style={{ background: '#fff', opacity: interpolate(lf, [0, 3], [0.45, 0], cl) }} />
      </div>
    </AbsoluteFill>
  );
}
function S9(P) { // checklist + logo
  const { f, fps } = P;
  const end = Math.round((P.scene.end - P.t0) * fps);
  const out = lin(f, end, end + 10);
  const logo = sp(f, end + 4, fps, { damping: 18 });
  const ck = cue(P, 'checklist', 0, 2);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 420, ...box, padding: '40px 50px', opacity: 1 - out, transform: `translateY(${-out * 60}px) rotate(-1deg)` }}>
        <div style={{ ...monoS(28, RED, 6), marginBottom: 20 }}>antes de aprovar</div>
        {['mãos', 'rosto igual do início ao fim', 'fala sincronizada', 'luz com sombra de verdade'].map((t, i) => {
          const a = sp(f, ck + i * 7, fps, { damping: 11 });
          return (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 26, padding: '22px 0', borderBottom: i < 3 ? `3px dashed ${INK}33` : 'none' }}>
              <div style={{ width: 66, height: 66, borderRadius: 14, border: `5px solid ${INK}`, background: a > 0.5 ? GRN : CARD, display: 'grid', placeItems: 'center' }}>{a > 0.3 ? <svg width="42" height="42" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#fff" strokeWidth="3.6" fill="none" strokeLinecap="round" /></svg> : null}</div>
              <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 46, color: INK }}>{t}</span>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0004})`, filter: logo < 0.98 ? `blur(${(1 - logo) * 20}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 620, filter: 'brightness(0)' }} />
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 46, color: INK }}>Dê Play na sua imaginação.</div>
      </div>
    </AbsoluteFill>
  );
}
const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9];

function chunks(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => { cur.push(w); if (cur.length >= 4 || /[.,:?!]$/.test(w.text) || i === words.length - 1) { out.push(cur); cur = []; } });
  return out;
}
function Caption({ scene, t, top }) {
  const cs = chunks(scene.words);
  const c = cs.find((g, i) => t >= g[0].start - 0.08 && t < (cs[i + 1] ? cs[i + 1][0].start - 0.08 : g[g.length - 1].end + 0.35));
  if (!c) return null;
  const a = interpolate(t, [c[0].start - 0.08, c[0].start + 0.1], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '0 10px', fontFamily: FONT, fontWeight: 900, fontSize: 72, letterSpacing: -1.5, lineHeight: 1.12,
          color: now ? RED : on ? INK : `${INK}44`, textDecoration: now ? `underline 8px ${RED}` : 'none', textUnderlineOffset: 10 }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'up', 'left', 'left', 'left', 'left', 'up', 'up', 'up'];
export const CaraDeIA = ({ scenes, voice, music }) => {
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
  const kind = ENTER[idx];
  const inK = kind === 'up' || kind === 'left' ? interpolate(local, [0, 8], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }) : 0;
  const dx = kind === 'left' ? inK * 800 : 0, dy = kind === 'up' ? inK * 1000 : 0;
  const capOff = idx === 8 && local > Math.round((scenes[8].end - starts[8]) * fps);
  const capTop = idx === 6 ? 1470 : 1580;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ opacity: 0.6, backgroundImage: `linear-gradient(${INK}10 2px, transparent 2px), linear-gradient(90deg, ${INK}10 2px, transparent 2px)`, backgroundSize: '60px 60px', backgroundPosition: `${frame * 0.4}px 0` }} />
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${1 + local * 0.00015})`, filter: inK > 0.05 ? `blur(${inK * 12}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {capOff ? null : <Caption scene={scenes[idx]} t={t} top={capTop} />}
      <AbsoluteFill style={{ opacity: 0.05, backgroundImage: `radial-gradient(${INK} 0.8px, transparent 1.2px)`, backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name="whoosh" volume={0.36} /> : null))}
      {(() => { const out = []; const add = (si, w, name, vol = 0.45, d = 0) => { const s = scenes[si]; if (!s) return; const x = s.words.find((q) => norm(q.text).startsWith(w)); if (x) out.push(<Sfx key={`${si}${w}${d}`} at={Math.round(x.start * fps) + d} name={name} volume={vol} />); };
        add(0, 'segundo', 'glitch', 0.4, 4); add(1, 'barata', 'impact', 0.55, -2); add(1, 'quatro', 'pop', 0.4, -4);
        add(2, 'mais', 'pop', 0.45, 2); add(2, 'derrete', 'glitch', 0.35); add(3, 'nariz', 'glitch', 0.4, -2); add(3, 'idade', 'glitch', 0.4, -2);
        add(4, 'som', 'tick', 0.5, 4); add(6, 'tomada', 'pop', 0.4, -4); add(6, 'refazer', 'pop', 0.4, -4); add(6, 'quadro', 'pop', 0.4, -4); add(8, 'checklist', 'tick', 0.5);
        return out; })()}
      {scenes[8] ? <Sfx at={Math.round((scenes[8].end + 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: BG, opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
