// Composição sob medida para a INSERT (11/12): motion no estilo HUD escuro do vídeo "Estela AI" do sócio,
// com a marca da Insert (navy #030817, ciano #4FC8FF, Archivo, logo). Roteiro: video/custom/insert-hud/roteiro.txt.
// Cada fala tem um elemento que a prova e entra na palavra exata (tempo medido no áudio).
// Técnicas: texto palavra a palavra saindo do blur (claro fino + palavra-chave ciano forte), câmera 3D com chicote
// e motion blur na troca de cena, glitch RGB, esfera de pontos, contadores, painéis HUD finos e SFX em cada entrada.
// Props: { scenes: [{ narration, start, end, words: [{text,start,end}] }], voice, music, total }
import {
  AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, random,
} from 'remotion';
import { useFonts, Sfx, cueOf, norm } from './lib.jsx';

const BG = '#030817', SURF = '#0F1D38', MUTED = '#B4C1D1', LIGHT = '#F2F6FB', CY = '#4FC8FF', DEEP = '#0A1A3A';
const FONT = 'Archivo', MONO = 'IBM Plex Mono';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const W = 1080;

// ---------- utilitários ----------
const sp = (f, at, fps, cfg = { damping: 16, mass: 0.6 }) => spring({ frame: f - at, fps, config: cfg });
const lin = (f, a, b) => interpolate(f, [a, b], [0, 1], { ...cl, easing: ease });
/** entrada padrão: sai do blur, sobe um pouco */
const blurIn = (a, dy = 30) => ({ opacity: a, filter: a < 0.99 ? `blur(${(1 - a) * 14}px)` : undefined, transform: `translateY(${(1 - a) * dy}px)` });
const monoS = (size = 24, color = MUTED, ls = 5) => ({ fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: ls, color, whiteSpace: 'nowrap' });
const glow = (c = CY, r = 30) => `0 0 ${r}px ${c}66, 0 0 ${r * 2}px ${c}22`;

/** Painel HUD fino: borda ciano translúcida, cantos marcados, rótulo em mono. */
function Panel({ x, y, w, h, label, active = 1, children, style }) {
  const c = (pos) => <div style={{ position: 'absolute', width: 22, height: 22, ...pos }} />;
  const ln = `2px solid ${CY}`;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, background: `${SURF}cc`, border: `1.5px solid ${CY}${active > 0.5 ? '88' : '33'}`,
      borderRadius: 10, boxShadow: active > 0.5 ? `0 0 50px ${CY}33, inset 0 0 40px ${CY}10` : 'none', ...style }}>
      {c({ left: -2, top: -2, borderLeft: ln, borderTop: ln })}{c({ right: -2, top: -2, borderRight: ln, borderTop: ln })}
      {c({ left: -2, bottom: -2, borderLeft: ln, borderBottom: ln })}{c({ right: -2, bottom: -2, borderRight: ln, borderBottom: ln })}
      {label ? <div style={{ position: 'absolute', left: 22, top: 16, ...monoS(20, CY, 5) }}>{label}</div> : null}
      {children}
    </div>
  );
}

/** Esfera de pontos girando (a "ideia"). frozen = para de girar; pulse = respiração. */
function DotSphere({ r = 220, frame, frozen = false, n = 320, bright = 1, jitter = 0 }) {
  const rot = (frozen ? 0 : frame) * 0.018 + 0.6;
  const pts = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, rr = Math.sqrt(1 - y * y), th = g * i;
    let x = Math.cos(th) * rr, z = Math.sin(th) * rr;
    const x2 = x * Math.cos(rot) - z * Math.sin(rot), z2 = x * Math.sin(rot) + z * Math.cos(rot);
    const tilt = 0.35, y2 = y * Math.cos(tilt) - z2 * Math.sin(tilt), z3 = y * Math.sin(tilt) + z2 * Math.cos(tilt);
    pts.push([x2, y2, z3, i]);
  }
  const pulse = 1 + Math.sin(frame / 9) * 0.025;
  return (
    <svg width={r * 2.4} height={r * 2.4} viewBox={`${-r * 1.2} ${-r * 1.2} ${r * 2.4} ${r * 2.4}`} style={{ overflow: 'visible' }}>
      <defs><radialGradient id="core"><stop offset="0%" stopColor={CY} stopOpacity={0.35 * bright} /><stop offset="100%" stopColor={CY} stopOpacity="0" /></radialGradient></defs>
      <circle r={r * 0.9} fill="url(#core)" />
      {pts.map(([x, y, z, i]) => {
        const jx = jitter ? (random(`j${i}-${Math.floor(frame / 2)}`) - 0.5) * jitter : 0;
        return <circle key={i} cx={x * r * pulse + jx} cy={y * r * pulse} r={1.6 + (z + 1) * 1.6} fill={z > 0 ? CY : LIGHT} opacity={(0.18 + (z + 1) * 0.38) * bright} />;
      })}
      <ellipse rx={r * 1.12} ry={r * 0.3} fill="none" stroke={CY} strokeOpacity={0.35 * bright} strokeWidth="1.5" strokeDasharray="6 10" transform={`rotate(${-12 + (frozen ? 0 : frame * 0.2)})`} />
    </svg>
  );
}

