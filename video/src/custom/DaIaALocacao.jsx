// Motion 8 de dezembro para a INSERT: "Da IA à locação" (portfólio real).
// Formato: programa de festival de cinema. Fundo vinho quase preto, creme, vermelho e dourado; cada projeto é uma
// "ficha" com número, cliente, tipo e ano (dados de content/site.ts do site da Insert) e o filme REAL tocando
// (prévias de public/media/projetos). Transição = tira de filme correndo na horizontal.
// Mapa de cenas = linhas do roteiro em video/custom/da-ia-a-locacao/roteiro.txt.
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing,
} from 'remotion';
import { useFonts, Sfx, norm } from './lib.jsx';

const BG = '#14070A', BG2 = '#22100F', CREAM = '#F6EBD9', RED = '#E8352B', GOLD = '#E7B85A', MUT = '#9C8A7A';
const FONT = 'Archivo', MONO = 'IBM Plex Mono', SERIF = 'Instrument Serif';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (f, a, b, e = ease) => interpolate(f, [a, b], [0, 1], { ...cl, easing: e });
const sp = (f, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: f - at, fps, config: cfg });
const monoS = (size = 24, color = MUT, ls = 4) => ({ fontFamily: MONO, fontWeight: 600, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap', textTransform: 'uppercase' });
const big = (size, color = CREAM) => ({ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 0.96, letterSpacing: -2, color, textTransform: 'uppercase' });
const serif = (size, color = CREAM) => ({ fontFamily: SERIF, fontStyle: 'italic', fontSize: size, lineHeight: 1.05, color });
const cue = (P, w, n = 0, fb = 0) => {
  const ws = P.scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return Math.round(((x ? x.start : P.scene.start + fb) - P.t0) * P.fps);
};

/** Clipe real com moldura; entra com escala. */
function Clip({ f, at = 0, src, still, w, h, x, y, rot = 0, fps, border = CREAM, rate = 1, radius = 10 }) {
  const a = sp(f, at, fps, { damping: 15, mass: 0.8 });
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: radius, overflow: 'hidden', border: `5px solid ${border}`, background: '#000', boxShadow: '0 30px 60px #000a',
      transform: `scale(${0.85 + a * 0.15}) rotate(${rot * a}deg)`, opacity: a }}>
      {still ? <Img src={staticFile(still)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
      {f >= at - 2 ? (
        <Sequence from={at - 2} layout="none">
          <OffthreadVideo src={staticFile(src)} muted playbackRate={rate} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        </Sequence>
      ) : null}
    </div>
  );
}
/** Ficha do projeto (número, cliente, tipo, ano) */
function Slate({ f, fps, n, client, type, year, at = 0, y = 1150, accent = RED }) {
  const a = sp(f, at, fps), b = lin(f, at + 4, at + 16);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: y, opacity: a, transform: `translateY(${(1 - a) * 50}px)` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: `3px solid ${CREAM}33`, paddingTop: 18 }}>
        <span style={monoS(26, accent, 4)}>{`projeto ${n}`}</span><span style={monoS(26, GOLD, 4)}>{year}</span>
      </div>
      <div style={{ ...big(92), marginTop: 18 }}>{client}</div>
      <div style={{ ...serif(56, GOLD), marginTop: 10, opacity: b }}>{type}</div>
    </div>
  );
}

