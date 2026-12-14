// Motion 3 de dezembro para a INSERT: "Você aprova a imagem antes dela ganhar movimento" (o processo da Insert).
// Formato: interface de estúdio/edição (grafite + ciano da marca), linha do tempo com playhead, conversa de WhatsApp,
// moodboard com os estudos reais da Insert, storyboard (traço tirado das cenas reais), frame master anotado e a cena
// real ganhando vida. Fatos só do site da Insert (content/site.ts: "Você aprova a imagem antes dela ganhar movimento").
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#0B0E13', PANEL = '#151A22', LINE = '#26303D', CY = '#4FC8FF', INK = '#EAF2FA', MUT = '#7F8B99', OK = '#3DDC84', WA = '#005C4B', WARN = '#FFB547';
const FONT = 'Archivo', MONO = 'IBM Plex Mono';
const W = 1080, H = 1920;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 4) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const glow = (c = CY, r = 20) => `0 0 ${r}px ${c}66, 0 0 ${r * 2}px ${c}22`;
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};
const panel = { background: PANEL, border: `2px solid ${LINE}`, borderRadius: 26, boxShadow: '0 30px 70px #000a' };

function Tilt({ f, children, amt = 1 }) {
  return <div style={{ position: 'absolute', inset: 0, perspective: 1800 }}><div style={{ position: 'absolute', inset: 0, transform: `rotateX(${(3 + Math.cos(f / 60) * 1.5) * amt}deg) rotateY(${Math.sin(f / 50) * 3 * amt}deg)` }}>{children}</div></div>;
}
function Head({ f, fps, n, t }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: 70, top: 200, opacity: a, transform: `translateY(${(1 - a) * -30}px)`, display: 'flex', alignItems: 'center', gap: 18 }}>
      <span style={{ ...monoS(26, BG, 2), background: CY, padding: '6px 14px', borderRadius: 8 }}>{n}</span>
      <span style={monoS(28, INK, 6)}>{t}</span>
    </div>
  );
}

