// Motion 7 de dezembro para a INSERT: "5 perguntas antes de contratar um vídeo".
// Formato: fichas de papel empilhadas sobre fundo amarelo (preto + amarelo + branco, estilo editorial pop), cada pergunta
// é uma ficha que vira; contador "x de 5" no topo. Na pergunta 3 aparecem filmes REAIS da Insert nos três formatos
// (reels vertical da Conferência Geral, curta Granix 16:9, vinheta OneVoice27 no telão).
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const YEL = '#FFD21F', INK = '#111111', PAPER = '#FFFDF6', MUT = '#6B6556', BLUE = '#2B59FF', RED = '#FF3B2F';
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
const QS = ['Pra que serve esse vídeo?', 'Quem precisa assistir?', 'Onde ele vai rodar?', 'O que a pessoa tem que lembrar?', 'Pra quando você precisa?'];

/** Ficha de papel (pergunta no topo, conteúdo embaixo), entra virando. */
function Card({ f, fps, n, q, children, h = 1080 }) {
  const a = sp(f, 0, fps, { damping: 15, mass: 0.8 });
  const rz = interpolate(a, [0, 1], [-14, -1.5]) + Math.sin(f / 40) * 0.8;
  return (
    <div style={{ position: 'absolute', left: 70, top: 330, width: 940, height: h, perspective: 2000 }}>
      {/* fichas de baixo (pilha) */}
      {[2, 1].map((k) => <div key={k} style={{ position: 'absolute', inset: 0, background: PAPER, border: `5px solid ${INK}`, borderRadius: 30, transform: `translate(${k * 14}px, ${k * 16}px) rotate(${k * 1.6}deg)` }} />)}
      <div style={{ position: 'absolute', inset: 0, background: PAPER, border: `5px solid ${INK}`, borderRadius: 30, boxShadow: `14px 16px 0 ${INK}`, transform: `rotateY(${(1 - a) * -70}deg) rotateZ(${rz}deg)`, transformOrigin: 'left center', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 70, background: `repeating-linear-gradient(90deg, ${INK} 0 2px, transparent 2px 46px)`, opacity: 0.08 }} />
        <div style={{ padding: '46px 54px 0', display: 'flex', alignItems: 'flex-start', gap: 30 }}>
          <div style={{ flexShrink: 0, width: 130, height: 130, borderRadius: 65, background: INK, color: YEL, display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 92 }}>{n}</div>
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 76, lineHeight: 1.0, letterSpacing: -2, color: INK, paddingTop: 6 }}>{q}</div>
        </div>
        <div style={{ position: 'absolute', left: 54, right: 54, top: 300, bottom: 50 }}>{children}</div>
      </div>
    </div>
  );
}
function Chip({ f, at, fps, children, c = INK, bg = YEL, rot = 0, style }) {
  if (f < at) return null;
  const a = sp(f, at, fps, { damping: 11, mass: 0.6 });
  return <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, padding: '18px 28px', borderRadius: 18, border: `4px solid ${INK}`, background: bg, color: c, fontFamily: FONT, fontWeight: 800, fontSize: 46,
    transform: `scale(${a}) rotate(${rot}deg)`, boxShadow: `6px 6px 0 ${INK}`, whiteSpace: 'nowrap', ...style }}>{children}</div>;
}