/** Quadro de filme abstrato (céu, horizonte iluminado, montanhas, tarjas de cinema). */
function FilmFrame({ w, h, frame, letterbox = true, label = 'CENA 01 · TAKE 03' }) {
  const lb = letterbox ? h * 0.11 : 0;
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: 8, overflow: 'hidden', border: `1.5px solid ${CY}66`, boxShadow: `0 0 60px ${CY}33` }}>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, #050C22 0%, #0E2652 46%, #2A5C8F 63%, #0A1530 64%, #040914 100%)` }} />
      <div style={{ position: 'absolute', left: '50%', top: '63%', width: w * 0.9, height: w * 0.9, marginLeft: -w * 0.45, marginTop: -w * 0.45, borderRadius: '50%',
        background: `radial-gradient(circle, ${CY}aa 0%, ${CY}33 12%, transparent 45%)`, transform: `scale(${1 + Math.sin(frame / 20) * 0.04})` }} />
      <svg width={w} height={h} viewBox="0 0 100 60" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
        <path d={`M0 42 L14 33 L24 38 L38 26 L50 35 L62 29 L74 37 L86 30 L100 38 L100 60 L0 60 Z`} fill="#06102A" transform={`translate(${-(frame * 0.04) % 4} 0)`} />
        <path d="M0 48 L20 41 L36 46 L55 40 L72 47 L88 42 L100 46 L100 60 L0 60 Z" fill="#030817" />
        <line x1="0" y1="38.2" x2="100" y2="38.2" stroke={CY} strokeOpacity="0.5" strokeWidth="0.25" />
      </svg>
      {letterbox ? <><div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: lb, background: '#000' }} /><div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: lb, background: '#000' }} /></> : null}
      <div style={{ position: 'absolute', left: 18, top: lb + 12, ...monoS(16, LIGHT, 3), opacity: 0.85 }}>{label}</div>
      <div style={{ position: 'absolute', right: 18, top: lb + 12, ...monoS(16, CY, 3), display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 10, height: 10, borderRadius: 5, background: CY, opacity: Math.floor(frame / 12) % 2 ? 0.3 : 1 }} />REC
      </div>
      {/* granulação */}
      <div style={{ position: 'absolute', inset: 0, opacity: 0.12, backgroundImage: 'radial-gradient(#fff 0.8px, transparent 1px)', backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px` }} />
    </div>
  );
}

const PlayIcon = ({ s = 60, c = LIGHT }) => <svg width={s} height={s} viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill={c} /></svg>;
const CheckIcon = ({ s = 30, c = CY }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>;
const Icon = ({ k, s = 40, c = CY }) => {
  const p = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: c, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (k === 'team') return <svg {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3 20a6 6 0 0 1 12 0" /><circle cx="17" cy="9" r="2.4" /><path d="M16 14.2a5 5 0 0 1 5.5 5.8" /></svg>;
  if (k === 'pin') return <svg {...p}><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.6" /></svg>;
  if (k === 'cash') return <svg {...p}><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9v6M18 9v6" /></svg>;
  if (k === 'cal') return <svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
  if (k === 'mic') return <svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
  if (k === 'img') return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="9.5" r="1.8" /><path d="M3 17l5-5 4 4 3-3 6 6" /></svg>;
  if (k === 'bulb') return <svg {...p}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" /></svg>;
  if (k === 'send') return <svg {...p}><path d="M4 12l16-8-6 16-3-6.5z" /></svg>;
  return null;
};

// ---------- cenas ----------

// 1. "Toda marca quer um filme com cara de cinema. O problema é o set: equipe, locação, diárias, semanas de produção e um orçamento que nem sempre cabe."
function S1({ scene, fps }) {
  const f = useCurrentFrame();
  const cFilme = cueOf(scene, fps, 'filme', 0, 0.6), cCine = cueOf(scene, fps, 'cinema', 0, 1.4), cSet = cueOf(scene, fps, 'set', 0, 3);
  const rows = [['EQUIPE', 'team', cueOf(scene, fps, 'equipe', 0, 3.4)], ['LOCAÇÃO', 'pin', cueOf(scene, fps, 'loca', 0, 4)], ['DIÁRIAS', 'cash', cueOf(scene, fps, 'diaria', 0, 4.6)], ['SEMANAS DE PRODUÇÃO', 'cal', cueOf(scene, fps, 'semanas', 0, 5.2)]];
  const cOrc = cueOf(scene, fps, 'orcamento', 0, 6.4), cCabe = cueOf(scene, fps, 'cabe', 0, 7.4);
  const a = sp(f, cFilme - 4, fps), flare = interpolate(f, [cCine, cCine + 18], [-0.3, 1.3], cl);
  const out = lin(f, cSet - 4, cSet + 6);
  const days = Math.round(interpolate(f, [rows[3][2], rows[3][2] + 40], [1, 45], { ...cl, easing: Easing.out(Easing.cubic) }));
  const orc = interpolate(f, [cOrc, cCabe + 6], [0, 1.22], { ...cl, easing: Easing.out(Easing.cubic) });
  const over = orc > 1;
  return (
    <AbsoluteFill>
      {/* parte A: o filme que a marca quer */}
      <div style={{ position: 'absolute', left: 120, top: 380, opacity: a * (1 - out), filter: `blur(${(1 - a) * 18 + out * 20}px)`, transform: `scale(${0.86 + a * 0.14 - out * 0.15})` }}>
        <FilmFrame w={840} h={472} frame={f} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: 840, height: 472, overflow: 'hidden', borderRadius: 8 }}><div style={{ position: 'absolute', top: 0, bottom: 0, width: 180, left: `${flare * 100}%`, background: `linear-gradient(90deg, transparent, ${LIGHT}55, transparent)`, transform: 'skewX(-18deg)', mixBlendMode: 'screen' }} /></div>
        <div style={{ position: 'absolute', left: 0, top: 500, ...monoS(22, MUTED, 6), opacity: lin(f, cCine, cCine + 10) }}>REFERÊNCIA // PADRÃO CINEMA</div>
      </div>
      {/* parte B: o custo do set */}
      {f >= cSet - 6 ? (
        <Panel x={110} y={320} w={860} h={700} label="PRODUÇÃO TRADICIONAL" style={{ ...blurIn(sp(f, cSet - 4, fps), 40) }}>
          {rows.map(([t, k, c], i) => {
            const r = sp(f, c - 3, fps);
            return (
              <div key={t} style={{ position: 'absolute', left: 40, right: 40, top: 80 + i * 118, height: 96, display: 'flex', alignItems: 'center', gap: 26, borderBottom: `1px solid ${CY}22`, ...blurIn(r, 0), transform: `translateX(${(1 - r) * -60}px)` }}>
                <div style={{ width: 70, height: 70, borderRadius: 10, border: `1.5px solid ${CY}66`, display: 'grid', placeItems: 'center' }}><Icon k={k} s={40} /></div>
                <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 40, color: LIGHT, letterSpacing: 1 }}>{t}</div>
                <div style={{ marginLeft: 'auto', ...monoS(22, CY, 3) }}>{k === 'cal' ? `DIA ${String(days).padStart(2, '0')}` : k === 'cash' ? 'R$ ••••••' : 'NECESSÁRIO'}</div>
              </div>
            );
          })}
          {/* orçamento estourando o limite */}
          <div style={{ position: 'absolute', left: 40, right: 40, top: 600, opacity: lin(f, cOrc - 3, cOrc + 6) }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', ...monoS(20, over ? LIGHT : MUTED, 4) }}><span>ORÇAMENTO</span><span style={{ color: over ? CY : MUTED }}>{over ? 'ACIMA DO LIMITE' : `${Math.round(orc * 100)}%`}</span></div>
            <div style={{ position: 'relative', marginTop: 14, height: 18, borderRadius: 9, background: `${CY}18`, border: `1px solid ${CY}44` }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.min(orc, 1.22) / 1.22 * 100}%`, borderRadius: 9, background: `linear-gradient(90deg, ${CY}88, ${CY})`, boxShadow: glow(CY, 14),
                transform: over ? `translateX(${(random(`o${f}`) - 0.5) * 8}px)` : undefined }} />
              <div style={{ position: 'absolute', left: `${100 / 1.22}%`, top: -12, bottom: -12, width: 3, background: LIGHT }} />
            </div>
          </div>
        </Panel>
      ) : null}
      <Sfx at={cFilme - 4} name="shutter" volume={0.4} />
      <Sfx at={cSet - 4} name="swipe" volume={0.4} />
      {rows.map(([t, , c]) => <Sfx key={t} at={c - 3} name="tick" volume={0.5} />)}
      <Sfx at={cOrc} name="riser" volume={0.25} />
      <Sfx at={cCabe} name="glitch" volume={0.3} />
    </AbsoluteFill>
  );
}