function S1(P) { // só faz vídeo de IA? Não.
  const { f, fps } = P;
  const nao = cue(P, 'nao', 0, 2.4), ol = cue(P, 'olha', 0, 3);
  const q = sp(f, 2, fps);
  const st = sp(f, nao - 2, fps, { damping: 9, mass: 0.6 });
  const strip = lin(f, ol - 4, ol + 10);
  const thumbs = ['granix', 'cpb_ep46', 'vin_onevoice', 'test_mar', 'yamaha', 'manifesto', 'pioneiros', 'ea_130', 'cpb_ep04', 'vin_comissao'];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 330, opacity: q * (1 - strip * 0.6), transform: `translateY(${(1 - q) * 60 - strip * 80}px)` }}>
        <div style={monoS(28, MUT, 6)}>pergunta honesta</div>
        <div style={{ ...big(118), marginTop: 26 }}>produtora</div>
        <div style={{ ...big(118), color: GOLD }}>de IA só faz</div>
        <div style={{ ...big(118) }}>vídeo de IA?</div>
      </div>
      {f > nao - 3 ? (
        <div style={{ position: 'absolute', left: 560, top: 760, transform: `scale(${2.4 - st * 1.4}) rotate(-10deg)`, opacity: Math.min(1, st) * (1 - strip), border: `10px solid ${RED}`, borderRadius: 16, padding: '4px 34px', ...big(150, RED), background: `${BG}dd` }}>não.</div>
      ) : null}
      {/* tira de filme com o portfólio */}
      <div style={{ position: 'absolute', left: 0, top: 840, height: 420, width: 4000, background: '#0008', borderTop: `3px solid ${CREAM}22`, borderBottom: `3px solid ${CREAM}22`, opacity: strip, transform: `translateX(${-f * 9 + 300 * (1 - strip)}px)`, display: 'flex', alignItems: 'center', gap: 22, paddingLeft: 40 }}>
        {thumbs.map((t) => <Img key={t} src={staticFile(`st/${t}.jpg`)} style={{ width: 560, height: 315, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />)}
      </div>
      <div style={{ position: 'absolute', left: 70, top: 1310, ...big(84, GOLD), opacity: strip }}>portfólio insert</div>
    </AbsoluteFill>
  );
}

function S2(P) { // Conferência Geral
  const { f, fps } = P;
  const ing = cue(P, 'ingles', 0, 5);
  const t = sp(f, ing - 3, fps);
  return (
    <AbsoluteFill>
      <Clip f={f} fps={fps} at={2} src="clips/cg_reels.mp4" still="st/cg_reels.jpg" w={400} h={711} x={80} y={300} rot={-3} />
      <Clip f={f} fps={fps} at={10} src="clips/cg_new.mp4" still="st/cg_new.jpg" w={400} h={711} x={560} y={330} rot={3} />
      <div style={{ position: 'absolute', left: 600, top: 270, transform: `scale(${t}) rotate(6deg)`, ...monoS(30, BG, 3), background: GOLD, padding: '10px 18px', borderRadius: 8 }}>em inglês</div>
      <Slate f={f} fps={fps} n="01" client="Conferência Geral · EUA" type="hiper-realismo com IA pras redes" year="2026" at={6} y={1090} />
    </AbsoluteFill>
  );
}

