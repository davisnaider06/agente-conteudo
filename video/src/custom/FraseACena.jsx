// Motion 6 de dezembro para a INSERT: "De uma frase a uma cena".
// Formato: caderno de direção em verde-floresta + osso + lima. A frase do cliente aparece em serifa itálica,
// vira três perguntas e cada resposta vira uma CAMADA sobre um quadro real do showreel da Insert (homem na cova
// com leões): câmera (S3), luz (S4), ordem de leitura (S5). Em S6 o quadro é aprovado e ganha movimento (clipe real).
// Mapa de cenas = linhas do roteiro em video/custom/frase-a-cena/roteiro.txt.
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#08140F', BG2 = '#0F2219', BONE = '#EFE9DC', LIME = '#C8FF3D', MUT = '#7F8F86', COOL = '#9FC3FF';
const FONT = 'Archivo', MONO = 'IBM Plex Mono', SERIF = 'Instrument Serif';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 4) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const big = (size, color = BONE) => ({ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 0.98, letterSpacing: -2, color, textTransform: 'uppercase' });
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};

// quadro 16:9 (1280x720 na origem) mostrado com 1000 px de largura
const FX = 40, FY = 300, FW = 1000, FH = 562.5, K = FW / 1280;
const PT = { win: [450, 45], face: [700, 215], hands: [730, 610], lionL: [510, 470], lionR: [945, 565] };
const px = (p) => [p[0] * K, p[1] * K];

const PHRASE = ['um', 'homem', 'sentado', 'no', 'chão', 'de', 'uma', 'cova,', 'com', 'leões', 'deitados', 'ao', 'redor', 'dele.'];
const KEY = new Set(['homem', 'cova,', 'leões']);
/** tempo (frame local) em que cada palavra da frase é falada, andando em ordem pelas palavras da cena */
function phraseCues(P) {
  const out = []; let j = 0; const ws = P.scene.words;
  PHRASE.forEach((w, i) => {
    let k = j; while (k < ws.length && norm(ws[k].text) !== norm(w)) k++;
    if (k < ws.length) { out.push(Math.round((ws[k].start - P.t0) * P.fps)); j = k + 1; } else out.push((out[i - 1] ?? 20) + 6);
  });
  return out;
}
function Phrase({ f, cues, size = 96, lineW = 940, hl = 1 }) {
  return (
    <div style={{ width: lineW, fontFamily: SERIF, fontStyle: 'italic', fontSize: size, lineHeight: 1.08, color: BONE }}>
      {PHRASE.map((w, i) => {
        const a = lin(f, cues[i] - 2, cues[i] + 5);
        const key = KEY.has(w);
        return (
          <span key={i} style={{ position: 'relative', display: 'inline-block', marginRight: size * 0.22, opacity: a, transform: `translateY(${(1 - a) * 18}px)`, filter: a < 1 ? `blur(${(1 - a) * 8}px)` : undefined }}>
            {w}
            {key ? <span style={{ position: 'absolute', left: 0, right: 0, bottom: size * 0.08, height: size * 0.09, background: LIME, transform: `scaleX(${lin(f, cues[i] + 3, cues[i] + 12) * hl})`, transformOrigin: 'left', boxShadow: `0 0 18px ${LIME}88` }} /> : null}
          </span>
        );
      })}
    </div>
  );
}

function S1(P) { // a frase
  const { f, fps } = P;
  const cues = phraseCues(P);
  const ce = cue(P, 'cena', 0, 4.5);
  const tag = sp(f, ce - 2, fps);
  const blink = Math.floor(f / 15) % 2 ? 1 : 0;
  const last = cues[cues.length - 1];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 440, ...monoS(28, LIME, 6), opacity: lin(f, 0, 10) }}>frase do cliente_</div>
      <div style={{ position: 'absolute', left: 70, top: 520 }}>
        <Phrase f={f} cues={cues} size={112} lineW={950} />
        <span style={{ display: 'inline-block', width: 8, height: 100, background: LIME, opacity: f < last + 20 ? blink : 0, verticalAlign: 'middle' }} />
      </div>
      <div style={{ position: 'absolute', left: 70, top: 1330, display: 'flex', alignItems: 'center', gap: 22, opacity: tag, transform: `translateX(${(1 - tag) * -60}px)` }}>
        <div style={{ width: 120, height: 8, background: LIME, boxShadow: `0 0 16px ${LIME}` }} />
        <span style={big(84, LIME)}>1 cena inteira</span>
      </div>
    </AbsoluteFill>
  );
}