// 2. "E enquanto isso, a ideia fica parada na sua cabeça, esperando um momento que nunca chega."
function S2({ scene, fps }) {
  const f = useCurrentFrame();
  const cIdeia = cueOf(scene, fps, 'ideia', 0, 1), cParada = cueOf(scene, fps, 'parada', 0, 1.6), cEsp = cueOf(scene, fps, 'esperando', 0, 3), cNunca = cueOf(scene, fps, 'nunca', 0, 4.2);
  const a = 0.35 + 0.65 * sp(f, cIdeia - 6, fps, { damping: 20, mass: 1 });
  const frozen = f >= cParada;
  const jit = f >= cParada && f < cParada + 8 ? 18 : 0;
  const wait = Math.floor(interpolate(f, [cEsp, cEsp + 70], [0, 999], cl));
  const blink = Math.floor(f / 10) % 2;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center', ...monoS(26, CY, 8), ...blurIn(a) }}>IDEIA // {frozen ? 'AGUARDANDO' : 'CARREGANDO'}</div>
      <div style={{ position: 'absolute', left: W / 2 - 264, top: 330, opacity: a, transform: `scale(${0.7 + a * 0.3})` }}>
        <DotSphere r={220} frame={f} frozen={frozen} bright={frozen ? 0.55 : 1} jitter={jit} />
      </div>
      <div style={{ position: 'absolute', left: 190, right: 190, top: 930, opacity: lin(f, cParada - 3, cParada + 6) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', ...monoS(22, MUTED, 4) }}><span>PROGRESSO</span><span style={{ color: CY, opacity: blink ? 0.35 : 1 }}>0%</span></div>
        <div style={{ marginTop: 12, height: 14, borderRadius: 7, border: `1px solid ${CY}55`, background: `${CY}10` }}><div style={{ width: 10, height: '100%', borderRadius: 7, background: CY, opacity: blink ? 0.3 : 1 }} /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1020, textAlign: 'center', ...monoS(22, MUTED, 5), opacity: lin(f, cEsp - 2, cEsp + 8) }}>
        EM ESPERA <span style={{ color: f >= cNunca ? CY : LIGHT }}>{String(wait).padStart(3, '0')} DIAS</span>
      </div>
      <Sfx at={cIdeia - 6} name="riser" volume={0.2} />
      <Sfx at={cParada} name="glitch" volume={0.45} />
      <Sfx at={cEsp} name="tick" volume={0.4} />
    </AbsoluteFill>
  );
}

// 3. "Agora imagina pegar essa ideia, um áudio ou uma simples referência, e transformar num filme pronto pra postar."
function S3({ scene, fps }) {
  const f = useCurrentFrame();
  const chips = [['IDEIA', 'bulb', cueOf(scene, fps, 'ideia', 0, 1)], ['ÁUDIO', 'mic', cueOf(scene, fps, 'audio', 0, 1.6)], ['REFERÊNCIA', 'img', cueOf(scene, fps, 'referencia', 0, 2.6)]];
  const cTr = cueOf(scene, fps, 'transformar', 0, 3.4), cFilme = cueOf(scene, fps, 'filme', 0, 4), cPronto = cueOf(scene, fps, 'pronto', 0, 4.4), cPost = cueOf(scene, fps, 'postar', 0, 5);
  const merge = lin(f, cTr, cTr + 14);
  const film = sp(f, cFilme - 4, fps);
  const pct = Math.round(interpolate(f, [cFilme - 4, cPronto + 4], [0, 100], cl));
  const done = f >= cPronto + 4;
  return (
    <AbsoluteFill>
      {chips.map(([t, k, c], i) => {
        const a = sp(f, c - 3, fps);
        const x0 = 90 + i * 310, y0 = 320;
        const x = x0 + (W / 2 - 140 - x0) * merge, y = y0 + (640 - y0) * merge;
        return (
          <div key={t} style={{ position: 'absolute', left: x, top: y, width: 280, height: 110, borderRadius: 14, background: `${SURF}ee`, border: `1.5px solid ${CY}77`,
            display: 'flex', alignItems: 'center', gap: 16, padding: '0 24px', boxSizing: 'border-box', boxShadow: glow(CY, 18), ...blurIn(a), opacity: a * (1 - merge), transform: `scale(${0.8 + a * 0.2 - merge * 0.5})` }}>
            <Icon k={k} s={44} />
            <div style={{ ...monoS(22, LIGHT, 3) }}>{t}</div>
          </div>
        );
      })}
      {/* moldura vazia esperando a entrada (vira o filme) */}
      <div style={{ position: 'absolute', left: W / 2 - 170, top: 450, width: 340, height: 604, borderRadius: 8, border: `2px dashed ${CY}55`, opacity: (1 - lin(f, cFilme - 6, cFilme)) * lin(f, 0, 10),
        display: 'grid', placeItems: 'center' }}><div style={{ ...monoS(18, `${CY}99`, 4), opacity: Math.floor(f / 12) % 2 ? 0.4 : 1 }}>AGUARDANDO ENTRADA</div></div>
      {/* linhas convergindo */}
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0, opacity: lin(f, cTr - 6, cTr) * (1 - merge) }}>
        {[0, 1, 2].map((i) => <line key={i} x1={230 + i * 310} y1={430} x2={W / 2} y2={600} stroke={CY} strokeWidth="2" strokeDasharray="8 8" strokeDashoffset={-f * 2} />)}
      </svg>
      {f >= cFilme - 6 ? (
        <div style={{ position: 'absolute', left: W / 2 - 170, top: 450, width: 340, ...blurIn(film, 50), transform: `scale(${0.6 + film * 0.4})` }}>
          <FilmFrame w={340} h={604} frame={f} letterbox={false} label="FILME_FINAL.MP4" />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 260, display: 'grid', placeItems: 'center', opacity: done ? 1 : 0, transform: `scale(${done ? sp(f, cPronto + 4, fps) : 0})` }}>
            <div style={{ width: 110, height: 110, borderRadius: 55, background: `${CY}33`, border: `2px solid ${CY}`, display: 'grid', placeItems: 'center', boxShadow: glow(CY, 30) }}><PlayIcon s={56} /></div>
          </div>
          <div style={{ position: 'absolute', left: -60, right: -60, top: 630, textAlign: 'center', ...monoS(22, done ? CY : MUTED, 5) }}>
            {done ? (f >= cPost - 2 ? 'PRONTO PRA POSTAR ✓' : 'RENDER 100%') : `RENDERIZANDO ${pct}%`}
          </div>
        </div>
      ) : null}
      {chips.map(([t, , c]) => <Sfx key={t} at={c - 3} name="pop" volume={0.45} />)}
      <Sfx at={cTr} name="whoosh" volume={0.4} />
      <Sfx at={cPronto + 4} name="ding" volume={0.35} />
    </AbsoluteFill>
  );
}