function S3(P) { // Granix
  const { f, fps } = P;
  return (
    <AbsoluteFill>
      <Clip f={f} fps={fps} at={2} src="clips/granix.mp4" still="st/granix.jpg" w={1080 + 200} h={(1080 + 200) * 9 / 16} x={-100} y={330} border={BG} radius={0} rate={0.9} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, transparent 30%, ${BG} 56%)`, top: 300 }} />
      <div style={{ position: 'absolute', left: 70, top: 900, ...monoS(26, CREAM, 6), opacity: lin(f, 8, 18) }}>● curta-metragem</div>
      <Slate f={f} fps={fps} n="02" client="Granix" type="curta cinematográfico, animação hiper-realista com IA" year="2026" at={6} y={1000} />
    </AbsoluteFill>
  );
}

function S4(P) { // CPB: mesmos personagens
  const { f, fps } = P;
  const ms = cue(P, 'mesmos', 0, 3), ep = cue(P, 'episodio', 0, 5);
  const link = lin(f, ms - 2, ms + 14);
  return (
    <AbsoluteFill>
      <Clip f={f} fps={fps} at={2} src="clips/cpb_ep04.mp4" still="st/cpb_ep04.jpg" w={700} h={394} x={70} y={290} rot={-2} />
      <Clip f={f} fps={fps} at={ep - 20 > 10 ? ep - 20 : 12} src="clips/cpb_ep46.mp4" still="st/cpb_ep46.jpg" w={700} h={394} x={310} y={680} rot={2} />
      <div style={{ position: 'absolute', left: 90, top: 300, ...monoS(24, BG, 3), background: CREAM, padding: '6px 12px', borderRadius: 6, zIndex: 2 }}>ep. 04</div>
      <div style={{ position: 'absolute', left: 870, top: 690, ...monoS(24, BG, 3), background: CREAM, padding: '6px 12px', borderRadius: 6, opacity: lin(f, 12, 20) }}>ep. 46</div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <path d="M 250 690 C 200 820, 260 900, 330 900" fill="none" stroke={GOLD} strokeWidth={5} strokeDasharray="12 10" strokeDashoffset={-f * 1.5} opacity={link} />
      </svg>
      <div style={{ position: 'absolute', left: 70, top: 1100, ...serif(56, GOLD), opacity: link }}>mesmos personagens</div>
      <Slate f={f} fps={fps} n="03" client="Casa Publicadora Brasileira" type="animação 3D" year="2026" at={6} y={1180} />
    </AbsoluteFill>
  );
}

function S5(P) { // vinhetas no telão
  const { f, fps } = P;
  const tl = cue(P, 'teloes', 0, 2.8);
  const z = lin(f, tl - 6, tl + 20);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, height: 760, overflow: 'hidden', background: '#000' }}>
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${1.25 - z * 0.25})`, transformOrigin: '50% 40%' }}>
          {/* palco: telão + luzes + plateia */}
          <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 50% at 50% 30%, #3a1a10, #000 70%)' }} />
          {[-1, 1].map((s) => <div key={s} style={{ position: 'absolute', left: 540 + s * 330 - 20, top: -40, width: 40, height: 520, background: `linear-gradient(180deg, ${GOLD}55, transparent)`, transform: `rotate(${s * -14 + Math.sin(f / 20) * 3}deg)`, transformOrigin: 'top', filter: 'blur(10px)' }} />)}
          <Clip f={f} fps={fps} at={2} src="clips/vin_onevoice.mp4" still="st/vin_onevoice.jpg" w={880} h={495} x={100} y={70} border="#000" radius={4} />
          <div style={{ position: 'absolute', left: 100, top: 70, width: 880, height: 495, boxShadow: `0 0 120px ${GOLD}44`, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: -20, right: -20, bottom: 0, height: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around' }}>
            {[...Array(14)].map((_, k) => <div key={k} style={{ width: 70, height: 90 + (k % 3) * 18, borderRadius: '35px 35px 0 0', background: '#000', transform: `translateY(${Math.sin(f / 9 + k) * 3}px)` }} />)}
          </div>
        </div>
      </div>
      <Slate f={f} fps={fps} n="04" client="Vinhetas de evento" type="abertura de encontro, palco e telão" year="2026" at={6} y={1110} />
    </AbsoluteFill>
  );
}