const QQ = [['01', 'Onde fica', 'a câmera?', 'camera'], ['02', 'De onde', 'vem a luz?', 'luz'], ['03', 'Quem a gente', 'vê primeiro?', 'primeiro']];
function S2(P) { // o que a frase não diz
  const { f, fps } = P;
  const cues = PHRASE.map(() => -100);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, top: 300, opacity: 0.5 }}><Phrase f={f} cues={cues} size={52} lineW={940} /></div>
      <div style={{ position: 'absolute', left: 70, top: 470, ...monoS(28, MUT, 6) }}>o que a frase não diz:</div>
      {QQ.map(([n, a, b, w], i) => {
        const at = cue(P, w, 0, 2 + i * 1.5);
        const s = sp(f, at - 3, fps, { damping: 13, mass: 0.8 });
        return (
          <div key={n} style={{ position: 'absolute', left: 70, right: 70, top: 560 + i * 300, height: 260, borderRadius: 24, background: BG2, border: `3px solid ${s > 0.5 ? LIME : '#ffffff22'}`,
            display: 'flex', alignItems: 'center', gap: 34, padding: '0 40px', opacity: s, transform: `translateY(${(1 - s) * 120}px) rotate(${(1 - s) * (i % 2 ? 4 : -4)}deg)` }}>
            <span style={{ ...monoS(44, LIME, 2) }}>{n}</span>
            <div><div style={big(80)}>{a}</div><div style={big(80, LIME)}>{b}</div></div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** Camadas sobre o quadro real: step 0 câmera, 1 luz, 2 ordem */
function Build(P, step) {
  const { f, fps } = P;
  const gl = P.gf - P.buildFrom; // frame contínuo desde S3 (o quadro não "pisca" entre cenas)
  const zoom = 1 + gl * 0.00012;
  const [wx, wy] = px(PT.win), [fx, fy] = px(PT.face), [hx, hy] = px(PT.hands), [lx, ly] = px(PT.lionL), [rx, ry] = px(PT.lionR);
  // passo 0: câmera desce até perto do chão
  const ch = step === 0 ? lin(f, cue(P, 'chao', 0, 1.5) - 6, cue(P, 'chao', 0, 1.5) + 14) : 1;
  const camY = interpolate(ch, [0, 1], [70, 470]);
  const camX = 110;
  // passo 1: luz
  const lu = step === 1 ? lin(f, cue(P, 'janela', 0, 1) - 4, cue(P, 'rosto', 0, 3) + 6, Easing.inOut(Easing.quad)) : step > 1 ? 1 : 0;
  const coolA = step === 1 ? lin(f, cue(P, 'fria', 0, 2.2) - 2, cue(P, 'fria', 0, 2.2) + 10) : step > 1 ? 1 : 0;
  // passo 2: ordem de leitura
  const o1 = step === 2 ? sp(f, cue(P, 'homem', 0, 1.2) - 3, fps) : 0;
  const o2 = step === 2 ? sp(f, cue(P, 'leoes', 0, 3) - 3, fps) : 0;
  const base = step === 0 ? 'grayscale(1) brightness(0.32) contrast(1.2)' : step === 1 ? 'grayscale(0.85) brightness(0.3)' : `brightness(${0.55 + o2 * 0.4})`;
  const mask = `radial-gradient(ellipse ${180 + lu * 260}px ${220 + lu * 330}px at ${(wx + fx) / 2}px ${(wy + fy) / 2 + 40}px, #000 30%, transparent 75%)`;
  const rows = [['câmera', 'perto do chão'], ['luz', 'janela alta, fria'], ['ordem', '1 homem · 2 leões']];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: FX, top: FY, width: FW, height: FH, borderRadius: 18, overflow: 'hidden', border: `3px solid #ffffff22`, boxShadow: '0 40px 80px #000' }}>
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})` }}>
          <Img src={staticFile('st/leoes_w.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: base }} />
          {step >= 1 ? <Img src={staticFile('st/leoes_w.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', WebkitMaskImage: step === 2 ? undefined : mask, maskImage: step === 2 ? undefined : mask, opacity: step === 2 ? 1 - o2 * 0.0 : lu, filter: step === 2 ? `brightness(${0.75 + o2 * 0.25})` : 'brightness(1.05)' }} /> : null}
          {step >= 1 ? <AbsoluteFill style={{ background: COOL, mixBlendMode: 'soft-light', opacity: coolA * 0.45 }} /> : null}
          {step === 2 ? <AbsoluteFill style={{ background: `radial-gradient(ellipse 300px 380px at ${fx}px ${fy + 120}px, transparent 40%, #000c 100%)`, opacity: o1 * (1 - o2 * 0.75) }} /> : null}
        </div>
        {/* grade de perspectiva (câmera) */}
        {step === 0 ? (
          <svg width={FW} height={FH} style={{ position: 'absolute', inset: 0 }}>
            {[...Array(9)].map((_, i) => <line key={i} x1={FW / 2} y1={FH * 0.42} x2={-400 + i * 225} y2={FH} stroke={LIME} strokeOpacity={0.25} strokeWidth={2} />)}
            {[0.55, 0.68, 0.84].map((y, i) => <line key={`h${i}`} x1={0} x2={FW} y1={FH * y} y2={FH * y} stroke={LIME} strokeOpacity={0.18} strokeWidth={2} />)}
            <line x1={0} x2={FW} y1={camY - 10} y2={camY - 10} stroke={LIME} strokeDasharray="10 10" strokeWidth={2} strokeOpacity={0.7} />
            <polygon points={`${camX + 60},${camY - 10} ${fx},${fy - 60} ${hx},${hy + 30}`} fill={LIME} fillOpacity={0.08} stroke={LIME} strokeOpacity={0.5} strokeWidth={2} />
          </svg>
        ) : null}
        {step === 0 ? (
          <div style={{ position: 'absolute', left: camX - 50, top: camY - 50, width: 110, height: 80, borderRadius: 12, background: LIME, boxShadow: `0 0 30px ${LIME}` }}>
            <div style={{ position: 'absolute', right: -34, top: 18, width: 0, height: 0, borderTop: '22px solid transparent', borderBottom: '22px solid transparent', borderLeft: `34px solid ${LIME}` }} />
            <div style={{ position: 'absolute', left: 30, top: 18, width: 44, height: 44, borderRadius: 22, border: `6px solid ${BG}` }} />
          </div>
        ) : null}
        {/* raios de luz */}
        {step === 1 ? (
          <svg width={FW} height={FH} style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}>
            {[-70, -20, 30, 80].map((d, i) => <polygon key={i} points={`${wx - 60 + i * 30},${wy + 30} ${wx + i * 30},${wy + 30} ${fx + d + 60},${FH} ${fx + d - 40},${FH}`} fill="#fff" fillOpacity={0.05 * lu} />)}
            <rect x={wx - 80} y={wy - 40} width={160} height={90} fill="none" stroke={LIME} strokeWidth={3} strokeOpacity={lu} rx={6} />
            <circle cx={fx} cy={fy} r={70} fill="none" stroke={LIME} strokeWidth={3} strokeOpacity={coolA} strokeDasharray="8 8" />
          </svg>
        ) : null}
        {/* ordem de leitura */}
        {step === 2 ? (
          <>
            <Pin x={fx} y={fy - 40} n="1" a={o1} />
            <Bracket x={lx - 120} y={ly - 110} w={230} h={200} a={o2} />
            <Bracket x={rx - 150} y={ry - 150} w={290} h={250} a={o2} />
            <Pin x={lx - 120} y={ly - 110} n="2" a={o2} />
            <Pin x={rx + 140} y={ry - 150} n="2" a={o2} />
          </>
        ) : null}
      </div>
      <div style={{ position: 'absolute', left: FX, top: FY - 56, ...monoS(26, MUT, 6) }}>quadro 01 · cova dos leões</div>
      {/* painel de camadas */}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 930 }}>
        <div style={{ ...monoS(26, MUT, 6), marginBottom: 20 }}>camadas</div>
        {rows.map(([k, v], i) => {
          const shown = i < step || (i === step && f > 6);
          const a = i < step ? 1 : i === step ? sp(f, 4, fps) : 0;
          const on = i === step;
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 26, height: 150, marginBottom: 18, padding: '0 34px', borderRadius: 20, background: on ? `${LIME}18` : BG2, border: `3px solid ${on ? LIME : '#ffffff18'}`,
              opacity: shown ? a : 0.25, transform: `translateX(${(1 - a) * 80}px)` }}>
              <span style={monoS(34, on ? LIME : MUT, 2)}>{`0${i + 1}`}</span>
              <span style={big(64, on ? LIME : BONE)}>{k}</span>
              <span style={{ marginLeft: 'auto', fontFamily: SERIF, fontStyle: 'italic', fontSize: 52, color: BONE, opacity: shown ? 1 : 0 }}>{v}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
function Pin({ x, y, n, a }) {
  return <div style={{ position: 'absolute', left: x - 34, top: y - 34, width: 68, height: 68, borderRadius: 34, background: LIME, color: BG, display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 44, transform: `scale(${a})`, boxShadow: `0 0 24px ${LIME}` }}>{n}</div>;
}
function Bracket({ x, y, w, h, a }) {
  const c = { position: 'absolute', width: 40, height: 40, borderColor: LIME, borderStyle: 'solid', borderWidth: 0 };
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, opacity: a, transform: `scale(${1.2 - a * 0.2})` }}>
      <div style={{ ...c, left: 0, top: 0, borderLeftWidth: 5, borderTopWidth: 5 }} />
      <div style={{ ...c, right: 0, top: 0, borderRightWidth: 5, borderTopWidth: 5 }} />
      <div style={{ ...c, left: 0, bottom: 0, borderLeftWidth: 5, borderBottomWidth: 5 }} />
      <div style={{ ...c, right: 0, bottom: 0, borderRightWidth: 5, borderBottomWidth: 5 }} />
    </div>
  );
}
const S3 = (P) => Build(P, 0);
const S4 = (P) => Build(P, 1);
const S5 = (P) => Build(P, 2);