// 4. "Conheça a INSERT, produtora audiovisual com inteligência artificial."
function S4({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cIns = cueOf(scene, fps, 'insert', 0, 0.6), cProd = cueOf(scene, fps, 'produtora', 0, 1.2);
  const ring = sp(f, 0, fps, { damping: 22, mass: 1 });
  const logo = lin(f, cIns - 3, cIns + 12);
  const flash = interpolate(f, [cIns - 2, cIns + 1, cIns + 10], [0, 0.55, 0], cl);
  const label = 'PRODUTORA AUDIOVISUAL // IA GENERATIVA';
  const typed = Math.round(interpolate(f, [cProd, cProd + 30], [0, label.length], cl));
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: W / 2 - 400, top: 330, width: 800, height: 800, opacity: ring, transform: `scale(${0.7 + ring * 0.3})` }}>
        <svg width="800" height="800" viewBox="-400 -400 800 800">
          <circle r="380" fill="none" stroke={CY} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="14 18" transform={`rotate(${f * 0.4})`} />
          <circle r="330" fill="none" stroke={CY} strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 9" transform={`rotate(${-f * 0.6})`} />
          <circle r="300" fill="none" stroke={CY} strokeOpacity="0.8" strokeWidth="3" strokeDasharray={`${logo * 1885} 1885`} transform="rotate(-90)" />
          {Array.from({ length: 48 }, (_, i) => <line key={i} x1="0" y1={-392} x2="0" y2={i % 4 ? -384 : -372} stroke={CY} strokeOpacity="0.5" strokeWidth="2" transform={`rotate(${i * 7.5 + f * 0.1})`} />)}
        </svg>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 700, height: 2, background: `linear-gradient(90deg, transparent, ${CY}, transparent)`, opacity: flash * 1.6 }} />
      <div style={{ position: 'absolute', left: W / 2 - 330, top: 690, width: 660, opacity: logo, filter: `blur(${(1 - logo) * 18}px) drop-shadow(0 0 ${20 + flash * 60}px ${CY}88)`,
        clipPath: `inset(0 ${(1 - logo) * 50}% 0 ${(1 - logo) * 50}%)`, transform: `scale(${1.15 - logo * 0.15})` }}>
        <Img src={staticFile('logo.png')} style={{ width: 660 }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 800, textAlign: 'center', ...monoS(22, LIGHT, 6) }}>
        {label.slice(0, typed)}<span style={{ opacity: f >= cProd && typed < label.length && Math.floor(f / 6) % 2 ? 1 : 0, color: CY }}>▌</span>
      </div>
      <AbsoluteFill style={{ background: CY, opacity: flash * 0.18, pointerEvents: 'none' }} />
      <Sfx at={cIns - 3} name="impact" volume={0.6} />
      <Sfx at={cProd} name="type" volume={0.3} />
      <Sfx at={cProd + 10} name="type" volume={0.25} />
      <Sfx at={cProd + 20} name="type" volume={0.25} />
    </AbsoluteFill>
  );
}