// ---------- cenas ----------
function S1(P) { // render 100% -> ?
  const { f, fps } = P;
  const ul = cue(P, 'ultimo', 0, 2.4);
  const p = lin(f, 4, ul + 6, Easing.bezier(0.3, 0, 0.6, 1));
  const q = cue(P, 'gostou', 0, 4);
  const qa = sp(f, q - 6, fps, { damping: 9, mass: 0.6 });
  return (
    <Tilt f={P.gf}>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 560, padding: 44, ...panel, opacity: 1 - qa * 0.6, transform: `scale(${1 - qa * 0.08})` }}>
        <div style={monoS(24, MUT)}>exportando</div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 50, color: INK, margin: '12px 0 30px' }}>filme_final_v1.mp4</div>
        <div style={{ height: 22, borderRadius: 11, background: LINE }}><div style={{ width: `${p * 100}%`, height: '100%', borderRadius: 11, background: CY, boxShadow: glow(CY, 12) }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
          <span style={monoS(24, MUT)}>entrega: último dia</span><span style={monoS(28, CY)}>{Math.round(p * 100)}%</span>
        </div>
      </div>
      {f >= q - 6 ? <div style={{ position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 560, color: WARN, transform: `scale(${qa}) rotate(${(1 - qa) * 30 + Math.sin(f / 12) * 3}deg)`, textShadow: glow(WARN, 40), lineHeight: 1 }}>?</div> : null}
    </Tilt>
  );
}
/** Linha do tempo de edição (usada nas cenas 2 e 7). */
function Timeline({ f, fps, top = 620, blocks, playhead, labels }) {
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top, ...panel, padding: '30px 26px' }}>
      <div style={{ display: 'flex', gap: 0, marginLeft: 150, marginBottom: 16 }}>
        {Array.from({ length: 8 }, (_, i) => <div key={i} style={{ flex: 1, ...monoS(18, MUT, 1), borderLeft: `2px solid ${LINE}`, paddingLeft: 6 }}>00:{String(i * 8).padStart(2, '0')}</div>)}
      </div>
      {labels.map((lb, r) => (
        <div key={lb} style={{ position: 'relative', height: labels.length > 2 ? 130 : 170, marginBottom: 16, display: 'flex', alignItems: 'center' }}>
          <div style={{ width: 150, ...monoS(26, INK, 2) }}>{lb}</div>
          <div style={{ position: 'relative', flex: 1, height: '100%', background: '#0F141B', borderRadius: 12 }}>
            {blocks.filter((b) => b.r === r).map((b, i) => {
              const a = lin(f, b.at, b.at + 14);
              return (
                <div key={i} style={{ position: 'absolute', left: `${b.x * 100}%`, top: 8, bottom: 8, width: `${b.w * 100 * a}%`, borderRadius: 10, background: b.c, overflow: 'hidden', display: 'flex', alignItems: 'center', paddingLeft: 14, boxShadow: b.glow ? glow(b.c, 12) : 'none' }}>
                  {b.img ? <Img src={staticFile(b.img)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }} /> : null}
                  {b.wave ? <svg style={{ position: 'absolute', inset: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10">{Array.from({ length: 50 }, (_, k) => { const h = 1 + Math.abs(Math.sin(k * 1.7 + b.r) * 4 + Math.sin(k * 0.6) * 2.5); return <rect key={k} x={k * 2} y={5 - h / 2} width="1.1" height={h} fill="#0008" />; })}</svg> : null}
                  <span style={{ position: 'relative', fontFamily: FONT, fontWeight: 800, fontSize: 32, color: '#06121c', whiteSpace: 'nowrap', opacity: a }}>{b.t}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {playhead != null ? <div style={{ position: 'absolute', left: `calc(176px + (100% - 202px) * ${playhead})`, top: 20, bottom: 20, width: 4, background: '#fff', boxShadow: '0 0 14px #fff' }}><div style={{ position: 'absolute', left: -12, top: -8, width: 28, height: 20, borderRadius: 4, background: '#fff' }} /></div> : null}
    </div>
  );
}
const Lock = ({ open = 0, c = INK, s = 60 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" fill={c} /><path d={`M8 11V7a4 4 0 0 1 8 0${open > 0.5 ? 'v-1' : 'v4'}`} style={{ transform: `translate(${open * 5}px, ${-open * 3}px)` }} /></svg>
);
function S2(P) { // imagem aprovada -> movimento (cadeado)
  const { f, fps } = P;
  const ap = cue(P, 'aprova', 0, 3);
  const mv = cue(P, 'movimento', 0, 4.5);
  const open = lin(f, mv - 2, mv + 8);
  const ok = sp(f, ap - 2, fps);
  const ph = interpolate(f, [0, ap, mv, mv + 40], [0.02, 0.32, 0.36, 0.7], { ...cl, easing: ease });
  return (
    <Tilt f={P.gf}>
      <Head f={f} fps={fps} n="INSERT" t="o processo" />
      <Timeline f={f} fps={fps} top={520} labels={['imagem', 'movimento']} playhead={ph}
        blocks={[{ r: 0, x: 0.02, w: 0.36, at: 4, c: CY, t: 'frame master', img: 'st/rua_w.jpg', glow: true }, { r: 1, x: 0.4, w: 0.56, at: mv - 4, c: open > 0.5 ? OK : '#3a4452', t: 'cena animada' }]} />
      <div style={{ position: 'absolute', left: 120, top: 1060, display: 'flex', alignItems: 'center', gap: 18, opacity: ok, transform: `scale(${0.6 + ok * 0.4})` }}>
        <div style={{ width: 64, height: 64, borderRadius: 32, background: OK, display: 'grid', placeItems: 'center' }}><svg width="40" height="40" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#06121c" strokeWidth="3.4" fill="none" strokeLinecap="round" /></svg></div>
        <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: INK }}>você aprova</span>
      </div>
      <div style={{ position: 'absolute', left: 820, top: 1050, transform: `scale(${1 + Math.sin(open * Math.PI) * 0.2})` }}><Lock open={open} c={open > 0.5 ? OK : MUT} s={84} /></div>
    </Tilt>
  );
}
function S3(P) { // ideia por áudio no WhatsApp
  const { f, fps } = P;
  const au = cue(P, 'audio', 0, 2);
  const fr = cue(P, 'frase', 0, 4.5);
  const a = sp(f, au - 6, fps), b = sp(f, fr - 4, fps);
  const prog = lin(f, au, au + 120, Easing.linear);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 300, height: 1000, borderRadius: 40, overflow: 'hidden', background: '#0B141A', border: `2px solid ${LINE}` }}>
        <div style={{ height: 130, background: '#1F2C34', display: 'flex', alignItems: 'center', gap: 22, padding: '0 34px' }}>
          <div style={{ width: 74, height: 74, borderRadius: 37, background: '#030817', display: 'grid', placeItems: 'center', overflow: 'hidden' }}><Img src={staticFile('logo.png')} style={{ width: 66 }} /></div>
          <div><div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 40, color: '#E9EDEF' }}>INSERT</div><div style={{ fontFamily: FONT, fontSize: 26, color: '#8696A0' }}>online</div></div>
        </div>
        <div style={{ position: 'absolute', right: 34, top: 230, width: 860, padding: '34px 36px', borderRadius: 26, background: WA, transform: `scale(${a})`, transformOrigin: 'right top', display: 'flex', alignItems: 'center', gap: 22 }}>
          <svg width="56" height="56" viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="#E9EDEF" /></svg>
          <svg width="580" height="96" viewBox="0 0 120 20">{Array.from({ length: 40 }, (_, k) => { const h = 3 + Math.abs(Math.sin(k * 1.3) * 7 + Math.sin(k * 0.45 + 1) * 5); return <rect key={k} x={k * 3} y={10 - h / 2} width="1.8" height={h} rx="0.9" fill={k / 40 < prog ? '#53BDEB' : '#8FB3AA'} />; })}</svg>
          <span style={{ fontFamily: FONT, fontSize: 26, color: '#C9D6D3' }}>0:{String(Math.min(59, 3 + Math.floor(prog * 25))).padStart(2, '0')}</span>
        </div>
        <div style={{ position: 'absolute', right: 34, top: 470, maxWidth: 860, padding: '30px 36px', borderRadius: 26, background: WA, transform: `scale(${b})`, transformOrigin: 'right top', fontFamily: FONT, fontSize: 56, color: '#E9EDEF', lineHeight: 1.25 }}>
          “Um café que acorda o bairro inteiro.” <span style={{ fontSize: 24, color: '#8FB3AA' }}>✓✓</span>
        </div>
        {f > fr + 20 ? <div style={{ position: 'absolute', left: 34, top: 760, padding: '26px 34px', borderRadius: 26, background: '#1F2C34', fontFamily: FONT, fontSize: 48, color: '#E9EDEF' }}>{'digitando' + '.'.repeat(1 + (Math.floor(f / 8) % 3))}</div> : null}
      </div>
    </AbsoluteFill>
  );
}
const MOOD = ['st/harbor.jpg', 'st/car.jpg', 'st/field.jpg', 'st/fox.jpg', 'st/astronaut.jpg', 'st/perfume.jpg'];
const SK = ['st/rua_sk.jpg', 'st/leoes_sk.jpg', 'st/trem_sk.jpg', 'st/menino_sk.jpg'];
function S4(P) { // referências -> storyboard
  const { f, fps } = P;
  const des = cue(P, 'desenha', 0, 1.8);
  const sw = lin(f, des - 6, des + 6);
  return (
    <AbsoluteFill>
      <Head f={f} fps={fps} n={sw < 0.5 ? '01' : '02'} t={sw < 0.5 ? 'referências' : 'storyboard'} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 320, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, opacity: 1 - sw, transform: `translateX(${-sw * 400}px) rotate(${-2 + sw * -6}deg)` }}>
        {MOOD.map((m, i) => { const a = sp(f, 2 + i * 3, fps); return <Img key={m} src={staticFile(m)} style={{ width: '100%', height: 300, objectFit: 'cover', borderRadius: 18, transform: `scale(${a}) rotate(${(i % 2 ? 2 : -2) * a}deg)`, boxShadow: '0 20px 40px #000a' }} />; })}
      </div>
      {sw > 0 ? (
        <div style={{ position: 'absolute', left: 60, right: 60, top: 320, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, opacity: sw }}>
          {SK.map((s, i) => {
            const d = lin(f, des + i * 14, des + i * 14 + 22, Easing.linear);
            return (
              <div key={s} style={{ position: 'relative', background: '#fff', borderRadius: 14, padding: 14, boxShadow: '0 20px 40px #000a', transform: `rotate(${[-1.5, 1.2, 1, -1][i]}deg)` }}>
                <div style={{ position: 'relative', height: 260, overflow: 'hidden', borderRadius: 6 }}>
                  <Img src={staticFile(s)} style={{ width: '100%', height: '100%', objectFit: 'cover', clipPath: `inset(0 ${(1 - d) * 100}% 0 0)` }} />
                  {d > 0 && d < 1 ? <div style={{ position: 'absolute', left: `${d * 100}%`, top: '40%', width: 18, height: 18, borderRadius: 9, background: '#111' }} /> : null}
                </div>
                <div style={{ ...monoS(20, '#333', 2), marginTop: 10 }}>plano {String(i + 1).padStart(2, '0')}</div>
              </div>
            );
          })}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
function Note({ f, at, fps, t, x, y, lx, ly }) {
  if (f < at) return null;
  const a = sp(f, at, fps, { damping: 12 });
  return (
    <>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <line x1={lx} y1={ly} x2={lx + (x + 100 - lx) * a} y2={ly + (y + 30 - ly) * a} stroke={CY} strokeWidth="3" />
        <circle cx={lx} cy={ly} r={12 * a} fill="none" stroke={CY} strokeWidth="4" />
      </svg>
      <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${a})`, padding: '10px 22px', borderRadius: 12, background: CY, ...monoS(28, '#06121c', 3) }}>{t}</div>
    </>
  );
}
function S5(P) { // frame master anotado
  const { f, fps } = P;
  const a = sp(f, 0, fps);
  return (
    <AbsoluteFill>
      <Head f={f} fps={fps} n="03" t="frame master" />
      <div style={{ position: 'absolute', left: 50, top: 560, width: 980, height: 551, borderRadius: 20, overflow: 'hidden', border: `3px solid ${CY}`, boxShadow: glow(CY, 30), transform: `scale(${0.9 + a * 0.1 + f * 0.00012})` }}>
        <Img src={staticFile('st/rua_w.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: 20, bottom: 16, ...monoS(20, '#fff', 3), textShadow: '0 2px 6px #000' }}>cena 04 · referência</div>
      </div>
      <Note f={f} fps={fps} at={cue(P, 'luz', 0, 3) - 2} t="luz" x={720} y={420} lx={880} ly={640} />
      <Note f={f} fps={fps} at={cue(P, 'personagem', 0, 3.6) - 2} t="personagem" x={90} y={1200} lx={330} ly={860} />
      <Note f={f} fps={fps} at={cue(P, 'cenario', 0, 4.2) - 2} t="cenário" x={640} y={1200} lx={760} ly={940} />
    </AbsoluteFill>
  );
}
function S6(P) { // ajuste -> aprovado -> vida
  const { f, fps } = P;
  const aj = cue(P, 'ajuste', 0, 1.5), apr = cue(P, 'aprovar', 0, 3.2), vi = cue(P, 'vida', 0, 4.4);
  const pin = sp(f, aj - 3, fps), st = sp(f, apr - 1, fps, { damping: 9, mass: 0.5, stiffness: 200 });
  const warm = lin(f, aj + 12, apr - 4);
  const live = f >= vi - 2;
  return (
    <AbsoluteFill>
      <Head f={f} fps={fps} n="04" t={live ? 'cena animada' : 'aprovação'} />
      <div style={{ position: 'absolute', left: 50, top: 560, width: 980, height: 551, borderRadius: 20, overflow: 'hidden', border: `3px solid ${live ? OK : CY}`, boxShadow: glow(live ? OK : CY, 30), transform: `scale(${1 + f * 0.00012})` }}>
        {live ? <OffthreadVideo src={staticFile('clips/rua.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <Img src={staticFile('st/rua_w.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: `brightness(${1 + warm * 0.12}) sepia(${warm * 0.18})` }} />}
      </div>
      {f >= aj - 3 && !live ? (
        <div style={{ position: 'absolute', left: 520, top: 470, transform: `scale(${pin})`, transformOrigin: 'left bottom', display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ width: 54, height: 54, borderRadius: '50% 50% 50% 0', background: WARN, transform: 'rotate(-45deg)' }} />
          <div style={{ padding: '14px 22px', borderRadius: 18, background: '#fff', fontFamily: FONT, fontWeight: 700, fontSize: 36, color: '#111' }}>“um pouco mais de luz quente”</div>
        </div>
      ) : null}
      {f >= apr - 1 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1200, display: 'flex', justifyContent: 'center', opacity: live ? 1 - lin(f, vi + 10, vi + 24) : 1 }}>
          <div style={{ transform: `scale(${2 - st}) rotate(-6deg)`, padding: '12px 40px', border: `9px solid ${OK}`, borderRadius: 18, color: OK, fontFamily: FONT, fontWeight: 900, fontSize: 96, letterSpacing: 2, textShadow: glow(OK, 14) }}>APROVADO</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
function S7(P) { // montagem, voz, trilha, som
  const { f, fps } = P;
  const at = (w, fb) => cue(P, w, 0, fb) - 3;
  const end = Math.round((P.scene.end - P.t0) * fps);
  return (
    <Tilt f={P.gf}>
      <Head f={f} fps={fps} n="05" t="pós-produção" />
      <Timeline f={f} fps={fps} top={400} labels={['vídeo', 'voz', 'trilha', 'som']} playhead={interpolate(f, [0, end], [0.03, 0.97], cl)}
        blocks={[
          { r: 0, x: 0.01, w: 0.24, at: at('montagem', 0.8), c: CY, t: 'cena 1', img: 'st/rua_w.jpg' }, { r: 0, x: 0.26, w: 0.24, at: at('montagem', 0.8) + 6, c: CY, t: 'cena 2', img: 'st/leoes_w.jpg' },
          { r: 0, x: 0.51, w: 0.24, at: at('montagem', 0.8) + 12, c: CY, t: 'cena 3', img: 'st/trem_w.jpg' }, { r: 0, x: 0.76, w: 0.23, at: at('montagem', 0.8) + 18, c: CY, t: 'cena 4', img: 'st/menino_w.jpg' },
          { r: 1, x: 0.05, w: 0.86, at: at('voz', 1.5), c: '#B79CFF', t: 'locução', wave: true },
          { r: 2, x: 0.01, w: 0.98, at: at('trilha', 2), c: WARN, t: 'trilha', wave: true },
          { r: 3, x: 0.1, w: 0.12, at: at('som', 2.6), c: OK, t: 'sfx' }, { r: 3, x: 0.38, w: 0.1, at: at('som', 2.6) + 5, c: OK, t: 'sfx' }, { r: 3, x: 0.66, w: 0.14, at: at('som', 2.6) + 10, c: OK, t: 'sfx' },
        ]} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1250, textAlign: 'center', opacity: lin(f, at('entrega', 5), at('entrega', 5) + 10) }}>
        <span style={{ ...monoS(30, OK, 6), border: `3px solid ${OK}`, padding: '14px 26px', borderRadius: 14 }}>✓ entrega final</span>
      </div>
    </Tilt>
  );
}
const STEPS = ['ideia', 'referências', 'storyboard', 'frame master aprovado', 'cena animada', 'montagem, voz e som'];
function S8(P) { // checklist
  const { f, fps } = P;
  const end = Math.max(30, Math.round((P.scene.end - P.t0) * fps));
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 380, ...panel, padding: '44px 50px' }}>
        {STEPS.map((s, i) => {
          const at = 4 + (i * (end - 10)) / STEPS.length;
          const a = sp(f, at, fps, { damping: 12 });
          return (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 28, padding: '20px 0', borderBottom: i < STEPS.length - 1 ? `2px solid ${LINE}` : 'none' }}>
              <div style={{ width: 62, height: 62, borderRadius: 16, border: `4px solid ${a > 0.1 ? OK : LINE}`, background: a > 0.5 ? OK : 'transparent', display: 'grid', placeItems: 'center', transform: `scale(${1 + Math.sin(Math.min(1, a) * Math.PI) * 0.25})` }}>
                {a > 0.3 ? <svg width="40" height="40" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke="#06121c" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeDasharray="30" strokeDashoffset={30 * (1 - a)} /></svg> : null}
              </div>
              <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48, color: a > 0.5 ? INK : MUT }}>{s}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
function Typed({ text, f, at, cps = 20 }) {
  if (f < at) return null;
  const n = Math.min(text.length, Math.floor((f - at) * (cps / 30)) + 1);
  return <span>{text.slice(0, n)}<span style={{ color: CY, opacity: Math.floor(f / 15) % 2 ? 0 : 1 }}>|</span></span>;
}
function S9(P) { // CTA + logo
  const { f, fps } = P;
  const end = Math.round((P.scene.end - P.t0) * fps);
  const out = lin(f, end, end + 10);
  const logo = sp(f, end + 4, fps, { damping: 18 });
  const card = sp(f, 2, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 700, opacity: card * (1 - out), transform: `translateY(${(1 - card) * 100 - out * 60}px)` }}>
        <div style={{ ...monoS(26, MUT, 6), marginBottom: 20 }}>comentários</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '30px 34px', ...panel, border: `3px solid ${CY}`, boxShadow: glow(CY, 18) }}>
          <div style={{ width: 84, height: 84, borderRadius: 42, flexShrink: 0, background: `linear-gradient(135deg, ${CY}, #2a6cff)` }} />
          <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 48, color: INK, minHeight: 116, display: 'flex', alignItems: 'center', flex: 1 }}><Typed text="A cena que eu quero criar é…" f={f} at={cue(P, 'conta', 0, 2.5)} /></div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0004})`, filter: logo < 0.98 ? `blur(${(1 - logo) * 20}px)` : undefined }}>
        <Img src={staticFile('logo.png')} style={{ width: 620, filter: `drop-shadow(0 0 18px ${CY}66)` }} />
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
function Caption({ scene, t }) {
  const cs = chunks(scene.words);
  const c = cs.find((g, i) => t >= g[0].start - 0.08 && t < (cs[i + 1] ? cs[i + 1][0].start - 0.08 : g[g.length - 1].end + 0.35));
  if (!c) return null;
  const a = interpolate(t, [c[0].start - 0.08, c[0].start + 0.1], [0, 1], cl);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 1560, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 22}px)`, filter: a < 0.98 ? `blur(${(1 - a) * 8}px)` : undefined }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '0 11px', fontFamily: FONT, fontWeight: 900, fontSize: 72, letterSpacing: -1.5, lineHeight: 1.12,
          color: now ? CY : on ? INK : '#ffffff4d', textShadow: now ? glow(CY, 10) : '0 4px 18px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'up', 'left', 'left', 'up', 'none', 'up', 'left', 'up'];