function S6(P) { // aprovado -> movimento, som e respiração
  const { f, fps } = P;
  const ap = cue(P, 'aprova', 0, 2.5), mv = cue(P, 'movimento', 0, 3.4), so = cue(P, 'som', 0, 3.9), re = cue(P, 'respiracao', 0, 4.4), vi = cue(P, 'virou', 0, 6);
  const st = sp(f, ap - 2, fps, { damping: 10, mass: 0.6 });
  const g = lin(f, mv - 4, mv + 16);
  const w = interpolate(g, [0, 1], [FW, 1080 * 1.6]);
  const h = w * 9 / 16;
  const top = interpolate(g, [0, 1], [FY, 330]);
  const left = (1080 - w) / 2;
  const phr = sp(f, vi - 3, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left, top, width: w, height: h, borderRadius: 18 * (1 - g), overflow: 'hidden', boxShadow: '0 40px 80px #000' }}>
        <Img src={staticFile('st/leoes_end.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        {f < mv - 2 ? <Img src={staticFile('st/leoes_w.jpg')} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        <Sequence from={mv - 2} durationInFrames={Math.round(2.75 / 0.7 * fps)} layout="none">
          <OffthreadVideo src={staticFile('clips/leoes.mp4')} muted playbackRate={0.7} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        </Sequence>
        <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 60%, #08140Fcc)' }} />
      </div>
      {f > ap - 3 && f < mv + 10 ? (
        <div style={{ position: 'absolute', left: 330, top: 700, transform: `scale(${2.2 - st * 1.2}) rotate(-8deg)`, opacity: Math.min(st, 1 - lin(f, mv, mv + 10)), border: `8px solid ${LIME}`, borderRadius: 14, padding: '6px 26px', ...big(80, LIME), background: '#08140Fcc' }}>aprovado</div>
      ) : null}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 1000, display: 'flex', gap: 20, flexWrap: 'wrap' }}>
        {[['movimento', mv], ['som', so], ['respiração', re]].map(([t, at]) => {
          const a = sp(f, at - 2, fps);
          return <span key={t} style={{ ...big(64, BG), background: LIME, padding: '14px 28px', borderRadius: 16, opacity: a, transform: `translateY(${(1 - a) * 50}px) scale(${0.8 + a * 0.2})` }}>+ {t}</span>;
        })}
      </div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 1340, opacity: phr, transform: `translateY(${(1 - phr) * 40}px)` }}>
        <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 100, color: BONE }}>a frase virou </span>
        <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 100, color: LIME }}>cena.</span>
      </div>
    </AbsoluteFill>
  );
}