// 5. "A gente escreve o roteiro, cria os personagens, gera cada cena com IA e finaliza com edição de cinema."
function S5({ scene, fps }) {
  const f = useCurrentFrame();
  const steps = [['01', 'ROTEIRO', cueOf(scene, fps, 'roteiro', 0, 0.8)], ['02', 'PERSONAGENS', cueOf(scene, fps, 'personagens', 0, 1.8)], ['03', 'CENAS', cueOf(scene, fps, 'cena', 0, 2.8)], ['04', 'EDIÇÃO', cueOf(scene, fps, 'edicao', 0, 4.2)]];
  const cur = steps.reduce((k, s, i) => (f >= s[2] - 3 ? i : k), -1);
  const cell = (i) => ({ x: 110 + (i % 2) * 440, y: 300 + Math.floor(i / 2) * 400 });
  const preview = (i, on) => {
    const lf = f - steps[i][2];
    if (i === 0) return (
      <div style={{ position: 'absolute', left: 30, right: 30, top: 80 }}>
        {[0.95, 0.8, 0.9, 0.55, 0.85].map((w, k) => <div key={k} style={{ height: 12, borderRadius: 6, marginBottom: 18, background: k === 0 ? CY : `${LIGHT}aa`, width: `${w * 100 * interpolate(lf, [k * 4, k * 4 + 10], [0, 1], cl)}%` }} />)}
        <div style={{ ...monoS(16, CY, 3), marginTop: 6 }}>CENA 1 — EXT. CIDADE — NOITE</div>
      </div>
    );
    if (i === 1) return (
      <svg width="380" height="220" viewBox="0 0 380 220" style={{ position: 'absolute', left: 10, top: 70 }}>
        {[0, 1, 2].map((k) => {
          const x = 90 + k * 100, s = k === 1 ? 1.15 : 0.9;
          return (
            <g key={k} transform={`translate(${x} 120) scale(${s})`} opacity={k === 1 ? 1 : 0.55}>
              <circle cy="-40" r="26" fill="none" stroke={CY} strokeWidth="2" />
              <ellipse cy="-40" rx="26" ry="9" fill="none" stroke={CY} strokeOpacity="0.5" strokeWidth="1" />
              <path d="M-40 50 Q-40 0 0 -6 Q40 0 40 50" fill="none" stroke={CY} strokeWidth="2" />
            </g>
          );
        })}
        <rect x="0" y={30 + ((lf * 4) % 170)} width="380" height="3" fill={CY} opacity={on ? 0.6 : 0} />
      </svg>
    );
    if (i === 2) return <div style={{ position: 'absolute', left: 30, top: 80 }}><FilmFrame w={340} h={190} frame={f} label="CENA 07" /></div>;
    return (
      <div style={{ position: 'absolute', left: 30, right: 30, top: 86 }}>
        {[[0, 0.55, CY], [0.15, 0.95, `${LIGHT}99`], [0.05, 0.7, `${CY}77`], [0.3, 0.9, `${LIGHT}55`]].map(([s, e, c], k) => (
          <div key={k} style={{ position: 'relative', height: 26, marginBottom: 12, borderRadius: 4, background: `${CY}10` }}>
            <div style={{ position: 'absolute', left: `${s * 100}%`, width: `${(e - s) * 100}%`, top: 3, bottom: 3, borderRadius: 4, background: c }} />
          </div>
        ))}
        <div style={{ position: 'absolute', top: -10, bottom: -10, width: 3, background: LIGHT, left: `${interpolate(lf, [0, 60], [5, 92], cl)}%`, boxShadow: glow(LIGHT, 8) }} />
      </div>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={W} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {[[0, 1], [1, 2], [2, 3]].map(([a, b], k) => {
          const A = cell(a), B = cell(b), on = lin(f, steps[b][2] - 6, steps[b][2] + 4);
          return <line key={k} x1={A.x + 200} y1={A.y + 170} x2={A.x + 200 + (B.x - A.x) * on} y2={A.y + 170 + (B.y - A.y) * on} stroke={CY} strokeWidth="2" strokeDasharray="6 8" opacity={0.7} />;
        })}
      </svg>
      {steps.map(([n, t, c], i) => {
        const a = sp(f, c - 4, fps), on = i === cur, P = cell(i);
        return (
          <div key={n} style={{ position: 'absolute', left: P.x, top: P.y, opacity: f >= c - 4 ? (on ? 1 : 0.55) * (0.3 + 0.7 * a) : 0.3 * sp(f, i * 3, fps), transform: `scale(${on ? 1 : 0.95})` }}>
            <Panel x={0} y={0} w={400} h={340} label={`${n} // ${t}`} active={on ? 1 : 0}>
              {f >= c - 4 ? preview(i, on) : null}
            </Panel>
          </div>
        );
      })}
      {steps.map(([n, , c]) => <Sfx key={n} at={c - 4} name="tick" volume={0.55} />)}
    </AbsoluteFill>
  );
}

// 6. "Hiper-realismo, animação 2D ou 3D. No estilo que a sua marca pede, no formato certo pra cada tela."
function S6({ scene, fps }) {
  const f = useCurrentFrame();
  const cH = cueOf(scene, fps, 'hiper', 0, 0.1), c2 = cueOf(scene, fps, '2d', 0, 1), c3 = cueOf(scene, fps, '3d', 0, 1.4), cEst = cueOf(scene, fps, 'estilo', 0, 2.2);
  const cForm = cueOf(scene, fps, 'formato', 0, 3.6), cTela = cueOf(scene, fps, 'tela', 0, 4.6);
  const out = lin(f, cForm - 8, cForm);
  const cards = [['HIPER-REALISMO', cH], ['2D', c2], ['3D', c3]];
  const art = (i) => {
    if (i === 0) return (
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, #1B2340 0%, #6B4A6E 30%, #E58A55 52%, #FFD39A 58%, #3B2A35 60%, #120E16 100%)' }}>
        <div style={{ position: 'absolute', left: '50%', top: '57%', width: 70, height: 70, marginLeft: -35, marginTop: -35, borderRadius: '50%', background: '#FFF1CF', boxShadow: '0 0 60px 30px #FFB46A88' }} />
        <svg viewBox="0 0 100 140" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path d="M0 84 L18 74 L30 79 L46 68 L60 77 L76 70 L100 80 V140 H0Z" fill="#5A3B4A" opacity="0.7" />
          <path d="M0 92 L22 84 L40 90 L62 82 L80 89 L100 85 V140 H0Z" fill="#2A1B26" />
          <path d="M0 104 Q50 96 100 104 V140 H0Z" fill="#110B12" />
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 50, background: 'linear-gradient(transparent, #FFD7A633, transparent)', filter: 'blur(6px)' }} />
        {[[18, 22, 16], [78, 14, 10], [70, 40, 7]].map(([x, y, r], k) => <div key={k} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: r * 2, height: r * 2, borderRadius: '50%', border: '1px solid #FFE3B866', background: '#FFE3B822', filter: 'blur(1px)' }} />)}
        <div style={{ position: 'absolute', inset: 0, opacity: 0.18, backgroundImage: 'radial-gradient(#fff 0.7px, transparent 1px)', backgroundSize: '3px 3px', backgroundPosition: `${(f * 5) % 3}px ${(f * 2) % 3}px` }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 55%, transparent 50%, #000a 100%)' }} />
      </div>
    );
    if (i === 1) return (
      <svg viewBox="0 0 100 140" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} preserveAspectRatio="none">
        <rect width="100" height="140" fill="#123B7A" /><circle cx="70" cy="40" r={14 + Math.sin(f / 10)} fill="#FFD166" />
        <path d="M0 95 Q25 70 50 92 T100 85 V140 H0Z" fill={CY} /><path d="M0 110 Q30 95 60 112 T100 105 V140 H0Z" fill="#0B2552" />
      </svg>
    );
    const r = f * 0.03, pts = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([x, y, z]) => {
      const x1 = x * Math.cos(r) - z * Math.sin(r), z1 = x * Math.sin(r) + z * Math.cos(r);
      const y1 = y * Math.cos(0.5) - z1 * Math.sin(0.5);
      return [50 + x1 * 22, 70 + y1 * 22];
    });
    const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    return (
      <svg viewBox="0 0 100 140" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <rect width="100" height="140" fill="#06122B" />
        {E.map(([a, b], k) => <line key={k} x1={pts[a][0]} y1={pts[a][1]} x2={pts[b][0]} y2={pts[b][1]} stroke={CY} strokeWidth="1.2" />)}
        {pts.map(([x, y], k) => <circle key={k} cx={x} cy={y} r="1.6" fill={LIGHT} />)}
      </svg>
    );
  };
  const frames = [['9:16', 200, 356, cForm], ['1:1', 290, 290, cForm + 6], ['16:9', 400, 225, cTela - 4]];
  return (
    <AbsoluteFill>
      {cards.map(([t, c], i) => {
        const a = sp(f, c - 4, fps), rot = (i - 1) * 7 * a, active = f >= cEst ? 1 : (i === cards.reduce((k, x, j) => (f >= x[1] - 4 ? j : k), 0) ? 1 : 0.6);
        return (
          <div key={t} style={{ position: 'absolute', left: W / 2 - 150 + (i - 1) * 290, top: 360 + Math.abs(i - 1) * 30, width: 300, height: 440, borderRadius: 14, overflow: 'hidden',
            border: `1.5px solid ${CY}${active === 1 ? 'cc' : '44'}`, boxShadow: active === 1 ? glow(CY, 24) : 'none',
            ...blurIn(a, 60), opacity: a * (1 - out) * (0.5 + active * 0.5), transform: `translateY(${(1 - a) * 80 - out * 60}px) rotate(${rot}deg) scale(${0.9 + a * 0.1})` }}>
            {art(i)}
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 18px', background: `linear-gradient(transparent, ${BG}ee)`, ...monoS(18, LIGHT, 4) }}>{t}</div>
          </div>
        );
      })}
      {f >= cForm - 8 ? (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center', ...monoS(24, CY, 8), opacity: lin(f, cForm - 4, cForm + 6) }}>SAÍDA // MULTIFORMATO</div>
          <div style={{ position: 'absolute', left: 60, right: 60, top: 470, height: 520, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 34 }}>
            {frames.map(([t, w, h, c]) => {
              const a = sp(f, c - 3, fps, { damping: 12, mass: 0.6 });
              return (
                <div key={t} style={{ ...blurIn(a, 50), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                  <div style={{ position: 'relative', width: w * (0.7 + a * 0.3), height: h * (0.7 + a * 0.3), borderRadius: 10, overflow: 'hidden', border: `2px solid ${CY}`, boxShadow: glow(CY, 20) }}>
                    <FilmFrame w={w * (0.7 + a * 0.3)} h={h * (0.7 + a * 0.3)} frame={f} letterbox={false} label="" />
                  </div>
                  <div style={{ ...monoS(24, LIGHT, 4) }}>{t}</div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
      {cards.map(([t, c]) => <Sfx key={t} at={c - 4} name="swipe" volume={0.45} />)}
      {frames.map(([t, , , c]) => <Sfx key={t} at={c - 3} name="pop" volume={0.4} />)}
    </AbsoluteFill>
  );
}

// 7. "Foi assim que produzimos para a Yamaha, a Granix, a Casa Publicadora Brasileira e até para a Conferência Geral da Igreja Adventista, nos Estados Unidos."
function S7({ scene, fps }) {
  const f = useCurrentFrame();
  const rows = [['YAMAHA', cueOf(scene, fps, 'yamaha', 0, 1.4)], ['GRANIX', cueOf(scene, fps, 'granix', 0, 2)], ['CASA PUBLICADORA BRASILEIRA', cueOf(scene, fps, 'casa', 0, 2.6)], ['CONFERÊNCIA GERAL DA IGREJA ADVENTISTA', cueOf(scene, fps, 'conferencia', 0, 4)]];
  const cEUA = cueOf(scene, fps, 'estados', 0, 6), cProd = cueOf(scene, fps, 'produzimos', 0, 0.4);
  const arc = lin(f, cEUA - 6, cEUA + 16);
  const panel = sp(f, cProd - 4, fps);
  return (
    <AbsoluteFill>
      <Panel x={90} y={300} w={900} h={560} label="PROJETOS // ENTREGUES" style={{ ...blurIn(panel, 40) }}>
        {rows.map(([t, c], i) => {
          const a = sp(f, c - 3, fps), typed = Math.round(interpolate(f, [c - 3, c + 10], [0, t.length], cl)), ok = sp(f, c + 10, fps);
          return (
            <div key={t} style={{ position: 'absolute', left: 30, right: 30, top: 74 + i * 118, height: 100, display: 'flex', alignItems: 'center', gap: 20, borderBottom: `1px solid ${CY}22`, opacity: f >= c - 3 ? a : 0.12 }}>
              <div style={{ ...monoS(20, CY, 2), width: 44 }}>{String(i + 1).padStart(2, '0')}</div>
              <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: t.length > 30 ? 30 : 40, color: LIGHT, flex: 1, lineHeight: 1.1, letterSpacing: 0.5 }}>{t.slice(0, typed)}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, ...monoS(18, CY, 3), opacity: ok, transform: `scale(${0.6 + ok * 0.4})` }}><CheckIcon s={26} />ENTREGUE</div>
            </div>
          );
        })}
      </Panel>
      {/* Brasil -> Estados Unidos */}
      <div style={{ position: 'absolute', left: 90, top: 900, width: 900, height: 200, opacity: lin(f, cEUA - 8, cEUA) }}>
        <svg width="900" height="200" viewBox="0 0 900 200">
          <path d="M150 160 Q450 -40 750 120" fill="none" stroke={`${CY}33`} strokeWidth="2" strokeDasharray="4 8" />
          <path d="M150 160 Q450 -40 750 120" fill="none" stroke={CY} strokeWidth="3" strokeDasharray={`${arc * 760} 760`} style={{ filter: `drop-shadow(0 0 8px ${CY})` }} />
          <circle cx="150" cy="160" r="9" fill={CY} /><circle cx="150" cy="160" r={14 + (f % 30) / 2} fill="none" stroke={CY} strokeOpacity={1 - (f % 30) / 30} />
          <circle cx="750" cy="120" r={9 * arc} fill={LIGHT} /><circle cx="750" cy="120" r={(14 + (f % 30) / 2) * arc} fill="none" stroke={LIGHT} strokeOpacity={(1 - (f % 30) / 30) * arc} />
        </svg>
        <div style={{ position: 'absolute', left: 110, top: 182, ...monoS(20, CY, 4) }}>BRASIL</div>
        <div style={{ position: 'absolute', left: 660, top: 142, ...monoS(20, LIGHT, 4), opacity: arc }}>EUA</div>
      </div>
      {rows.map(([t, c]) => <Sfx key={t} at={c - 3} name="type" volume={0.35} />)}
      {rows.map(([t, c]) => <Sfx key={`k${t}`} at={c + 10} name="tick" volume={0.4} />)}
      <Sfx at={cEUA - 6} name="whoosh" volume={0.45} />
    </AbsoluteFill>
  );
}

// 8. "Sem depender de set, sem semanas de espera. Só a sua ideia virando filme, com a qualidade que a sua marca merece."
function S8({ scene, fps }) {
  const f = useCurrentFrame();
  const cSet = cueOf(scene, fps, 'set', 0, 0.8), cSem = cueOf(scene, fps, 'semanas', 0, 1.4), cIdeia = cueOf(scene, fps, 'ideia', 0, 2.6), cFilme = cueOf(scene, fps, 'filme', 0, 3.4), cQual = cueOf(scene, fps, 'qualidade', 0, 4.2);
  const chips = [['SET DE FILMAGEM', cSet], ['SEMANAS DE ESPERA', cSem]];
  const pct = interpolate(f, [cIdeia, cFilme + 6], [0, 1], { ...cl, easing: Easing.inOut(Easing.cubic) });
  const sph = sp(f, cIdeia - 6, fps);
  const film = lin(f, cFilme, cFilme + 10);
  const q = sp(f, cQual - 3, fps);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 300, display: 'flex', gap: 30, justifyContent: 'center' }}>
        {chips.map(([t, c]) => {
          const a = sp(f, chips[0][1] === c ? 0 : 4, fps), s = lin(f, c + 2, c + 10);
          return (
            <div key={t} style={{ position: 'relative', padding: '22px 26px', borderRadius: 12, border: `1.5px solid ${MUTED}66`, background: `${SURF}cc`, ...monoS(22, s > 0.5 ? `${MUTED}88` : LIGHT, 3), ...blurIn(a) }}>
              {t}
              <div style={{ position: 'absolute', left: 14, right: 14, top: '50%', height: 3, background: CY, boxShadow: glow(CY, 10), transform: `scaleX(${s})`, transformOrigin: 'left' }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: W / 2 - 220, top: 430, width: 440, height: 440, opacity: sph, transform: `scale(${0.7 + sph * 0.3})` }}>
        <div style={{ position: 'absolute', left: -44, top: -44, opacity: 1 - film, filter: `blur(${film * 10}px)` }}><DotSphere r={220} frame={f} bright={0.6 + pct * 0.6} /></div>
        <div style={{ position: 'absolute', left: 20, top: 20, opacity: film, transform: `scale(${0.6 + film * 0.4})` }}>
          <div style={{ width: 400, height: 400, borderRadius: 200, overflow: 'hidden', border: `2px solid ${CY}`, boxShadow: glow(CY, 40) }}>
            <FilmFrame w={400} h={400} frame={f} letterbox={false} label="" />
          </div>
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><PlayIcon s={90} /></div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 190, right: 190, top: 930, opacity: lin(f, cIdeia - 4, cIdeia + 4) }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', ...monoS(22, MUTED, 4) }}><span>IDEIA → FILME</span><span style={{ color: CY }}>{Math.round(pct * 100)}%</span></div>
        <div style={{ marginTop: 12, height: 14, borderRadius: 7, border: `1px solid ${CY}55`, background: `${CY}10` }}>
          <div style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 7, background: `linear-gradient(90deg, ${CY}88, ${CY})`, boxShadow: glow(CY, 12) }} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1010, display: 'flex', justifyContent: 'center', ...blurIn(q) }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 20px', border: `1.5px solid ${CY}`, borderRadius: 30, ...monoS(20, CY, 4), boxShadow: glow(CY, 14) }}><CheckIcon s={24} />QUALIDADE DE CINEMA</div>
      </div>
      {chips.map(([t, c]) => <Sfx key={t} at={c + 2} name="swipe" volume={0.4} />)}
      <Sfx at={cIdeia} name="riser" volume={0.25} />
      <Sfx at={cFilme + 6} name="ding" volume={0.4} />
      <Sfx at={cQual - 3} name="pop" volume={0.4} />
    </AbsoluteFill>
  );
}