export const FrameMaster = ({ scenes, voice, music }) => {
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
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 30%, #12283a 0%, ${BG} 60%)` }} />
      <AbsoluteFill style={{ opacity: 0.5, backgroundImage: `radial-gradient(${LINE} 1.6px, transparent 1.8px)`, backgroundSize: '44px 44px', backgroundPosition: `0 ${frame * 0.5}px` }} />
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${1 + local * 0.00015})`, filter: inK > 0.05 ? `blur(${inK * 12}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {capOff ? null : <Caption scene={scenes[idx]} t={t} />}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, transparent 58%, #000000b0 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ opacity: 0.05, backgroundImage: 'radial-gradient(#fff 0.8px, transparent 1.2px)', backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      {scenes.map((s, i) => (i > 0 && ENTER[i] !== 'none' ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name="whoosh" volume={0.38} /> : null))}
      {(() => { const out = []; const add = (si, w, name, vol = 0.45, d = 0) => { const s = scenes[si]; if (!s) return; const x = s.words.find((q) => norm(q.text).startsWith(w)); if (x) out.push(<Sfx key={`${si}${w}${d}`} at={Math.round(x.start * fps) + d} name={name} volume={vol} />); };
        add(0, 'gostou', 'impact', 0.5, -6); add(1, 'aprova', 'ding', 0.35); add(1, 'movimento', 'tick', 0.5); add(2, 'audio', 'pop', 0.5, -6); add(2, 'frase', 'pop', 0.5, -4);
        add(3, 'desenha', 'swipe', 0.45, -6); add(4, 'luz', 'pop', 0.4, -2); add(4, 'personagem', 'pop', 0.4, -2); add(4, 'cenario', 'pop', 0.4, -2);
        add(5, 'ajuste', 'pop', 0.45, -3); add(5, 'aprovar', 'impact', 0.55); add(5, 'vida', 'riser', 0.35, -8); add(6, 'entrega', 'ding', 0.35);
        return out; })()}
      {scenes[7] ? STEPS.map((s, i) => <Sfx key={`ck${i}`} at={Math.round(starts[7] * fps) + 4 + Math.round((i * (Math.round((scenes[7].end - starts[7]) * fps) - 10)) / STEPS.length)} name="tick" volume={0.4} />) : null}
      {scenes[8] ? <Sfx at={Math.round((scenes[8].end + 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