function S7(P) { // isso é direção
  const { f, fps } = P;
  const d = sp(f, 2, fps, { damping: 12 });
  const fe = cue(P, 'ferramenta', 0, 1.2), ge = cue(P, 'gente', 0, 3.2), qd = cue(P, 'quadro', 0, 4.2);
  const r1 = sp(f, fe - 3, fps), r2 = sp(f, ge - 3, fps), qs = lin(f, qd - 6, qd + 8);
  return (
    <AbsoluteFill>
      <Img src={staticFile('st/leoes_end.jpg')} style={{ position: 'absolute', left: -400, top: 0, height: 1920, width: 1920 * 16 / 9 * 0.56, objectFit: 'cover', filter: 'brightness(0.22) blur(6px)', transform: `scale(${1.05 + f * 0.0005})` }} />
      <div style={{ position: 'absolute', left: 70, top: 330, ...monoS(30, MUT, 6), opacity: d }}>isso é</div>
      <div style={{ position: 'absolute', left: 60, top: 380, ...big(190, LIME), letterSpacing: -6, transform: `scale(${0.9 + d * 0.1})`, transformOrigin: 'left top', opacity: d, textShadow: `0 0 40px ${LIME}55` }}>direção</div>
      {[['ferramenta', 'pode ser IA', r1, MUT], ['quem escolhe', 'ainda é gente', r2, LIME]].map(([k, v, a, c], i) => (
        <div key={k} style={{ position: 'absolute', left: 70, right: 70, top: 690 + i * 170, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: `3px solid #ffffff22`, paddingTop: 28, opacity: a, transform: `translateX(${(1 - a) * 80}px)` }}>
          <span style={monoS(32, MUT, 4)}>{k}</span>
          <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 88, color: i ? LIME : BONE }}>{v}</span>
        </div>
      ))}
      {/* quadro por quadro: tira de filme */}
      <div style={{ position: 'absolute', left: 0, top: 1100, height: 300, width: 6 * 360, display: 'flex', gap: 16, opacity: qs, transform: `translateX(${-120 - f * 2.2}px)` }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} style={{ position: 'relative', width: 340, height: 220, marginTop: 40, borderRadius: 8, overflow: 'hidden', border: `4px solid ${i === 3 ? LIME : '#ffffff33'}` }}>
            <Img src={staticFile(`st/q${i}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <span style={{ position: 'absolute', left: 10, top: 8, ...monoS(20, i === 3 ? LIME : BONE, 2) }}>{`f${String(i * 4 + 1).padStart(2, '0')}`}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function S8(P) { // comentários + logo
  const { f, fps } = P;
  const sc = cue(P, 'comentarios', 0, 2.3);
  const box = sp(f, 4, fps);
  const typed = 'um farol aceso no meio da tempestade';
  const n = Math.floor(interpolate(f, [sc, sc + 40], [0, typed.length], cl));
  const endF = Math.round((P.scene.end - P.t0) * fps);
  const logo = lin(f, endF - 4, endF + 12);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 380, opacity: box * (1 - logo), transform: `translateY(${(1 - box) * 60}px)` }}>
        <div style={big(110)}>que frase</div>
        <div style={big(110, LIME)}>vira cena?</div>
        <div style={{ ...monoS(26, MUT, 6), marginTop: 70, marginBottom: 18 }}>comentários</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, minHeight: 130, padding: '20px 34px', borderRadius: 26, background: BG2, border: `3px solid ${LIME}` }}>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: `linear-gradient(135deg, ${LIME}, #3DDC97)`, flexShrink: 0 }} />
          <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 58, color: BONE }}>{typed.slice(0, n)}<span style={{ opacity: Math.floor(f / 12) % 2, color: LIME }}>|</span></span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1})` }}>
        <Img src={staticFile('logo.png')} style={{ width: 620 }} />
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 64, color: BONE }}>Dê Play na sua <span style={{ color: LIME }}>imaginação.</span></div>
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
    <div style={{ position: 'absolute', left: 50, right: 50, top: 1610, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '4px 7px', fontFamily: FONT, fontWeight: 800, fontSize: 62, letterSpacing: -1, lineHeight: 1.12,
          color: now ? LIME : on ? BONE : `${BONE}55`, textShadow: '0 4px 20px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

const gcue = (scene, w) => { const x = scene.words.find((y) => norm(y.text).startsWith(norm(w))); return Math.round((x ? x.start : scene.start) * 30); };
// tipo de entrada por cena: S3->S4->S5 continuam no mesmo quadro (sem whip)
const ENTER = [null, 'up', 'left', null, null, 'fade', 'up', 'up'];
export const FraseACena = ({ scenes, voice, music }) => {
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
  const P = { f: local, gf: frame, fps, scene: scenes[idx], t0: starts[idx], buildFrom: Math.round((starts[2] || 0) * fps) };
  const kind = ENTER[idx];
  const inK = kind === 'up' || kind === 'left' ? interpolate(local, [0, 8], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }) : 0;
  const fadeIn = kind === 'fade' ? lin(local, 0, 8) : 1;
  const dx = kind === 'left' ? inK * 900 : 0, dy = kind === 'up' ? inK * 1000 : 0;
  const zoom = idx >= 2 && idx <= 4 ? 1 : 1 + local * 0.00012;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  const endLogo = scenes[7] ? Math.round(scenes[7].end * fps) - 6 : 1e9;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 120% 80% at 30% 20%, ${BG2}, ${BG} 70%)` }}>
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: `linear-gradient(${BONE} 1px, transparent 1px), linear-gradient(90deg, ${BONE} 1px, transparent 1px)`, backgroundSize: '90px 90px', backgroundPosition: `0 ${frame * 0.4}px` }} />
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${zoom})`, opacity: fadeIn, filter: inK > 0.05 ? `blur(${inK * 12}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 170, display: 'flex', justifyContent: 'space-between', ...monoS(24, MUT, 5) }}>
        <span>caderno de direção</span><span style={{ color: LIME }}>{`cena ${String(Math.min(idx + 1, 8)).padStart(2, '0')}/08`}</span>
      </div>
      {frame > endLogo ? null : <Caption scene={scenes[idx]} t={t} />}
      <AbsoluteFill style={{ pointerEvents: 'none', background: 'radial-gradient(ellipse at center, transparent 55%, #000a 100%)' }} />
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.07, backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' seed='${frame % 7}'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>")` }} />
      {scenes.map((s, i) => (i > 0 && ENTER[i] ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name="whoosh" volume={0.34} /> : null))}
      {scenes[0] ? scenes[0].words.slice(2, 16).map((w, i) => <Sfx key={`t${i}`} at={Math.round(w.start * fps)} name="type" volume={0.22} />) : null}
      {scenes[1] ? ['camera', 'luz', 'primeiro'].map((w) => <Sfx key={w} at={gcue(scenes[1], w) - 3} name="pop" volume={0.32} />) : null}
      {scenes[2] ? <Sfx at={gcue(scenes[2], 'chao') - 6} name="swipe" volume={0.3} /> : null}
      {scenes[3] ? <Sfx at={gcue(scenes[3], 'janela') - 4} name="riser" volume={0.22} /> : null}
      {scenes[4] ? ['homem', 'leoes'].map((w) => <Sfx key={w} at={gcue(scenes[4], w) - 3} name="tick" volume={0.4} />) : null}
      {scenes[5] ? <Sfx at={gcue(scenes[5], 'aprova') - 2} name="impact" volume={0.4} /> : null}
      {scenes[5] ? <Sfx at={gcue(scenes[5], 'movimento') - 4} name="whoosh" volume={0.34} /> : null}
      {scenes[6] ? <Sfx at={gcue(scenes[6], 'quadro') - 4} name="shutter" volume={0.35} /> : null}
      {scenes[7] ? <Sfx at={Math.round((scenes[7].end - 0.2) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: BG, opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