// 9. "Comenta FILME aqui embaixo que a gente te mostra o que dá pra fazer com a sua marca."
function S9({ scene, fps, len }) {
  const f = useCurrentFrame();
  const cFilme = cueOf(scene, fps, 'filme', 0, 0.5), cMostra = cueOf(scene, fps, 'mostra', 0, 2), cMarca = cueOf(scene, fps, 'marca', 0, 3.6);
  const box = sp(f, 0, fps);
  const word = 'FILME', typed = Math.round(interpolate(f, [cFilme - 2, cFilme + 14], [0, word.length], cl));
  const sent = f >= cFilme + 22;
  const logo = lin(f, cMostra - 4, cMostra + 12);
  const tag = lin(f, cMarca, cMarca + 14);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: W / 2 - 300, top: 330, width: 600, opacity: logo, filter: `blur(${(1 - logo) * 16}px) drop-shadow(0 0 30px ${CY}66)`, transform: `scale(${1.1 - logo * 0.1})` }}>
        <Img src={staticFile('logo.png')} style={{ width: 600 }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 440, textAlign: 'center', fontFamily: FONT, fontWeight: 500, fontSize: 40, color: LIGHT, letterSpacing: 1, ...blurIn(tag) }}>
        Dê <span style={{ color: CY, fontWeight: 800 }}>play</span> na sua imaginação.
      </div>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 640, ...blurIn(box, 40) }}>
        <div style={{ ...monoS(20, CY, 5), marginBottom: 16 }}>COMENTE // RESPOSTA NO DIRECT</div>
        <div style={{ height: 120, borderRadius: 60, border: `2px solid ${typed ? CY : `${CY}55`}`, background: `${SURF}ee`, display: 'flex', alignItems: 'center', padding: '0 20px 0 44px', boxShadow: typed ? glow(CY, 24) : 'none' }}>
          <div style={{ fontFamily: FONT, fontWeight: typed ? 800 : 500, fontSize: typed ? 56 : 34, color: typed ? LIGHT : `${MUTED}99`, letterSpacing: typed ? 4 : 0, flex: 1 }}>
            {typed ? word.slice(0, typed) : 'Adicione um comentário...'}<span style={{ color: CY, opacity: !sent && Math.floor(f / 8) % 2 ? 1 : 0 }}>|</span>
          </div>
          <div style={{ width: 84, height: 84, borderRadius: 42, background: sent ? CY : 'transparent', border: `2px solid ${CY}`, display: 'grid', placeItems: 'center', transform: `scale(${sent ? 1 + 0.15 * Math.max(0, 1 - (f - cFilme - 22) / 8) : 1})` }}>
            <Icon k="send" s={40} c={sent ? BG : CY} />
          </div>
        </div>
        <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', gap: 12, ...monoS(20, LIGHT, 3), opacity: sent ? sp(f, cFilme + 22, fps) : 0 }}><CheckIcon s={24} />ENVIADO</div>
      </div>
      {Array.from({ length: word.length }, (_, k) => <Sfx key={k} at={cFilme - 2 + k * 3} name="type" volume={0.35} />)}
      <Sfx at={cFilme + 22} name="pop" volume={0.5} />
      <Sfx at={cMostra - 4} name="impact" volume={0.45} />
    </AbsoluteFill>
  );
}

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9];
const LABELS = ['PRÉ-PRODUÇÃO', 'STATUS', 'ENTRADA', 'INSERT', 'PIPELINE', 'ESTILOS', 'PORTFÓLIO', 'RESULTADO', 'CONTATO'];

