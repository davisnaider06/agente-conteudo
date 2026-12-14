// Motion 2 de dezembro para a INSERT: "Uma cena, três linguagens" (hiper-realismo, 2D e 3D da mesma menina).
// Imagens REAIS: estudos autorais da Insert (site-filmmaker/public/media/studies/girl-*.webp), que são alinhados quadro a
// quadro, então dá para cortar a tela em faixas e trocar de estilo com wipe sem a menina "pular".
// Paleta clara (papel creme + céu + vermelho do avião), diferente do motion 1 (preto + âmbar).
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const PAPER = '#F6F1E7', NAVY = '#14213D', RED = '#E8352B', SKY = '#5DB4F0', YEL = '#FFC93C', MUT = '#7A7366';
const FONT = 'Archivo', MONO = 'IBM Plex Mono', SERIF = 'Instrument Serif';
const W = 1080, H = 1920;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 6) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};
const IMG = { real: 'st/girl-real.jpg', d2: 'st/girl-2d.jpg', d3: 'st/girl-3d.jpg' };
const LABEL = { real: 'Hiper-realismo', d2: 'Ilustração 2D', d3: 'Animação 3D' };

// Cartão principal: 900x1240, imagem 1016x2040 posicionada igual em todos os estilos (para os wipes casarem).
const CW = 900, CH = 1240, CX = (W - CW) / 2, CY = 190;
function Art({ k, zoom = 1, fx = 0.5, fy = 0.38, style }) {
  // zoom em torno do ponto (fx, fy) da imagem
  const iw = 1016 * zoom * 0.95, ih = 2040 * zoom * 0.95;
  const left = CW / 2 - fx * iw, top = CH * 0.42 - fy * ih;
  return <Img src={staticFile(IMG[k])} style={{ position: 'absolute', left, top, width: iw, height: ih, ...style }} />;
}
function Card({ f, children, lift = 0 }) {
  const ry = Math.sin(f / 55) * 3, rx = 2 + Math.cos(f / 70) * 1.5;
  return (
    <div style={{ position: 'absolute', left: CX, top: CY - lift, width: CW, height: CH, perspective: 1800 }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 34, overflow: 'hidden', transform: `rotateX(${rx}deg) rotateY(${ry}deg)`, boxShadow: `0 40px 80px ${NAVY}40, 0 0 0 6px #fff` }}>
        {children}
      </div>
    </div>
  );
}
function Pill({ f, at, fps, text, x, y, color = NAVY, bg = '#fff', rot = -3 }) {
  if (f < at) return null;
  const a = sp(f, at, fps, { damping: 11, mass: 0.6 });
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${0.5 + a * 0.5}) rotate(${rot}deg)`, opacity: Math.min(1, a * 1.5), padding: '16px 30px', borderRadius: 50, background: bg, color,
      border: `4px solid ${NAVY}`, boxShadow: `8px 8px 0 ${NAVY}`, fontFamily: FONT, fontWeight: 800, fontSize: 44, whiteSpace: 'nowrap' }}>{text}</div>
  );
}
/** Avião de papel vermelho (SVG) */
const Plane = ({ s = 120, rot = 0 }) => (
  <svg width={s} height={s} viewBox="0 0 64 64" style={{ transform: `rotate(${rot}deg)`, filter: 'drop-shadow(0 8px 10px #0004)' }}>
    <path d="M2 30 L62 6 L40 58 L30 36 Z" fill={RED} /><path d="M30 36 L62 6 L22 40 Z" fill="#B01E16" /><path d="M30 36 L22 40 L24 52 Z" fill="#8E140E" />
  </svg>
);

// ---------- cenas ----------
function S1(P) { // mesma menina, 3 faixas
  const { f, fps } = P;
  const keys = ['real', 'd2', 'd3'];
  return (
    <AbsoluteFill>
      <Card f={P.gf}>
        {keys.map((k, i) => {
          const a = sp(f, 4 + i * 5, fps, { damping: 15, mass: 0.8 });
          const dir = i % 2 ? -1 : 1;
          return (
            <div key={k} style={{ position: 'absolute', left: (CW / 3) * i, top: 0, width: CW / 3 + 1, height: CH, overflow: 'hidden', transform: `translateY(${(1 - a) * dir * CH}px)` }}>
              <div style={{ position: 'absolute', left: -(CW / 3) * i, top: 0, width: CW, height: CH }}><Art k={k} zoom={1 + f * 0.0004} /></div>
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 30, textAlign: 'center' }}>
                <span style={{ ...monoS(24, '#fff', 4), background: NAVY, padding: '8px 14px', borderRadius: 8 }}>{['real', '2D', '3D'][i]}</span>
              </div>
            </div>
          );
        })}
        {[1, 2].map((i) => <div key={i} style={{ position: 'absolute', left: (CW / 3) * i - 3, top: 0, width: 6, height: CH, background: '#fff' }} />)}
      </Card>
    </AbsoluteFill>
  );
}
function S2(P) { // as faixas se fecham numa só: "linguagem"
  const { f, fps } = P;
  const lg = cue(P, 'linguagem', 0, 2.5);
  const m = lin(f, lg - 6, lg + 14, Easing.bezier(0.65, 0, 0.2, 1));
  const d1 = interpolate(m, [0, 1], [CW / 3, CW]), d2 = interpolate(m, [0, 1], [(2 * CW) / 3, CW]);
  const sente = cue(P, 'sente', 0, 5);
  const heart = sp(f, sente - 3, fps);
  return (
    <AbsoluteFill>
      <Card f={P.gf}>
        <Art k="d3" zoom={1.0 + f * 0.0004} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: d2, height: CH, overflow: 'hidden' }}><Art k="d2" zoom={1.0 + f * 0.0004} /></div>
        <div style={{ position: 'absolute', left: 0, top: 0, width: d1, height: CH, overflow: 'hidden' }}><Art k="real" zoom={1.0 + f * 0.0004} /></div>
        {d1 < CW - 2 ? <div style={{ position: 'absolute', left: d1 - 3, top: 0, width: 6, height: CH, background: '#fff' }} /> : null}
        {d2 < CW - 2 ? <div style={{ position: 'absolute', left: d2 - 3, top: 0, width: 6, height: CH, background: '#fff' }} /> : null}
      </Card>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1445, textAlign: 'center', opacity: m, transform: `translateY(${(1 - m) * 30}px)` }}>
        <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 120, color: NAVY, lineHeight: 1 }}>linguagem</span>
      </div>
      {f >= sente - 3 ? <div style={{ position: 'absolute', left: 820, top: 1330, transform: `scale(${heart}) rotate(8deg)` }}>
        <svg width="140" height="140" viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill={RED} stroke={NAVY} strokeWidth="1.2" /></svg>
      </div> : null}
    </AbsoluteFill>
  );
}
function StyleHead({ f, fps, n, name }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: CX, top: 1470, display: 'flex', alignItems: 'baseline', gap: 20, opacity: a, transform: `translateX(${(1 - a) * -40}px)` }}>
      <span style={monoS(28, RED, 6)}>{n}</span>
      <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 92, color: NAVY, lineHeight: 1 }}>{name}</span>
    </div>
  );
}
/** wipe diagonal (pincel) de um estilo para outro, dentro do cartão */
function Wipe({ f, from, to, at = 0, dur = 16, zoom, fx, fy, children }) {
  const k = lin(f, at, at + dur, Easing.bezier(0.6, 0, 0.25, 1));
  const x = k * 1.4 * CW;
  return (
    <>
      <Art k={from} zoom={zoom} fx={fx} fy={fy} />
      <div style={{ position: 'absolute', inset: 0, clipPath: `polygon(0 0, ${x}px 0, ${x - 360}px ${CH}px, 0 ${CH}px)` }}><Art k={to} zoom={zoom} fx={fx} fy={fy} />{children}</div>
      {k > 0 && k < 1 ? <div style={{ position: 'absolute', left: x - 180 - 20, top: -100, width: 40, height: CH + 200, background: '#fff', transform: 'rotate(16deg)', boxShadow: `0 0 40px #fff` }} /> : null}
    </>
  );
}
function S3(P) { // hiper-realismo: zoom na asa, foco de lente
  const { f, fps } = P;
  const luz = cue(P, 'luz', 0, 1);
  const z = 1 + lin(f, luz - 4, luz + 70, Easing.bezier(0.3, 0, 0.2, 1)) * 1.5;
  const focus = interpolate(f, [0, 8, 18], [10, 4, 0], cl);
  const cred = cue(P, 'credibilidade', 0, 6);
  const ring = 1 - lin(f, 0, 20);
  return (
    <AbsoluteFill>
      <Card f={P.gf}>
        <div style={{ position: 'absolute', inset: 0, filter: focus > 0.3 ? `blur(${focus}px)` : undefined }}><Art k="real" zoom={z} fx={0.72} fy={0.36} /></div>
        {/* visor de câmera */}
        <div style={{ position: 'absolute', left: CW / 2 - 130, top: CH * 0.42 - 130, width: 260, height: 260, borderRadius: 130, border: '4px solid #ffffffcc', transform: `scale(${1 + ring * 0.5})`, opacity: 0.85 }} />
        <div style={{ position: 'absolute', left: 30, top: 30, ...monoS(24, '#fff', 3), textShadow: '0 2px 8px #000a' }}>● REC  50mm  f/1.4</div>
        <div style={{ position: 'absolute', right: 30, top: 30, ...monoS(24, '#fff', 3), textShadow: '0 2px 8px #000a' }}>4K</div>
      </Card>
      <StyleHead f={f} fps={fps} n="01" name="Hiper-realismo" />
      <Pill f={f} fps={fps} at={cred - 2} text="credibilidade" x={560} y={1090} bg={YEL} />
    </AbsoluteFill>
  );
}
function S4(P) { // 2D: wipe + traço desenhando o voo
  const { f, fps } = P;
  const tr = cue(P, 'traco', 0, 1.5);
  const draw = lin(f, tr, tr + 40, Easing.bezier(0.4, 0, 0.3, 1));
  const L = 1500;
  return (
    <AbsoluteFill>
      <Card f={P.gf}>
        <Wipe f={f} from="real" to="d2" at={0} dur={16} zoom={1.0} fx={0.5} fy={0.38}>
          <svg width={CW} height={CH} style={{ position: 'absolute', inset: 0 }}>
            <path d="M 700 470 C 820 380, 860 220, 700 160 S 380 120, 300 260 S 420 520, 620 380 S 860 60, 980 -40" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={`22 20`} strokeDashoffset={0} style={{ clipPath: `inset(0 0 0 0)` }} pathLength={L} opacity={draw > 0 ? 1 : 0}
              mask="url(#m2d)" />
            <defs><mask id="m2d"><path d="M 700 470 C 820 380, 860 220, 700 160 S 380 120, 300 260 S 420 520, 620 380 S 860 60, 980 -40" fill="none" stroke="#fff" strokeWidth="16" pathLength={L} strokeDasharray={L} strokeDashoffset={L * (1 - draw)} /></mask></defs>
          </svg>
        </Wipe>
      </Card>
      <StyleHead f={f} fps={fps} n="02" name="Ilustração 2D" />
      <Pill f={f} fps={fps} at={cue(P, 'autoral', 0, 4) - 2} text="autoral" x={90} y={1060} bg="#fff" rot={4} />
      <Pill f={f} fps={fps} at={cue(P, 'jovem', 0, 6) - 3} text="público jovem" x={520} y={1150} bg={YEL} />
    </AbsoluteFill>
  );
}
function S5(P) { // 3D: embarca no avião
  const { f, fps } = P;
  const em = cue(P, 'embarca', 0, 1.5);
  const z = 1 + lin(f, em - 4, em + 26, Easing.bezier(0.5, 0, 0.2, 1)) * 2.2;
  const fly = lin(f, em + 14, em + 60, Easing.bezier(0.3, 0, 0.3, 1));
  const px = interpolate(fly, [0, 0.5, 1], [700, 300, 1300]), py = interpolate(fly, [0, 0.5, 1], [700, 420, -200]);
  return (
    <AbsoluteFill>
      <Card f={P.gf}>
        <Wipe f={f} from="d2" to="d3" at={0} dur={16} zoom={z} fx={0.72} fy={0.36} />
        {/* céu passando: nuvens com rastro depois do embarque */}
        {fly > 0 ? Array.from({ length: 6 }, (_, k) => (
          <div key={k} style={{ position: 'absolute', left: ((k * 230 - f * 18) % 1300 + 1300) % 1300 - 200, top: 120 + k * 170, width: 260, height: 70, borderRadius: 40, background: '#ffffffaa', filter: 'blur(6px)', opacity: fly }} />
        )) : null}
      </Card>
      {fly > 0 && fly < 1 ? (
        <div style={{ position: 'absolute', left: px - 90, top: py - 90 }}>
          <svg width="900" height="300" style={{ position: 'absolute', left: -700, top: 40, opacity: 0.7 }}><path d={`M 790 50 Q 500 ${60 + fly * 40} 0 200`} stroke="#fff" strokeWidth="8" strokeDasharray="18 14" fill="none" /></svg>
          <Plane s={180} rot={-20 + fly * 30} />
        </div>
      ) : null}
      <StyleHead f={f} fps={fps} n="03" name="Animação 3D" />
      <Pill f={f} fps={fps} at={cue(P, 'crianca', 0, 6) - 2} text="criança e adulto" x={430} y={1150} bg={YEL} />
    </AbsoluteFill>
  );
}
function S6(P) { // o que você quer que sintam?
  const { f, fps } = P;
  const s = cue(P, 'sinta', 0, 3);
  const cards = [['real', 'confiança', -14, -1], ['d2', 'personalidade', 0, 0], ['d3', 'encanto', 14, 1]];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 180, textAlign: 'center', fontFamily: SERIF, fontStyle: 'italic', fontSize: 240, color: RED, lineHeight: 1, transform: `rotate(${Math.sin(f / 20) * 4}deg) scale(${sp(f, 0, fps)})` }}>?</div>
      {cards.map(([k, word, rot, side], i) => {
        const a = sp(f, 6 + i * 5, fps, { damping: 13 });
        const lab = sp(f, s - 2 + i * 6, fps);
        return (
          <div key={k} style={{ position: 'absolute', left: W / 2 - 155 + side * 330, top: 560 + (side ? 60 : 0), width: 310, height: 560, transform: `translateY(${(1 - a) * 900}px) rotate(${rot + Math.sin(f / 30 + i) * 2}deg)`,
            borderRadius: 26, overflow: 'hidden', border: '6px solid #fff', boxShadow: `10px 14px 0 ${NAVY}` }}>
            <Img src={staticFile(IMG[k])} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '55% 30%' }} />
            <div style={{ position: 'absolute', left: 14, right: 14, bottom: 18, textAlign: 'center', opacity: lab, transform: `translateY(${(1 - lab) * 30}px)`, background: NAVY, color: '#fff', borderRadius: 16, padding: '12px 0', fontFamily: FONT, fontWeight: 800, fontSize: 30 }}>{word}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}
function S7(P) { // aprova a imagem antes do movimento (frame master real -> filme real)
  const { f, fps } = P;
  const ap = cue(P, 'aprova', 0, 1.2);
  const mv = cue(P, 'movimento', 0, 3);
  const st = sp(f, ap, fps, { damping: 9, mass: 0.5, stiffness: 200 });
  const live = f >= mv;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 260, opacity: sp(f, 0, fps), display: 'flex', alignItems: 'center', gap: 22 }}>
        <Img src={staticFile('logo.png')} style={{ height: 58, filter: 'brightness(0)' }} />
        <span style={monoS(24, RED, 6)}>frame master</span>
      </div>
      <div style={{ position: 'absolute', left: 60, top: 420, width: 960, height: 540, borderRadius: 26, overflow: 'hidden', border: '6px solid #fff', boxShadow: `12px 14px 0 ${NAVY}`, transform: `rotate(${-1.5 + Math.sin(f / 40)}deg) scale(${1 + f * 0.0006})` }}>
        {live ? <OffthreadVideo src={staticFile('clips/trem.mp4')} muted startFrom={0} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Img src={staticFile('st/trem_w.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(0.85)' }} />}
        {!live ? <div style={{ position: 'absolute', left: 24, top: 20, ...monoS(22, '#fff', 3), textShadow: '0 2px 6px #000' }}>❚❚ imagem parada</div>
          : <div style={{ position: 'absolute', left: 24, top: 20, ...monoS(22, '#fff', 3), textShadow: '0 2px 6px #000' }}>▶ em movimento</div>}
      </div>
      {f >= ap ? (
        <div style={{ position: 'absolute', left: 560, top: 870, transform: `scale(${2 - st}) rotate(-10deg)`, opacity: Math.min(1, st * 2) * (live ? 1 - lin(f, mv, mv + 10) * 0.8 : 1),
          padding: '14px 34px', border: `8px solid ${RED}`, borderRadius: 18, color: RED, fontFamily: FONT, fontWeight: 900, fontSize: 84, letterSpacing: 2, background: '#ffffffd0' }}>APROVADO</div>
      ) : null}
    </AbsoluteFill>
  );
}
function S8(P) { // votação + logo
  const { f, fps } = P;
  const opts = [['Real', 'real'], ['2D', '2d'], ['3D', '3d']];
  const end = Math.round((P.scene.end - P.t0) * fps);
  const out = lin(f, end, end + 10);
  const logo = sp(f, end + 4, fps, { damping: 18 });
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 520, opacity: 1 - out, transform: `translateY(${-out * 60}px)` }}>
        {opts.map(([t, w], i) => {
          const at = cue(P, w, 0, 2 + i * 0.5) - 2;
          const a = sp(f, 3 + i * 5, fps, { damping: 14 });
          const pct = lin(f, at, at + 12); // destaca a opção quando é falada (sem números inventados)
          return (
            <div key={t} style={{ position: 'relative', height: 150, marginBottom: 36, borderRadius: 30, background: '#fff', border: `5px solid ${NAVY}`, boxShadow: `10px 10px 0 ${NAVY}`, overflow: 'hidden',
              transform: `translateX(${(1 - a) * (i % 2 ? 1 : -1) * 1100}px)` }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct * 100}%`, background: [SKY, YEL, RED][i], opacity: 0.85 }} />
              <div style={{ position: 'absolute', left: 40, top: 0, bottom: 0, display: 'flex', alignItems: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 70, color: NAVY }}>{t}</div>
            </div>
          );
        })}
        <div style={{ ...monoS(26, MUT, 6), textAlign: 'center', marginTop: 10 }}>comenta a sua</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 790, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0004})`, filter: logo < 0.98 ? `blur(${(1 - logo) * 20}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 620, filter: 'brightness(0) saturate(100%)' }} />
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 46, color: NAVY }}>Dê Play na sua imaginação.</div>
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
function Caption({ scene, t, top }) {
  const cs = chunks(scene.words);
  const c = cs.find((g, i) => t >= g[0].start - 0.08 && t < (cs[i + 1] ? cs[i + 1][0].start - 0.08 : g[g.length - 1].end + 0.35));
  if (!c) return null;
  const a = interpolate(t, [c[0].start - 0.08, c[0].start + 0.1], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '4px 6px', padding: '2px 14px', borderRadius: 14, fontFamily: FONT, fontWeight: 900, fontSize: 70, letterSpacing: -1.5, lineHeight: 1.15,
          color: now ? '#fff' : on ? NAVY : `${NAVY}55`, background: now ? RED : 'transparent' }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'none', 'none', 'none', 'none', 'up', 'left', 'up'];
export const TresLinguagens = ({ scenes, voice, music }) => {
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
  const capTop = idx === 5 ? 1300 : idx >= 6 ? 1560 : 1590;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 0%, ${SKY}55 0%, ${PAPER} 55%)` }} />
      {/* grade de papel milimetrado, andando devagar */}
      <AbsoluteFill style={{ opacity: 0.35, backgroundImage: `linear-gradient(${NAVY}14 2px, transparent 2px), linear-gradient(90deg, ${NAVY}14 2px, transparent 2px)`, backgroundSize: '90px 90px', backgroundPosition: `0 ${frame * 0.6}px` }} />
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${1 + local * 0.0004})`, filter: inK > 0.05 ? `blur(${inK * 10}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {idx === 7 && local > Math.round((scenes[7].end - starts[7]) * fps) ? null : <Caption scene={scenes[idx]} t={t} top={capTop} />}
      <AbsoluteFill style={{ opacity: 0.05, backgroundImage: `radial-gradient(${NAVY} 0.8px, transparent 1.2px)`, backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name={i >= 2 && i <= 4 ? 'whoosh' : 'swipe'} volume={0.4} /> : null))}
      {[0, 1, 2].map((i) => <Sfx key={`s1${i}`} at={4 + i * 5} name="pop" volume={0.35} />)}
      {scenes[6] ? (() => { const x = scenes[6].words.find((q) => norm(q.text).startsWith('aprova')); return x ? <Sfx at={Math.round(x.start * fps)} name="impact" volume={0.5} /> : null; })() : null}
      {scenes[6] ? (() => { const x = scenes[6].words.find((q) => norm(q.text).startsWith('movimento')); return x ? <Sfx at={Math.round(x.start * fps)} name="riser" volume={0.35} /> : null; })() : null}
      {scenes[2] ? <Sfx at={Math.round(starts[2] * fps) + 2} name="shutter" volume={0.5} /> : null}
      {scenes[7] ? <Sfx at={Math.round((scenes[7].end + 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: PAPER, opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