function S6(P) { // locação: testemunhos + Yamaha 2022
  const { f, fps } = P;
  const lo = cue(P, 'locacao', 0, 4.5), ya = cue(P, '2022', 0, 7);
  const yam = lin(f, ya - 6, ya + 6);
  const rec = Math.floor(f / 15) % 2;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - yam }}>
        <Clip f={f} fps={fps} at={2} src="clips/test_passo.mp4" still="st/test_passo.jpg" w={940} h={529} x={70} y={300} rot={-1.5} />
        <Clip f={f} fps={fps} at={lo - 8 > 14 ? lo - 8 : 30} src="clips/test_mar.mp4" still="st/test_mar.jpg" w={600} h={338} x={400} y={760} rot={2} />
        <div style={{ position: 'absolute', left: 100, top: 330, display: 'flex', alignItems: 'center', gap: 12, ...monoS(26, CREAM, 4) }}>
          <span style={{ width: 22, height: 22, borderRadius: 11, background: RED, opacity: rec }} /> rec · locação
        </div>
        <Slate f={f} fps={fps} n="05" client="Testemunhos" type="gravados em locação, linguagem de documentário" year="2026" at={8} y={1150} />
      </div>
      {f > ya - 8 ? (
        <div style={{ position: 'absolute', inset: 0, opacity: yam }}>
          <Clip f={f} fps={fps} at={ya - 6} src="clips/yamaha.mp4" still="st/yamaha.jpg" w={940} h={529} x={70} y={330} rate={0.9} />
          <div style={{ position: 'absolute', left: 70, top: 880, ...big(180, GOLD), letterSpacing: -6, transform: `translateX(${(1 - yam) * -80}px)` }}>2022</div>
          <Slate f={f} fps={fps} n="06" client="Yamaha" type="gravação no local e edição · motor de popa" year="2022" at={ya - 2} y={1110} accent={GOLD} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
}

const FORMATS = [['IA', 'clips/manifesto.mp4', 'st/manifesto.jpg', 'ia'], ['3D', 'clips/pioneiros.mp4', 'st/pioneiros.jpg', '3d'], ['vinheta', 'clips/vin_comissao.mp4', 'st/vin_comissao.jpg', 'vinheta'], ['câmera na mão', 'clips/test_passo.mp4', 'st/test_passo.jpg', 'camera']];
function S7(P) { // o formato vem depois
  const { f, fps } = P;
  const dp = cue(P, 'depois', 0, 3.2), pg = cue(P, 'pergunta', 0, 4.5), hi = cue(P, 'historia', 0, 5.4);
  const shrink = lin(f, dp - 4, dp + 12);
  const q = sp(f, pg - 2, fps), hs = sp(f, hi - 2, fps);
  return (
    <AbsoluteFill>
      {FORMATS.map(([t, src, still, w], i) => {
        const at = cue(P, w, 0, i * 0.5);
        const a = sp(f, at - 3, fps);
        const col = i % 2, row = Math.floor(i / 2);
        const x0 = 70 + col * 480, y0 = 300 + row * 330;
        const x1 = 70 + i * 240, y1 = 300;
        const x = interpolate(shrink, [0, 1], [x0, x1]), y = interpolate(shrink, [0, 1], [y0, y1]);
        const ww = interpolate(shrink, [0, 1], [460, 220]), hh = ww * 9 / 16;
        return (
          <div key={t} style={{ position: 'absolute', left: x, top: y, width: ww, opacity: a * (1 - shrink * 0.4) }}>
            <div style={{ position: 'relative', width: ww, height: hh, borderRadius: 8, overflow: 'hidden', border: `4px solid ${CREAM}`, transform: `scale(${0.8 + a * 0.2})` }}>
              <Img src={staticFile(still)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              {f > at - 3 && shrink < 1 ? <Sequence from={at - 3} layout="none"><OffthreadVideo src={staticFile(src)} muted style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /></Sequence> : null}
            </div>
            <div style={{ ...big(interpolate(shrink, [0, 1], [46, 26]), i === 3 ? GOLD : CREAM), marginTop: 10 }}>{t}</div>
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 600, opacity: shrink }}>
        <div style={{ ...serif(84, MUT) }}>o formato vem depois.</div>
      </div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 760, opacity: q, transform: `translateY(${(1 - q) * 50}px)` }}>
        <div style={monoS(28, RED, 6)}>primeiro vem a pergunta:</div>
        <div style={{ ...big(112), marginTop: 26, opacity: hs }}>qual história</div>
        <div style={{ ...big(112, GOLD), opacity: hs }}>precisa ser</div>
        <div style={{ ...big(112, GOLD), opacity: hs }}>contada?</div>
      </div>
    </AbsoluteFill>
  );
}

function S8(P) { // CTA
  const { f, fps } = P;
  const fo = cue(P, 'formato', 0, 3.5), ms = cue(P, 'manda', 0, 4.4);
  const a = sp(f, 2, fps), b = sp(f, fo - 3, fps), c = sp(f, ms - 3, fps);
  const endF = Math.round((P.scene.end - P.t0) * fps);
  const logo = lin(f, endF - 2, endF + 14);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 380, opacity: a * (1 - logo), transform: `translateY(${(1 - a) * 50}px)` }}>
        <div style={big(104)}>sua marca tem</div>
        <div style={big(104, GOLD)}>uma história?</div>
        <div style={{ ...serif(64, CREAM), marginTop: 40, opacity: b }}>a Insert ajuda a escolher</div>
        <div style={{ ...serif(64, GOLD), opacity: b }}>o formato certo.</div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 20, marginTop: 70, padding: '26px 44px', borderRadius: 60, background: RED, transform: `scale(${c})`, boxShadow: `0 0 50px ${RED}88` }}>
          <span style={big(58)}>manda uma mensagem</span><span style={big(58)}>→</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34, opacity: logo, transform: `scale(${1.1 - logo * 0.1})` }}>
        <Img src={staticFile('logo.png')} style={{ width: 620 }} />
        <div style={serif(64)}>Dê Play na sua <span style={{ color: GOLD }}>imaginação.</span></div>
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
    <div style={{ position: 'absolute', left: 50, right: 50, top: 1615, textAlign: 'center', opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
      {c.map((w, i) => {
        const on = t >= w.start - 0.03, now = on && t < w.end + 0.05;
        return <span key={i} style={{ display: 'inline-block', margin: '4px 7px', fontFamily: FONT, fontWeight: 800, fontSize: 62, letterSpacing: -1, lineHeight: 1.12,
          color: now ? GOLD : on ? CREAM : `${CREAM}55`, textShadow: '0 4px 20px #000' }}>{w.text}</span>;
      })}
    </div>
  );
}