// ---------- texto (estilo Estela): frase atual centralizada, palavra a palavra saindo do blur; palavra-chave ciano forte ----------
const KEYS = new Set(['filme', 'cinema', 'set', 'orcamento', 'ideia', 'parada', 'nunca', 'audio', 'referencia', 'pronto', 'insert', 'inteligencia', 'artificial',
  'roteiro', 'personagens', 'cena', 'ia', 'edicao', 'hiperrealismo', '2d', '3d', 'estilo', 'formato', 'tela', 'yamaha', 'granix', 'casa', 'publicadora', 'brasileira',
  'conferencia', 'estados', 'unidos', 'qualidade', 'merece', 'comenta', 'marca']);
function phrasesOf(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const end = /[.,!?:;…]$/.test(w.text);
    if ((end && cur.length >= 3) || cur.length >= 6 || i === words.length - 1) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  return out.reduce((a, p) => { if (p.length <= 2 && a.length && a[a.length - 1].length + p.length <= 8) a[a.length - 1] = [...a[a.length - 1], ...p]; else a.push(p); return a; }, []);
}
function Caption({ scene, frame, fps }) {
  const t = scene.start - 0.12 + frame / fps;
  const phrases = phrasesOf(scene.words);
  let idx = phrases.findIndex((p, i) => t < (phrases[i + 1]?.[0].start ?? 1e9) - 0.05);
  if (idx < 0) idx = phrases.length - 1;
  const p = phrases[idx];
  const nextStart = phrases[idx + 1]?.[0].start;
  const leave = nextStart ? interpolate((nextStart - t) * fps, [0, 5], [1, 0], cl) : 0;
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top: 1170, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'baseline', columnGap: 20, rowGap: 6,
      fontFamily: FONT, lineHeight: 1.12, opacity: 1 - leave, filter: leave ? `blur(${leave * 14}px)` : undefined, transform: `translateY(${-leave * 30}px)` }}>
      {p.map((w, i) => {
        const f = (t - w.start) * fps + 3;
        const a = interpolate(f, [0, 9], [0, 1], { ...cl, easing: ease });
        const key = KEYS.has(norm(w.text));
        return (
          <span key={i} style={{ display: 'inline-block', opacity: a, filter: a < 0.99 ? `blur(${(1 - a) * 16}px)` : undefined, transform: `translateY(${(1 - a) * 26}px)`,
            fontWeight: key ? 800 : 400, fontSize: key ? 80 : 68, color: key ? CY : LIGHT, letterSpacing: key ? -1 : -0.5, textShadow: key ? glow(CY, 22) : `0 0 20px ${BG}` }}>
            {w.text.replace(/['"“”‘’]/g, '')}
          </span>
        );
      })}
    </div>
  );
}

// ---------- moldura ----------
function Hud({ frame, fps, n, idx }) {
  const s = Math.floor(frame / fps), f = frame % fps;
  const tc = `00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  const ln = `1.5px solid ${CY}aa`;
  const br = (pos) => <div style={{ position: 'absolute', width: 46, height: 46, ...pos }} />;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {br({ left: 44, top: 44, borderLeft: ln, borderTop: ln })}{br({ right: 44, top: 44, borderRight: ln, borderTop: ln })}
      {br({ left: 44, bottom: 44, borderLeft: ln, borderBottom: ln })}{br({ right: 44, bottom: 44, borderRight: ln, borderBottom: ln })}
      <div style={{ position: 'absolute', left: 110, top: 70, ...monoS(22, MUTED, 6) }}>INSERT // STUDIO</div>
      <div style={{ position: 'absolute', right: 110, top: 70, ...monoS(22, CY, 6), display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 12, height: 12, borderRadius: 6, background: CY, opacity: Math.floor(frame / 15) % 2 ? 0.25 : 1, boxShadow: glow(CY, 8) }} />REC
      </div>
      <div style={{ position: 'absolute', left: 110, top: 112, ...monoS(18, `${CY}cc`, 5) }}>{String(idx + 1).padStart(2, '0')}/{String(n).padStart(2, '0')} · {LABELS[idx]}</div>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 152, height: 2, background: `${CY}22` }}>
        <div style={{ height: '100%', width: `${((idx + 1) / n) * 100}%`, background: CY, boxShadow: glow(CY, 6) }} />
      </div>
      <div style={{ position: 'absolute', left: 110, bottom: 70, ...monoS(18, `${MUTED}aa`, 4) }}>{tc}</div>
      <div style={{ position: 'absolute', right: 110, bottom: 70, ...monoS(18, `${MUTED}aa`, 4) }}>9:16 / 30FPS</div>
    </AbsoluteFill>
  );
}

function Backdrop({ frame }) {
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 38%, ${DEEP} 0%, ${BG} 62%)`, overflow: 'hidden' }}>
      {/* piso em perspectiva */}
      <AbsoluteFill style={{ perspective: 900, perspectiveOrigin: '50% 30%' }}>
        <div style={{ position: 'absolute', left: -1200, right: -1200, top: 1250, height: 2400, transform: 'rotateX(72deg)', transformOrigin: 'top',
          backgroundImage: `linear-gradient(${CY}30 2px, transparent 2px), linear-gradient(90deg, ${CY}30 2px, transparent 2px)`, backgroundSize: '120px 120px', backgroundPosition: `0px ${frame * 2}px`,
          maskImage: 'linear-gradient(transparent, #000 30%, #000 60%, transparent)', WebkitMaskImage: 'linear-gradient(#000, transparent 70%)' }} />
      </AbsoluteFill>
      {/* poeira */}
      {Array.from({ length: 40 }, (_, i) => {
        const x = random(`px${i}`) * W, y0 = random(`py${i}`) * 1920, sp2 = 0.2 + random(`ps${i}`) * 0.6;
        return <div key={i} style={{ position: 'absolute', left: x + Math.sin(frame / 50 + i) * 20, top: (y0 - frame * sp2 + 1920 * 4) % 1920, width: 3, height: 3, borderRadius: 2, background: CY, opacity: 0.15 + random(`po${i}`) * 0.35 }} />;
      })}
      <div style={{ position: 'absolute', left: W / 2 - 500, top: 300, width: 1000, height: 1000, borderRadius: '50%', background: CY, opacity: 0.06, filter: 'blur(140px)' }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, transparent 55%, #000000cc 100%)' }} />
    </AbsoluteFill>
  );
}

