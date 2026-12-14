// Motion 5 de dezembro para a INSERT: "Seu produto em qualquer cenário" (estudos de IA da Insert: carro, perfume, palco, porto).
// Formato: lookbook de cinema em violeta + laranja de pôr do sol, quadros widescreen com tarjas, tipografia condensada
// (eixo de largura da Archivo) em caixa alta. Imagens = estudos autorais da Insert (site-filmmaker/public/media/studies),
// apresentadas como estudos, nunca como campanha de cliente.
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#0E0718', VIO = '#B24DFF', ORG = '#FF8A3D', INK = '#F7F0FF', MUT = '#A497B8';
const FONT = 'Archivo', MONO = 'IBM Plex Mono';
const W = 1080, H = 1920;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 5) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const cond = (size, color = INK) => ({ fontFamily: FONT, fontWeight: 900, fontStretch: '62%', fontSize: size, color, lineHeight: 0.88, textTransform: 'uppercase', letterSpacing: -1 });
const glow = (c, r = 22) => `0 0 ${r}px ${c}88, 0 0 ${r * 2.2}px ${c}33`;
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};

/** Quadro widescreen com deriva (Ken Burns) e tarjas de cinema. */
function Shot({ f, src, top = 560, w = 1000, kb = 1, ox = 0.5, oy = 0.5, children, border = VIO }) {
  const h = Math.round(w * 0.665);
  const s = 1.06 + f * 0.0012 * kb;
  return (
    <div style={{ position: 'absolute', left: (W - w) / 2, top, width: w, height: h, borderRadius: 14, overflow: 'hidden', boxShadow: `0 40px 90px #000, 0 0 0 2px ${border}66, ${glow(border, 30)}` }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s}) translate(${(0.5 - ox) * 40 - f * 0.08 * kb}px, ${(0.5 - oy) * 30}px)`, transformOrigin: `${ox * 100}% ${oy * 100}%` }} />
      {children}
    </div>
  );
}
function Title({ f, fps, lines, top = 230, at = 0, color = INK }) {
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top }}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 4, fps, { damping: 15 });
        return <div key={i} style={{ overflow: 'hidden', paddingTop: 6 }}><div style={{ ...cond(104, i === lines.length - 1 ? color : INK), transform: `translateY(${(1 - a) * 110}%)` }}>{l}</div></div>;
      })}
    </div>
  );
}

// ---------- cenas ----------
function S1(P) { // carro -> perfume
  const { f, fps } = P;
  const pf = cue(P, 'perfume', 0, 2.4);
  const isP = f >= pf - 3;
  return (
    <AbsoluteFill>
      {!isP ? <Title f={f} fps={fps} lines={['nunca andou', 'nessa estrada']} color={ORG} /> : <Title f={f - (pf - 3)} fps={fps} lines={['nunca caiu', 'nessa água']} color={VIO} />}
      {!isP ? <Shot f={f} src="st/car.jpg" border={ORG} ox={0.4} oy={0.6} /> : <Shot f={f - pf} src="st/perfume.jpg" border={VIO} />}
    </AbsoluteFill>
  );
}
function Strike({ f, at, fps, t, y }) {
  const a = sp(f, Math.max(0, at - 14), fps, { damping: 15 });
  const s = lin(f, at, at + 8);
  return (
    <div style={{ position: 'absolute', left: 90, top: y, opacity: a, transform: `translateX(${(1 - a) * -80}px)` }}>
      {(t.length > 10 ? [t.slice(0, t.lastIndexOf(' ', 11)), t.slice(t.lastIndexOf(' ', 11) + 1)] : [t]).map((ln, k) => (
        <div key={k}><span style={{ position: 'relative', whiteSpace: 'nowrap', ...cond(110, s > 0.5 ? MUT : INK) }}>
          {ln}
          <span style={{ position: 'absolute', left: -10, right: -10, top: '46%', height: 12, background: ORG, transform: `scaleX(${lin(f, at + k * 4, at + 8 + k * 4)})`, transformOrigin: 'left', boxShadow: glow(ORG, 10) }} />
        </span></div>
      ))}
    </div>
  );
}
function S2(P) { // estudos da Insert, sem set...
  const { f, fps } = P;
  const ia = sp(f, cue(P, 'estudos', 0, 0.6) - 3, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 200, display: 'flex', justifyContent: 'center', gap: 24, opacity: ia }}>
        {['st/car.jpg', 'st/perfume.jpg'].map((s, i) => <Img key={s} src={staticFile(s)} style={{ width: 440, height: 300, objectFit: 'cover', borderRadius: 14, border: `4px solid ${i ? VIO : ORG}`, transform: `rotate(${i ? 2.5 : -2.5}deg) translateY(${(1 - ia) * 80 + Math.sin(f / 30 + i) * 6}px)`, boxShadow: `0 24px 50px #000, ${glow(i ? VIO : ORG, 12)}` }} />)}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 545, textAlign: 'center', ...monoS(30, VIO, 6), opacity: ia }}>estudos Insert · feitos com IA</div>
      <Strike f={f} fps={fps} at={cue(P, 'set', 0, 3)} t="set" y={670} />
      <Strike f={f} fps={fps} at={cue(P, 'fechada', 0, 4)} t="estrada fechada" y={810} />
      <Strike f={f} fps={fps} at={cue(P, 'perfeito', 0, 5.5)} t="pôr do sol perfeito" y={1060} />
    </AbsoluteFill>
  );
}
function S3(P) { // a conta muda: cenário caro entra no projeto
  const { f, fps } = P;
  const car = cue(P, 'caro', 0, 2.8), ent = cue(P, 'entrar', 0, 5);
  const m = interpolate(f, [car - 4, car + 8, ent - 6, ent + 14], [1.25, 1.05, 1.05, 0.62], { ...cl, easing: ease });
  const inside = m < 0.8;
  const a = sp(f, 0, fps);
  return (
    <AbsoluteFill>
      <Title f={f} fps={fps} lines={['muda', 'a conta']} color={ORG} />
      <div style={{ position: 'absolute', left: 90, right: 90, top: 900, opacity: a }}>
        <div style={{ position: 'relative', height: 60, borderRadius: 30, background: '#ffffff14' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '80%', borderRadius: 30, background: `linear-gradient(90deg, ${VIO}55, ${VIO})`, boxShadow: glow(VIO, 14) }} />
          <div style={{ position: 'absolute', left: `${Math.min(m, 1.1) * 80}%`, top: -330, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <Img src={staticFile('st/arena.jpg')} style={{ width: 360, height: 240, objectFit: 'cover', borderRadius: 12, border: `4px solid ${inside ? VIO : ORG}`, boxShadow: glow(inside ? VIO : ORG, 14) }} />
            <div style={{ width: 6, height: 40, background: inside ? VIO : ORG }} />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}><span style={monoS(26)}>orçamento do projeto</span><span style={monoS(26, ORG)}>caro demais</span></div>
        <div style={{ ...cond(84, inside ? VIO : MUT), marginTop: 40, textAlign: 'center', opacity: lin(f, ent, ent + 10) }}>cabe no projeto</div>
      </div>
    </AbsoluteFill>
  );
}
function Step({ f, fps, n, t }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: 70, top: 230, display: 'flex', alignItems: 'flex-end', gap: 26, opacity: a }}>
      <div style={{ ...cond(260, ORG), textShadow: glow(ORG, 20), transform: `translateY(${(1 - a) * 60}px)` }}>{n}</div>
      <div style={{ paddingBottom: 20 }}><div style={monoS(26, MUT, 6)}>passo {n} de 3</div><div style={cond(90)}>{t}</div></div>
    </div>
  );
}
function S4(P) { // passo 1: produto de verdade, fotos e medidas
  const { f, fps } = P;
  const md = cue(P, 'medidas', 0, 5);
  const d = lin(f, md - 4, md + 20);
  const flash = cue(P, 'fotos', 0, 4.4);
  const L = 420;
  return (
    <AbsoluteFill>
      <Step f={f} fps={fps} n="1" t="o produto real" />
      <Shot f={f} src="st/perfume.jpg" top={620} kb={0.4}>
        <svg width="1000" height="665" style={{ position: 'absolute', inset: 0 }}>
          <g stroke="#fff" strokeWidth="4" fill="none" strokeDasharray={L} strokeDashoffset={L * (1 - d)}>
            <path d="M 300 60 L 300 470" /><path d="M 285 60 L 315 60" /><path d="M 285 470 L 315 470" />
            <path d="M 345 520 L 690 520" /><path d="M 345 505 L 345 535" /><path d="M 690 505 L 690 535" />
          </g>
          <text x="230" y="270" fill="#fff" fontFamily={MONO} fontSize="26" opacity={d} transform="rotate(-90 230 270)">ALTURA</text>
          <text x="470" y="575" fill="#fff" fontFamily={MONO} fontSize="26" opacity={d}>LARGURA</text>
        </svg>
        <AbsoluteFill style={{ background: '#fff', opacity: interpolate(f, [flash, flash + 2, flash + 8], [0, 0.7, 0], cl) }} />
      </Shot>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, textAlign: 'center', opacity: lin(f, cue(P, 'forma', 0, 7) - 4, cue(P, 'forma', 0, 7) + 6) }}>
        <span style={{ ...monoS(28, VIO, 6), border: `3px solid ${VIO}`, padding: '12px 22px', borderRadius: 12 }}>mesma forma do início ao fim</span>
      </div>
    </AbsoluteFill>
  );
}
function S5(P) { // passo 2: o lugar
  const { f, fps } = P;
  const ch = cue(P, 'chuva', 0, 3.8), pa = cue(P, 'palco', 0, 4.8), po = cue(P, 'porto', 0, 5.8);
  const k = f >= po - 3 ? 2 : f >= pa - 3 ? 1 : 0;
  const src = ['st/car.jpg', 'st/arena.jpg', 'st/harbor.jpg'][k];
  const at = [0, pa - 3, po - 3][k];
  const lab = ['estrada na chuva', 'palco gigante', 'porto antigo'][k];
  const wipe = lin(f, at, at + 8);
  return (
    <AbsoluteFill>
      <Step f={f} fps={fps} n="2" t="o lugar certo" />
      <Shot key={k} f={f - at} src={src} top={620} border={k === 1 ? VIO : ORG}>
        <AbsoluteFill style={{ background: BG, clipPath: `inset(0 0 0 ${wipe * 100}%)`, opacity: k ? 1 : 0 }} />
      </Shot>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, textAlign: 'center', opacity: f >= ch - 4 ? 1 : 0 }}>
        <span style={cond(96, k === 1 ? VIO : ORG)}>{lab}</span>
      </div>
    </AbsoluteFill>
  );
}
function S6(P) { // passo 3: luz e reflexo
  const { f, fps } = P;
  const ac = cue(P, 'acreditar', 0, 4);
  const isP = f >= ac - 8;
  const t0 = isP ? ac - 8 : 4;
  const sw = lin(f, t0, t0 + 30, Easing.bezier(0.4, 0, 0.2, 1));
  return (
    <AbsoluteFill>
      <Step f={f} fps={fps} n="3" t="luz e reflexo" />
      <Shot key={isP ? 'p' : 'c'} f={f - t0} src={isP ? 'st/perfume.jpg' : 'st/car.jpg'} top={620} border={isP ? VIO : ORG} ox={isP ? 0.5 : 0.4} oy={isP ? 0.45 : 0.6}>
        <AbsoluteFill style={{ background: `linear-gradient(105deg, #0000 ${sw * 140 - 30}%, #ffffff66 ${sw * 140 - 20}%, #0000 ${sw * 140 - 10}%)`, mixBlendMode: 'screen' }} />
      </Shot>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, textAlign: 'center', opacity: lin(f, ac - 6, ac + 6) }}>
        <span style={cond(96, VIO)}>o olho acredita</span>
      </div>
    </AbsoluteFill>
  );
}
function S7(P) { // mesma campanha, vários lugares
  const { f, fps } = P;
  const cards = [['st/car.jpg', 'estrada', -5], ['st/arena.jpg', 'palco', 2], ['st/harbor.jpg', 'porto', -2]];
  const sel = cue(P, 'sem', 0, 4);
  const st = sp(f, sel - 2, fps, { damping: 10, mass: 0.5, stiffness: 200 });
  return (
    <AbsoluteFill>
      <Title f={f} fps={fps} lines={['1 campanha', 'vários lugares']} color={ORG} />
      {cards.map(([s, t, r], i) => {
        const a = sp(f, 4 + i * 6, fps, { damping: 14 });
        return (
          <div key={s} style={{ position: 'absolute', left: 90 + (i % 2) * 260, top: 600 + i * 260, width: 640, transform: `translateX(${(1 - a) * (i % 2 ? 900 : -900)}px) rotate(${r + Math.sin(f / 30 + i) * 1.5}deg)` }}>
            <Img src={staticFile(s)} style={{ width: 640, height: 425, objectFit: 'cover', borderRadius: 12, boxShadow: '0 30px 60px #000', border: `3px solid ${i === 1 ? VIO : ORG}` }} />
            <div style={{ position: 'absolute', left: 18, top: 14, ...monoS(24, '#fff', 4), background: '#000a', padding: '6px 12px', borderRadius: 8 }}>cena {i + 1} · {t}</div>
          </div>
        );
      })}
      {f >= sel - 2 ? <div style={{ position: 'absolute', left: 520, top: 1330, transform: `scale(${2 - st}) rotate(-8deg)`, padding: '12px 28px', border: `8px solid ${VIO}`, borderRadius: 16, ...cond(70, VIO), background: '#0E0718dd', boxShadow: glow(VIO, 20) }}>sem produção nova</div> : null}
    </AbsoluteFill>
  );
}
function Typed({ text, f, at, cps = 20 }) {
  if (f < at) return null;
  const n = Math.min(text.length, Math.floor((f - at) * (cps / 30)) + 1);
  return <span>{text.slice(0, n)}<span style={{ color: ORG, opacity: Math.floor(f / 15) % 2 ? 0 : 1 }}>|</span></span>;
}
function S8(P) { // CTA + logo
  const { f, fps } = P;
  const end = Math.round((P.scene.end - P.t0) * fps);
  const out = lin(f, end, end + 10);
  const logo = sp(f, end + 4, fps, { damping: 18 });
  const card = sp(f, 2, fps);
  return (
    <AbsoluteFill>
      <div style={{ opacity: 1 - out }}><Title f={f} fps={fps} lines={['onde ele', 'ainda não foi?']} color={ORG} /></div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 760, opacity: card * (1 - out), transform: `translateY(${(1 - card) * 100 - out * 60}px)` }}>
        <div style={{ ...monoS(26, MUT, 6), marginBottom: 20 }}>comentários</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '30px 34px', background: '#1A1028', borderRadius: 40, border: `3px solid ${VIO}`, boxShadow: glow(VIO, 16) }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, flexShrink: 0, background: `linear-gradient(135deg, ${ORG}, ${VIO})` }} />
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 48, color: INK, minHeight: 116, display: 'flex', alignItems: 'center', flex: 1 }}><Typed text="Meu produto num…" f={f} at={cue(P, 'conta', 0, 2)} /></div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0004})`, filter: logo < 0.98 ? `blur(${(1 - logo) * 20}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 620, filter: `drop-shadow(0 0 18px ${VIO}88)` }} />
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 46, color: INK }}>Dê Play na sua imaginação.</div>
      </div>
    </AbsoluteFill>
  );
}
const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8];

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
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1580, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 22}px)`, filter: a < 0.98 ? `blur(${(1 - a) * 8}px)` : undefined }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '0 10px', fontFamily: FONT, fontWeight: 800, fontSize: 70, letterSpacing: -1, lineHeight: 1.12,
          color: now ? ORG : on ? INK : '#ffffff44', textShadow: now ? glow(ORG, 10) : '0 4px 18px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'cut', 'up', 'left', 'left', 'left', 'up', 'up'];
export const ProdutoCenario = ({ scenes, voice, music }) => {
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
  const flash = kind === 'cut' ? interpolate(local, [0, 4], [0.4, 0], cl) : 0;
  const capOff = idx === 7 && local > Math.round((scenes[7].end - starts[7]) * fps);
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 20% 10%, ${VIO}33 0%, #0000 45%), radial-gradient(ellipse at 90% 90%, ${ORG}26 0%, #0000 45%)` }} />
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${1 + local * 0.00015})`, filter: inK > 0.05 ? `blur(${inK * 12}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {capOff ? null : <Caption scene={scenes[idx]} t={t} />}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 58%, #000000b0 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: 'radial-gradient(#fff 0.8px, transparent 1.2px)', backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: '#fff', opacity: flash, pointerEvents: 'none' }} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name={ENTER[i] === 'cut' ? 'impact' : 'whoosh'} volume={0.38} /> : null))}
      {(() => { const out = []; const add = (si, w, name, vol = 0.45, d = 0) => { const s = scenes[si]; if (!s) return; const x = s.words.find((q) => norm(q.text).startsWith(w)); if (x) out.push(<Sfx key={`${si}${w}${d}`} at={Math.round(x.start * fps) + d} name={name} volume={vol} />); };
        add(0, 'perfume', 'impact', 0.5, -3); add(1, 'set', 'swipe', 0.45); add(1, 'fechada', 'swipe', 0.45); add(1, 'perfeito', 'swipe', 0.45);
        add(2, 'entrar', 'ding', 0.35); add(3, 'fotos', 'shutter', 0.5); add(3, 'medidas', 'tick', 0.4); add(4, 'palco', 'whoosh', 0.35, -3); add(4, 'porto', 'whoosh', 0.35, -3);
        add(5, 'acreditar', 'riser', 0.3, -12); add(6, 'sem', 'impact', 0.45, -2);
        return out; })()}
      {scenes[7] ? <Sfx at={Math.round((scenes[7].end + 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