const gcue = (scene, w) => { const x = scene.words.find((y) => norm(y.text).startsWith(norm(w))); return Math.round((x ? x.start : scene.start) * 30); };
export const DaIaALocacao = ({ scenes, voice, music }) => {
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
  // transição: tira de filme -> a cena nova entra pela direita com rastro
  const inK = idx === 0 ? 0 : interpolate(local, [0, 9], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) });
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  const endLogo = scenes[7] ? Math.round(scenes[7].end * fps) - 4 : 1e9;
  const proj = [0, 1, 2, 3, 4, 5, 5, 5][idx];
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 120% 70% at 50% 15%, ${BG2}, ${BG} 70%)` }}>
      <AbsoluteFill style={{ transform: `translateX(${inK * 1000}px) scale(${1 + local * 0.0001})`, filter: inK > 0.05 ? `blur(${inK * 10}px)` : undefined }}>
        <Sequence from={from} durationInFrames={durationInFrames} layout="none" key={idx}>
          <Scene {...P} />
        </Sequence>
      </AbsoluteFill>
      {/* perfurações de filme nas laterais */}
      {[0, 1].map((s) => (
        <div key={s} style={{ position: 'absolute', top: 0, bottom: 0, [s ? 'right' : 'left']: 14, width: 22, backgroundImage: `linear-gradient(${CREAM}22 50%, transparent 50%)`, backgroundSize: '22px 44px', backgroundPosition: `0 ${frame * 3}px`, opacity: 0.6 }} />
      ))}
      <div style={{ position: 'absolute', left: 70, right: 70, top: 170, display: 'flex', justifyContent: 'space-between', ...monoS(24, MUT, 5) }}>
        <span>insert · portfólio</span><span style={{ color: GOLD }}>{proj ? `${String(Math.min(proj, 6)).padStart(2, '0')} / 06` : '—'}</span>
      </div>
      {frame > endLogo ? null : <Caption scene={scenes[idx]} t={t} />}
      <AbsoluteFill style={{ pointerEvents: 'none', background: 'radial-gradient(ellipse at center, transparent 55%, #000b 100%)' }} />
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.08, backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' seed='${frame % 7}'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>")` }} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 4} name="swipe" volume={0.34} /> : null))}
      {scenes[0] ? <Sfx at={gcue(scenes[0], 'nao') - 2} name="impact" volume={0.45} /> : null}
      {scenes[0] ? <Sfx at={gcue(scenes[0], 'olha') - 4} name="whoosh" volume={0.3} /> : null}
      {scenes[5] ? <Sfx at={gcue(scenes[5], '2022') - 6} name="shutter" volume={0.4} /> : null}
      {scenes[6] ? ['ia', '3d', 'vinheta', 'camera'].map((w) => <Sfx key={w} at={gcue(scenes[6], w) - 3} name="pop" volume={0.3} />) : null}
      {scenes[7] ? <Sfx at={Math.round((scenes[7].end - 0.1) * fps)} name="ding" volume={0.4} /> : null}
      <AbsoluteFill style={{ background: BG, opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.12, 0.12, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