function Camera({ children, local, len, idx, fps }) {
  const t = local / fps;
  const whip = interpolate(local, [0, 10], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) });
  const dir = idx % 2 ? -1 : 1;
  const rx = 3 + Math.sin(t * 0.8 + idx) * 2;
  const ry = Math.sin(t * 0.5 + idx * 2) * 4 + whip * 30 * dir;
  const z = interpolate(local, [0, len], [0, 60]) - whip * 300;
  const blur = idx > 0 ? whip * 14 : 0;
  return (
    <AbsoluteFill style={{ perspective: 1800, perspectiveOrigin: '50% 40%' }}>
      <AbsoluteFill style={{ transformStyle: 'preserve-3d', transform: `translateZ(${z}px) rotateX(${rx}deg) rotateY(${ry}deg) translateX(${whip * -100 * dir}px)`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function Glitch({ local, idx }) {
  if (idx === 0 || local > 6) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      {Array.from({ length: 5 }, (_, k) => {
        const y = random(`g${idx}-${local}-${k}`) * 1920, h = 4 + random(`h${idx}-${local}-${k}`) * 30;
        return <div key={k} style={{ position: 'absolute', left: 0, right: 0, top: y, height: h, background: k % 2 ? CY : '#FF2E88', opacity: 0.3, transform: `translateX(${(random(`x${idx}-${local}-${k}`) - 0.5) * 180}px)` }} />;
      })}
    </AbsoluteFill>
  );
}

export const InsertHud = ({ scenes, voice, music }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.max(0, s.start - 0.12)));
  let idx = starts.findIndex((st, i) => t < (starts[i + 1] ?? 1e9));
  if (idx < 0) idx = scenes.length - 1;
  const from = Math.round(starts[idx] * fps);
  const len = Math.round(((starts[idx + 1] ?? durationInFrames / fps) - starts[idx]) * fps);
  const local = frame - from;
  const Scene = SCENES[idx] || S1;
  const sc = scenes[idx];
  const rgb = idx > 0 && local < 8 ? interpolate(local, [0, 8], [12, 0], cl) : 0;
  const fadeEnd = interpolate(frame, [durationInFrames - 12, durationInFrames], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Backdrop frame={frame} />
      <div style={{ position: 'absolute', inset: 0, filter: rgb ? `drop-shadow(${rgb}px 0 0 #FF2E8899) drop-shadow(${-rgb}px 0 0 ${CY}99)` : undefined }}>
        <Camera local={local} len={len} idx={idx} fps={fps}>
          <Sequence from={from} durationInFrames={len} layout="none" key={idx}>
            <Scene scene={sc} fps={fps} len={len} />
          </Sequence>
        </Camera>
        <Caption scene={sc} frame={local} fps={fps} />
      </div>
      <Glitch local={local} idx={idx} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`g${i}`} at={Math.round(starts[i] * fps) - 3} name="glitch" volume={0.22} /> : null))}
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 5} name="whoosh" volume={0.4} /> : null))}
      <Hud frame={frame} fps={fps} n={scenes.length} idx={idx} />
      <AbsoluteFill style={{ background: '#000', opacity: fadeEnd }} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.1, 0.1, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