// ---------- cenas ----------
function S1(P) { // 5 fichas, 0 de 5
  const { f, fps } = P;
  const cinco = cue(P, 'cinco', 0, 1.2);
  const an = cue(P, 'anota', 0, 5);
  return (
    <AbsoluteFill>
      {QS.map((q, i) => {
        const a = sp(f, 4 + i * 4, fps, { damping: 13 });
        return (
          <div key={i} style={{ position: 'absolute', left: 120, top: 520 + i * 26, width: 840, height: 640, background: PAPER, border: `5px solid ${INK}`, borderRadius: 30, boxShadow: `10px 10px 0 ${INK}`,
            transform: `translateY(${(1 - a) * 1400}px) rotate(${[-6, 4, -3, 5, -1.5][i] + Math.sin(f / 30 + i) * 0.6}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {i === 4 ? <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 330, lineHeight: 0.9, color: INK, transform: `scale(${sp(f, cinco - 2, fps)})` }}>5</div>
              <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 70, color: INK, letterSpacing: -2 }}>perguntas</div>
            </div> : null}
          </div>
        );
      })}
      {f >= an - 3 ? <div style={{ position: 'absolute', left: 640, top: 1150, transform: `scale(${sp(f, an - 3, fps)}) rotate(8deg)` }}><Chip f={f} at={an - 3} fps={fps} bg={INK} c={YEL}>anota aí</Chip></div> : null}
    </AbsoluteFill>
  );
}
function S2(P) { // pra que serve
  const { f, fps } = P;
  return (
    <Card f={f} fps={fps} n="1" q={QS[0]}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34, alignItems: 'flex-start' }}>
        <Chip f={f} fps={fps} at={cue(P, 'vender', 0, 2) - 2} rot={-2}>vender um produto</Chip>
        <Chip f={f} fps={fps} at={cue(P, 'apresentar', 0, 3) - 2} rot={1.5} bg="#fff">apresentar a empresa</Chip>
        <Chip f={f} fps={fps} at={cue(P, 'lembrada', 0, 4) - 4} rot={-1} bg={BLUE} c="#fff">ser lembrada</Chip>
        <div style={{ ...monoS(30, RED, 4), marginTop: 20, opacity: lin(f, cue(P, 'diferentes', 0, 5) - 4, cue(P, 'diferentes', 0, 5) + 4) }}>= três vídeos diferentes</div>
      </div>
    </Card>
  );
}
function Person({ old = false }) {
  return (
    <svg width="230" height="300" viewBox="0 0 230 300">
      <circle cx="115" cy="85" r="62" fill="#F1C7A3" stroke={INK} strokeWidth="6" />
      {old ? <path d="M60 70 Q115 10 170 70 Q150 45 115 45 Q80 45 60 70Z" fill="#9A9A9A" stroke={INK} strokeWidth="5" /> : <path d="M55 80 Q60 15 120 20 Q180 25 175 80 Q160 40 120 40 Q75 40 55 80Z" fill="#2B1A10" stroke={INK} strokeWidth="5" />}
      {old ? <><rect x="72" y="78" width="34" height="22" rx="8" fill="none" stroke={INK} strokeWidth="5" /><rect x="124" y="78" width="34" height="22" rx="8" fill="none" stroke={INK} strokeWidth="5" /></> : <><circle cx="92" cy="90" r="6" fill={INK} /><circle cx="138" cy="90" r="6" fill={INK} /></>}
      <path d={old ? 'M40 300 L40 210 Q115 165 190 210 L190 300Z' : 'M40 300 L40 210 Q115 165 190 210 L190 300Z'} fill={old ? '#2E3A59' : RED} stroke={INK} strokeWidth="6" />
      {old ? <path d="M115 180 L105 240 L115 255 L125 240Z" fill={YEL} stroke={INK} strokeWidth="4" /> : null}
    </svg>
  );
}
function S3(P) { // quem precisa assistir
  const { f, fps } = P;
  const j = cue(P, 'jovem', 0, 2.2), d = cue(P, 'diretor', 0, 3.5), r = cue(P, 'ritmo', 0, 5);
  const a = sp(f, j - 3, fps), b = sp(f, d - 3, fps);
  return (
    <Card f={f} fps={fps} n="2" q={QS[1]}>
      <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'flex-end' }}>
        <div style={{ textAlign: 'center', transform: `scale(${a})` }}><Person /><div style={monoS(30, INK, 3)}>20 anos</div></div>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 90, color: RED, opacity: b, paddingBottom: 90 }}>≠</div>
        <div style={{ textAlign: 'center', transform: `scale(${b})` }}><Person old /><div style={monoS(30, INK, 3)}>diretor</div></div>
      </div>
      <div style={{ display: 'flex', gap: 18, marginTop: 40, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Chip f={f} fps={fps} at={r - 2} rot={-2}>ritmo</Chip>
        <Chip f={f} fps={fps} at={cue(P, 'trilha', 0, 5.5) - 2} rot={2} bg="#fff">trilha</Chip>
        <Chip f={f} fps={fps} at={cue(P, 'falar', 0, 6.5) - 2} rot={-1} bg={BLUE} c="#fff">jeito de falar</Chip>
      </div>
    </Card>
  );
}
function S4(P) { // onde vai rodar: formatos com filmes reais
  const { f, fps } = P;
  const re = cue(P, 'reels', 0, 1.8), si = cue(P, 'site', 0, 2.4), te = cue(P, 'telao', 0, 3);
  const a = sp(f, re - 4, fps), b = sp(f, si - 4, fps), c = sp(f, te - 4, fps);
  const x = cue(P, 'nunca', 0, 6);
  const cross = lin(f, x - 2, x + 8);
  return (
    <Card f={f} fps={fps} n="3" q={QS[2]} h={1120}>
      <div style={{ position: 'relative', height: 700 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 260, height: 462, borderRadius: 26, border: `8px solid ${INK}`, overflow: 'hidden', transform: `scale(${a}) rotate(-3deg)`, background: INK }}>
          {f >= re - 4 ? <OffthreadVideo src={staticFile('clips/cg_reels.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        </div>
        <div style={{ position: 'absolute', left: 300, top: 0, width: 520, height: 292, borderRadius: 14, border: `8px solid ${INK}`, overflow: 'hidden', transform: `scale(${b}) rotate(2deg)`, background: INK }}>
          {f >= si - 4 ? <OffthreadVideo src={staticFile('clips/granix.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
        </div>
        <div style={{ position: 'absolute', left: 300, top: 330, width: 520, height: 250, transform: `scale(${c}) rotate(-1deg)` }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 6, overflow: 'hidden', border: `8px solid ${INK}`, background: INK, boxShadow: '0 0 40px #2B59FF66' }}>
            {f >= te - 4 ? <OffthreadVideo src={staticFile('clips/vin_onevoice.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
            <AbsoluteFill style={{ backgroundImage: 'radial-gradient(#0006 1px, transparent 1.4px)', backgroundSize: '6px 6px' }} />
          </div>
          <div style={{ position: 'absolute', left: 60, right: 60, top: '100%', height: 70, display: 'flex', justifyContent: 'space-between' }}>{[0, 1, 2, 3, 4, 5].map((k) => <div key={k} style={{ width: 34, height: 70, borderRadius: '17px 17px 0 0', background: INK }} />)}</div>
        </div>
        <div style={{ position: 'absolute', left: 0, top: 672, display: 'flex', gap: 10 }}>
          {['reels 9:16', 'site 16:9', 'telão'].map((t, i) => <span key={t} style={{ ...monoS(22, INK, 2), background: YEL, border: `3px solid ${INK}`, padding: '6px 10px', borderRadius: 8, opacity: [a, b, c][i] }}>{t}</span>)}
        </div>
        {cross > 0 ? <div style={{ position: 'absolute', left: 0, right: 0, top: 732, ...monoS(28, RED, 3), opacity: cross }}>telão → celular = não funciona</div> : null}
      </div>
    </Card>
  );
}
function S5(P) { // uma coisa só
  const { f, fps } = P;
  const tr = cue(P, 'tres', 0, 4.4);
  const s1 = lin(f, tr + 4, tr + 14), s2 = lin(f, tr + 10, tr + 20);
  const rows = [['preço baixo', s1], ['entrega rápida', s2], ['qualidade de cinema', 0]];
  return (
    <Card f={f} fps={fps} n="4" q={QS[3]}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 34, paddingTop: 90 }}>
        {rows.map(([t, s], i) => {
          const a = sp(f, cue(P, 'unica', 0, 1.5) + i * 5, fps);
          const keep = i === 2 && f > tr + 22;
          return (
            <div key={t} style={{ position: 'relative', alignSelf: 'flex-start', transform: `scale(${a * (keep ? 1.12 : 1)})`, transformOrigin: 'left center' }}>
              <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 66, whiteSpace: 'nowrap', color: s > 0.5 ? '#B9B3A3' : INK, background: keep ? YEL : 'transparent', padding: '0 14px' }}>{t}</span>
              <span style={{ position: 'absolute', left: 0, top: '52%', height: 12, width: `${s * 100}%`, background: RED }} />
            </div>
          );
        })}
        <div style={{ ...monoS(30, INK, 3), marginTop: 10, opacity: lin(f, tr + 20, tr + 30) }}>↑ uma coisa só</div>
      </div>
    </Card>
  );
}
function S6(P) { // pra quando
  const { f, fps } = P;
  const pr = cue(P, 'prazo', 0, 2.2);
  const days = Array.from({ length: 28 }, (_, i) => i + 1);
  const mark = Math.floor(interpolate(f, [pr, pr + 40], [0, 9], cl));
  return (
    <Card f={f} fps={fps} n="5" q={QS[4]}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12 }}>
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <div key={i} style={{ ...monoS(24, MUT, 1), textAlign: 'center' }}>{d}</div>)}
        {days.map((d, i) => {
          const a = sp(f, 4 + i * 0.6, fps, { damping: 16 });
          const on = i >= 14 && i < 14 + mark;
          const due = i === 23;
          return <div key={d} style={{ height: 90, borderRadius: 14, border: `4px solid ${INK}`, display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 800, fontSize: due ? 18 : 36, transform: `scale(${a})`,
            background: due ? RED : on ? YEL : '#fff', color: due ? '#fff' : INK }}>{due ? 'ENTREGA' : d}</div>;
        })}
      </div>
      <div style={{ ...monoS(28, RED, 3), marginTop: 30, opacity: lin(f, cue(P, 'decide', 0, 5) - 4, cue(P, 'decide', 0, 5) + 6) }}>o prazo decide o que dá pra fazer</div>
    </Card>
  );
}
function S7(P) { // 5 de 5
  const { f, fps } = P;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 360, background: PAPER, border: `5px solid ${INK}`, borderRadius: 30, boxShadow: `14px 16px 0 ${INK}`, padding: '40px 46px' }}>
        {QS.map((q, i) => {
          const a = sp(f, 4 + i * 6, fps, { damping: 11 });
          return (
            <div key={q} style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '18px 0', borderBottom: i < 4 ? `3px dashed ${INK}33` : 'none' }}>
              <div style={{ width: 70, height: 70, flexShrink: 0, borderRadius: 16, border: `5px solid ${INK}`, background: a > 0.5 ? INK : '#fff', display: 'grid', placeItems: 'center' }}>{a > 0.3 ? <svg width="44" height="44" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5" stroke={YEL} strokeWidth="3.6" fill="none" strokeLinecap="round" /></svg> : null}</div>
              <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 44, color: INK, lineHeight: 1.05 }}>{q}</span>
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1240, textAlign: 'center', opacity: lin(f, cue(P, 'rende', 0, 4) - 4, cue(P, 'rende', 0, 4) + 6) }}>
        <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 74, color: INK, background: '#fff', border: `5px solid ${INK}`, padding: '6px 26px', borderRadius: 18, boxShadow: `8px 8px 0 ${INK}` }}>orçamento rende +</span>
      </div>
    </AbsoluteFill>
  );
}
function S8(P) { // salva + logo
  const { f, fps } = P;
  const end = Math.round((P.scene.end - P.t0) * fps);
  const logo = sp(f, Math.max(10, end - 30), fps, { damping: 18 });
  const sv = sp(f, cue(P, 'salva', 0, 0.3) - 2, fps, { damping: 10 });
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 420, display: 'flex', justifyContent: 'center', gap: 40, opacity: 1 - logo * 0.9 }}>
        {[['M6 3h12v18l-6-4-6 4z', 'salva'], ['M3 11l18-8-8 18-2-8z', 'manda']].map(([ic, t], i) => (
          <div key={t} style={{ width: 300, height: 300, borderRadius: 40, background: '#fff', border: `6px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
            transform: `scale(${i ? sp(f, cue(P, 'manda', 0, 1.5) - 2, fps, { damping: 10 }) : sv}) rotate(${i ? 4 : -4}deg)` }}>
            <svg width="130" height="130" viewBox="0 0 24 24"><path d={ic} fill={YEL} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /></svg><div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 56 }}>{t}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 860, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1 + f * 0.0003})` }}>
        <div style={{ background: INK, padding: '40px 60px', borderRadius: 30 }}><Img src={staticFile('logo.png')} style={{ width: 560 }} /></div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48, color: INK }}>Dê Play na sua imaginação.</div>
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
    <div style={{ position: 'absolute', left: 50, right: 50, top: 1600, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '4px 6px', padding: '0 12px', borderRadius: 10, fontFamily: FONT, fontWeight: 900, fontSize: 70, letterSpacing: -1.5, lineHeight: 1.12,
          color: now ? YEL : on ? INK : `${INK}55`, background: now ? INK : 'transparent' }}>{w.text}</span>;
      })}
    </div>
  );
}

const ENTER = [null, 'left', 'left', 'left', 'left', 'left', 'up', 'up'];
export const CincoPerguntas = ({ scenes, voice, music }) => {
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
  const dx = kind === 'left' ? inK * 900 : 0, dy = kind === 'up' ? inK * 1000 : 0;
  const count = idx >= 6 ? 5 : idx;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: YEL }}>
      <AbsoluteFill style={{ opacity: 0.18, backgroundImage: `radial-gradient(${INK} 2px, transparent 2.4px)`, backgroundSize: '36px 36px', backgroundPosition: `${frame * 0.5}px ${frame * 0.3}px` }} />
      {/* contador fixo no topo */}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 170, display: 'flex', alignItems: 'center', gap: 16 }}>
        {[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ flex: 1, height: 18, borderRadius: 9, border: `4px solid ${INK}`, background: i < count ? INK : 'transparent' }} />)}
        <span style={{ ...monoS(30, INK, 2), marginLeft: 10 }}>{count}/5</span>
      </div>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${1 + local * 0.00015})`, filter: inK > 0.05 ? `blur(${inK * 12}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {idx === 7 && local > Math.round((scenes[7].end - starts[7]) * fps) - 30 ? null : <Caption scene={scenes[idx]} t={t} />}
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name="whoosh" volume={0.36} /> : null))}
      {[0, 1, 2, 3, 4].map((i) => <Sfx key={`c${i}`} at={4 + i * 4} name="pop" volume={0.3} />)}
      {scenes[6] ? [0, 1, 2, 3, 4].map((i) => <Sfx key={`k${i}`} at={Math.round(starts[6] * fps) + 6 + i * 6} name="tick" volume={0.4} />) : null}
      {scenes[7] ? <Sfx at={Math.round((scenes[7].end - 0.8) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: YEL, opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
