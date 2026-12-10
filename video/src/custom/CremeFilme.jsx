// Composição sob medida (método do vídeo "Estela AI" do sócio) para o roteiro "Motion creme" da Insert:
// "Você sabia que dá pra transformar um áudio de WhatsApp num filme animado...".
// Cada fala tem um elemento visual que a prova, que entra na palavra exata (tempo medido no áudio).
// Técnicas: palavra saindo do blur, câmera inclinando em 3D, glitch na troca de cena, profundidade de campo,
// contadores, moldura fixa (HUD) e SFX em cada entrada. Visual: creme aprovado (#F3EEE3 + laranja #FF6A1A + preto).
// Props: { scenes: [{ narration, start, end, words: [{text,start,end}] }], voice, music, total }
import { useEffect, useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, Easing, random,
} from 'remotion';

const BG = '#F3EEE3', INK = '#141414', OR = '#FF6A1A', WHITE = '#FFFFFF', MUTED = '#6E6458';
const FONT = 'Archivo', MONO = 'IBM Plex Mono';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const card = { background: WHITE, border: `5px solid ${INK}`, boxShadow: `12px 12px 0 ${INK}`, borderRadius: 30 };
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

function useFonts() {
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${FONT}:wght@500;700;800;900&family=${MONO.replace(/ /g, '+')}:wght@500;600&display=block`;
    const done = () => continueRender(h);
    const t = setTimeout(done, 9000);
    l.onload = () => Promise.all([document.fonts.load(`800 80px "${FONT}"`), document.fonts.load(`500 30px "${MONO}"`)]).finally(() => { clearTimeout(t); done(); });
    l.onerror = () => { clearTimeout(t); done(); };
    document.head.appendChild(l);
  }, []);
}

const Sfx = ({ at, name, volume = 0.5 }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={45} layout="none">
    <Audio src={staticFile(`sfx2/${name}.wav`)} volume={volume} />
  </Sequence>
);

// frame (relativo à cena) em que a palavra que começa com `w` é dita; `n` = enésima ocorrência
const cueOf = (scene, fps, w, n = 0, fb = 0) => {
  const ws = scene.words.filter((x) => norm(x.text).startsWith(norm(w)));
  const x = ws[n] || ws[0];
  return x ? Math.round((x.start - scene.start) * fps) : Math.round(fb * fps);
};
const inAt = (frame, at, fps, cfg = { damping: 14, mass: 0.7 }) => spring({ frame: frame - at, fps, config: cfg });

// ---------- texto: frase atual, palavra por palavra saindo do blur ----------
const KEYS = new Set(['whatsapp', 'filme', 'animado', 'simples', 'ideia', 'roteiro', 'personagem', 'anima', 'robo', 'desconfianca',
  'diretor', 'roteirista', 'cinema', 'toda', 'semana', 'equipe', 'filmagem', 'cabeca', 'filme', 'direct']);
function phrasesOf(words) {
  const out = []; let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const end = /[.,!?:;…]$/.test(w.text) || /\.\.\.$/.test(w.text);
    if ((end && cur.length >= 3) || cur.length >= 6 || i === words.length - 1) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  // junta sobra curta (1-2 palavras) na frase anterior
  return out.reduce((a, p) => { if (p.length <= 2 && a.length && a[a.length - 1].length + p.length <= 8) a[a.length - 1] = [...a[a.length - 1], ...p]; else a.push(p); return a; }, []);
}

function Caption({ scene, frame, fps, top = 1180 }) {
  const t = scene.start + frame / fps;
  const phrases = phrasesOf(scene.words);
  let idx = phrases.findIndex((p, i) => t < (phrases[i + 1]?.[0].start ?? 1e9) - 0.05);
  if (idx < 0) idx = phrases.length - 1;
  const p = phrases[idx];
  const nextStart = phrases[idx + 1]?.[0].start;
  const outF = nextStart ? (nextStart - t) * fps : 99; // frames até a troca de frase
  const leave = interpolate(outF, [0, 5], [1, 0], cl);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start',
      columnGap: '0.26em', rowGap: 10, fontFamily: FONT, fontWeight: 800, fontSize: 94, lineHeight: 1.06, letterSpacing: -1.5, color: INK,
      opacity: 1 - leave, filter: `blur(${leave * 14}px)`, transform: `translateY(${-leave * 40}px)` }}>
      {p.map((w, i) => {
        const f = (t - w.start) * fps + 3; // entra 3 quadros antes de ser dita
        const a = interpolate(f, [0, 8], [0, 1], { ...cl, easing: ease });
        const key = KEYS.has(norm(w.text));
        const box = key ? interpolate(f, [4, 10], [0, 1], cl) : 0;
        return (
          <span key={i} style={{ display: 'inline-block', position: 'relative', opacity: a, filter: `blur(${(1 - a) * 16}px)`,
            transform: `translateY(${(1 - a) * 34}px) scale(${0.92 + a * 0.08})`, color: key ? (box > 0.5 ? WHITE : INK) : INK, padding: key ? '0 12px' : 0, zIndex: 1 }}>
            {key ? <span style={{ position: 'absolute', inset: '4px 0 0 0', background: OR, borderRadius: 14, zIndex: -1, transform: `scaleX(${box})`, transformOrigin: 'left' }} /> : null}
            {w.text.replace(/['"“”‘’]/g, '')}
          </span>
        );
      })}
    </div>
  );
}

// ---------- moldura fixa (HUD) ----------
function Hud({ frame, fps, n, total, sceneIdx }) {
  const s = Math.floor(frame / fps), f = frame % fps;
  const tc = `00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  const br = (pos) => <div style={{ position: 'absolute', width: 60, height: 60, ...pos }} />;
  const line = `4px solid ${INK}`;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily: MONO, fontWeight: 600, color: INK }}>
      {br({ left: 40, top: 40, borderLeft: line, borderTop: line })}
      {br({ right: 40, top: 40, borderRight: line, borderTop: line })}
      {br({ left: 40, bottom: 40, borderLeft: line, borderBottom: line })}
      {br({ right: 40, bottom: 40, borderRight: line, borderBottom: line })}
      <div style={{ position: 'absolute', left: 120, top: 62, fontSize: 30, letterSpacing: 4 }}>INSERT // FILMES COM IA</div>
      <div style={{ position: 'absolute', right: 120, top: 62, fontSize: 30, letterSpacing: 4, color: OR, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ width: 18, height: 18, borderRadius: 9, background: OR, opacity: Math.floor(frame / 15) % 2 ? 0.25 : 1 }} />REC
      </div>
      {/* partes (barra do creme aprovado) */}
      <div style={{ position: 'absolute', left: 120, right: 120, top: 128, display: 'flex', gap: 10 }}>
        {Array.from({ length: n }, (_, i) => (
          <div key={i} style={{ flex: i === sceneIdx ? 3 : 1, height: 14, borderRadius: 7, border: `3px solid ${INK}`, background: i < sceneIdx ? INK : i === sceneIdx ? OR : WHITE }} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: 120, bottom: 64, fontSize: 28, letterSpacing: 3 }}>{tc}</div>
      <div style={{ position: 'absolute', right: 120, bottom: 64, fontSize: 28, letterSpacing: 3 }}>9:16 / 30FPS</div>
    </AbsoluteFill>
  );
}

// fundo creme pontilhado com profundidade (pontos andam devagar, manchas laranja desfocadas ao fundo)
function Backdrop({ frame }) {
  return (
    <AbsoluteFill style={{ background: BG, overflow: 'hidden' }}>
      <AbsoluteFill style={{ backgroundImage: `radial-gradient(${INK}38 2.4px, transparent 2.6px)`, backgroundSize: '44px 44px', backgroundPosition: `${frame * 0.4}px ${frame * 0.9}px` }} />
      {[[180, 420, 380], [900, 1300, 460], [300, 1650, 300]].map(([x, y, r], i) => (
        <div key={i} style={{ position: 'absolute', left: x - r + Math.sin(frame / 60 + i) * 40, top: y - r + Math.cos(frame / 70 + i) * 50, width: r * 2, height: r * 2,
          borderRadius: '50%', background: OR, opacity: 0.09, filter: 'blur(90px)' }} />
      ))}
    </AbsoluteFill>
  );
}

// ---------- ícones ----------
const Play = ({ s = 40, c = WHITE }) => <svg width={s} height={s} viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill={c} /></svg>;
const Mic = ({ s = 44, c = WHITE }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill={c} /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
const Check = ({ s = 40, c = WHITE }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>;

function Wave({ frame, n = 26, h = 70, color = INK, playing = true, progress = 1 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: h }}>
      {Array.from({ length: n }, (_, i) => {
        const base = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
        const live = playing ? 0.6 + 0.4 * Math.sin(frame / 3 + i) : 1;
        return <div key={i} style={{ width: 8, borderRadius: 4, height: h * base * live, background: i / n < progress ? OR : color, opacity: i / n < progress ? 1 : 0.35 }} />;
      })}
    </div>
  );
}

// balão de áudio do WhatsApp
function VoiceNote({ frame, fps, dur = '0:42', progress, playing = true, scale = 1 }) {
  return (
    <div style={{ ...card, width: 820 * scale, padding: 34 * scale, display: 'flex', alignItems: 'center', gap: 28 * scale, borderRadius: 40 }}>
      <div style={{ width: 110 * scale, height: 110 * scale, borderRadius: '50%', background: OR, border: `5px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Play s={52 * scale} />
      </div>
      <div style={{ flex: 1 }}>
        <Wave frame={frame} progress={progress} playing={playing} h={80 * scale} n={24} />
        <div style={{ fontFamily: MONO, fontSize: 30 * scale, color: MUTED, marginTop: 10 }}>{dur}</div>
      </div>
    </div>
  );
}

const Mascot = ({ size = 220, frame = 0, style }) => (
  <Img src={staticFile('mascot.png')} style={{ width: size, transform: `translateY(${Math.sin(frame / 9) * 6}px) rotate(${Math.sin(frame / 14) * 3}deg)`, filter: `drop-shadow(8px 8px 0 ${INK})`, ...style }} />
);

// ---------- cenas ----------
// 1. áudio de WhatsApp vira capa de filme; contador "cenas gravadas" cai a 0
function S1({ scene, fps }) {
  const frame = useCurrentFrame();
  const cAudio = cueOf(scene, fps, 'audio', 0, 1.2), cFilme = cueOf(scene, fps, 'filme', 0, 2.4), cSem = cueOf(scene, fps, 'gravar', 0, 3.4);
  const a = inAt(frame, 2, fps);
  const flip = interpolate(frame, [cFilme - 2, cFilme + 12], [0, 180], { ...cl, easing: ease });
  const front = flip < 90;
  const cnt = inAt(frame, cSem - 3, fps);
  const num = Math.round(interpolate(frame, [cSem, cSem + 22], [148, 0], { ...cl, easing: Easing.out(Easing.cubic) }));
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, display: 'flex', justifyContent: 'center', perspective: 1400 }}>
        <div style={{ transform: `translateY(${(1 - a) * 300}px) rotateY(${flip}deg) scale(${0.6 + a * 0.4})`, opacity: a, transformStyle: 'preserve-3d' }}>
          {front ? <VoiceNote frame={frame} fps={fps} progress={interpolate(frame, [0, cFilme], [0, 1], cl)} /> : (
            <div style={{ transform: 'rotateY(180deg)', ...card, width: 540, height: 660, background: INK, overflow: 'hidden', position: 'relative', borderRadius: 26 }}>
              <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 42%, ${OR} 0%, #7a2a05 55%, ${INK} 100%)` }} />
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 64, background: `repeating-linear-gradient(135deg, ${INK} 0 34px, ${WHITE} 34px 68px)`, borderBottom: `5px solid ${INK}` }} />
              <Mascot size={280} frame={frame} style={{ position: 'absolute', left: 130, top: 140 }} />
              <div style={{ position: 'absolute', bottom: 120, left: 0, right: 0, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 82, color: WHITE, letterSpacing: -2 }}>SEU FILME</div>
              <div style={{ position: 'absolute', bottom: 70, left: 0, right: 0, textAlign: 'center', fontFamily: MONO, fontSize: 26, color: WHITE, opacity: 0.85, letterSpacing: 6 }}>EM BREVE NO SEU FEED</div>
            </div>
          )}
        </div>
      </div>
      <div style={{ position: 'absolute', right: 80, top: 990, ...card, padding: '14px 28px', display: 'flex', alignItems: 'baseline', gap: 16, opacity: cnt,
        transform: `scale(${0.5 + cnt * 0.5}) rotate(${(1 - cnt) * 10 + 3}deg)` }}>
        <span style={{ fontFamily: FONT, fontWeight: 900, fontSize: 92, color: OR, fontVariantNumeric: 'tabular-nums', minWidth: 140, textAlign: 'right' }}>{num}</span>
        <span style={{ fontFamily: MONO, fontSize: 28, lineHeight: 1.15 }}>CENAS<br />GRAVADAS</span>
      </div>
      <Sfx at={2} name="pop" volume={0.55} />
      <Sfx at={cAudio - 2} name="tick" volume={0.4} />
      <Sfx at={cFilme - 2} name="whoosh" volume={0.6} />
      <Sfx at={cFilme + 8} name="impact" volume={0.55} />
      <Sfx at={cSem} name="riser" volume={0.25} />
      {Array.from({ length: 8 }, (_, k) => <Sfx key={k} at={cSem + k * 3} name="tick" volume={0.25} />)}
    </>
  );
}

// 2. você manda a ideia: chat com áudio gravando, tempo correndo
function S2({ scene, fps }) {
  const frame = useCurrentFrame();
  const cManda = cueOf(scene, fps, 'manda', 0, 0.8), cFal = cueOf(scene, fps, 'falando', 0, 3);
  const a = inAt(frame, 0, fps);
  const m = inAt(frame, cManda - 3, fps);
  const rec = inAt(frame, cFal - 3, fps);
  const secs = Math.floor(interpolate(frame, [cManda, scene.end * fps - scene.start * fps], [0, 42], cl));
  return (
    <>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 250, ...card, borderRadius: 40, padding: 0, overflow: 'hidden', opacity: a, transform: `translateY(${(1 - a) * 120}px) rotate(${(1 - a) * -4}deg)` }}>
        <div style={{ background: INK, color: WHITE, padding: '26px 34px', display: 'flex', alignItems: 'center', gap: 22 }}>
          <div style={{ width: 74, height: 74, borderRadius: '50%', background: OR, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 34 }}>IN</div>
          <div><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 38 }}>Insert</div><div style={{ fontFamily: MONO, fontSize: 24, color: OR }}>online</div></div>
        </div>
        <div style={{ padding: 40, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 26, minHeight: 400, background: '#FBF8F2' }}>
          {m < 0.5 ? <div style={{ ...card, boxShadow: `6px 6px 0 ${INK}`, padding: '20px 30px', borderRadius: 40, display: 'flex', gap: 12 }}>
            {[0, 1, 2].map((k) => <div key={k} style={{ width: 20, height: 20, borderRadius: 10, background: INK, opacity: 0.3 + 0.7 * Math.max(0, Math.sin(frame / 4 - k)) }} />)}
          </div> : null}
          <div style={{ opacity: m, transform: `scale(${0.6 + m * 0.4})`, transformOrigin: 'right bottom', display: m < 0.02 ? 'none' : 'block' }}>
            <VoiceNote frame={frame} fps={fps} scale={0.85} dur={`0:${String(secs).padStart(2, '0')}`} progress={interpolate(frame, [cManda, cManda + 120], [0, 1], cl)} />
          </div>
          <div style={{ alignSelf: 'flex-start', opacity: rec, transform: `translateX(${(1 - rec) * -80}px)`, display: 'flex', alignItems: 'center', gap: 18, ...card, boxShadow: `8px 8px 0 ${INK}`, padding: '18px 26px', borderRadius: 60 }}>
            <div style={{ width: 70, height: 70, borderRadius: '50%', background: OR, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${1 + 0.08 * Math.sin(frame / 4)})` }}><Mic s={38} /></div>
            <span style={{ fontFamily: MONO, fontSize: 30 }}>gravando, sem roteiro...</span>
          </div>
        </div>
      </div>
      <Sfx at={0} name="swipe" volume={0.5} />
      <Sfx at={cManda - 3} name="pop" volume={0.6} />
      <Sfx at={cFal - 3} name="tick" volume={0.5} />
    </>
  );
}

// 3. roteiro -> personagem -> cena: 3 etapas acendendo na palavra
function S3({ scene, fps }) {
  const frame = useCurrentFrame();
  const cues = [cueOf(scene, fps, 'roteiro', 0, 1), cueOf(scene, fps, 'personagem', 0, 2), cueOf(scene, fps, 'anima', 0, 3)];
  const items = [
    { n: '01', t: 'Roteiro', body: (on) => <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{[1, 0.8, 0.9, 0.55].map((w, i) => <div key={i} style={{ height: 14, borderRadius: 7, width: `${w * 100 * interpolate(frame, [on + i * 3, on + 10 + i * 3], [0, 1], cl)}%`, background: i === 0 ? OR : INK, opacity: i === 0 ? 1 : 0.7 }} />)}</div> },
    { n: '02', t: 'Personagem', body: () => <Mascot size={150} frame={frame} /> },
    { n: '03', t: 'Cenas animadas', body: (on) => (
      <div style={{ display: 'flex', gap: 10 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ width: 70, height: 96, borderRadius: 10, border: `4px solid ${INK}`, background: (Math.floor((frame - on) / 5) % 4) === i && frame > on ? OR : WHITE }} />)}</div>) },
  ];
  return (
    <>
      <div style={{ position: 'absolute', left: 140, right: 140, top: 250, display: 'flex', flexDirection: 'column', gap: 34 }}>
        {items.map((it, i) => {
          const s = inAt(frame, cues[i] - 4, fps);
          const lit = frame >= cues[i] - 2;
          return (
            <div key={i} style={{ ...card, display: 'flex', alignItems: 'center', gap: 30, padding: '26px 34px', height: 220,
              background: lit ? WHITE : '#EDE6DA', opacity: 0.35 + 0.65 * s, transform: `translateX(${(1 - s) * (i % 2 ? 160 : -160)}px) scale(${0.92 + 0.08 * s})`,
              boxShadow: lit ? `12px 12px 0 ${OR}` : `12px 12px 0 ${INK}` }}>
              <div style={{ width: 110, height: 110, borderRadius: 24, background: lit ? OR : INK, color: WHITE, fontFamily: MONO, fontWeight: 600, fontSize: 42, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{it.n}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 46, marginBottom: 14, whiteSpace: 'nowrap' }}>{it.t}</div>
                {s > 0.05 ? it.body(cues[i]) : null}
              </div>
              {lit ? <div style={{ width: 64, height: 64, borderRadius: 32, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${inAt(frame, cues[i] + 4, fps)})` }}><Check s={36} /></div> : null}
            </div>
          );
        })}
      </div>
      <Sfx at={0} name="swipe" volume={0.4} />
      {cues.map((c, i) => <Sfx key={i} at={c - 4} name="pop" volume={0.55} />)}
      {cues.map((c, i) => <Sfx key={`d${i}`} at={c + 4} name="tick" volume={0.45} />)}
    </>
  );
}

// 4. objeção: comentário "isso é robô?" + carimbo
function S4({ scene, fps }) {
  const frame = useCurrentFrame();
  const cAh = cueOf(scene, fps, 'ah', 0, 0.6), cRobo = cueOf(scene, fps, 'robo', 0, 2.6);
  const a = inAt(frame, cAh - 6, fps);
  const txt = 'ah, mas IA deixa tudo com cara de robô...';
  const typed = Math.floor(interpolate(frame, [cAh - 2, cRobo], [0, txt.length], cl));
  const st = spring({ frame: frame - cRobo, fps, config: { damping: 9, mass: 0.9 } });
  return (
    <>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 320, ...card, padding: 40, opacity: a, transform: `translateY(${(1 - a) * 160}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 22 }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#C9BFAF', border: `4px solid ${INK}` }} />
          <div><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 36 }}>@seu.cliente</div><div style={{ fontFamily: MONO, fontSize: 24, color: MUTED }}>comentou agora</div></div>
        </div>
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 52, lineHeight: 1.2, minHeight: 190 }}>
          {txt.slice(0, typed)}<span style={{ color: OR, opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span>
        </div>
        <div style={{ display: 'flex', gap: 30, fontFamily: MONO, fontSize: 26, color: MUTED, marginTop: 10 }}><span>curtir</span><span>responder</span></div>
      </div>
      {frame >= cRobo - 1 ? (
        <div style={{ position: 'absolute', right: 70, top: 830, padding: '14px 40px', border: `8px solid ${OR}`, borderRadius: 20, color: OR, fontFamily: FONT, fontWeight: 900, fontSize: 110, letterSpacing: 4,
          background: `${BG}ee`, transform: `rotate(-12deg) scale(${2.4 - st * 1.4})`, opacity: Math.min(1, st * 1.6) }}>ROBÔ?</div>
      ) : null}
      <Sfx at={cAh - 6} name="pop" volume={0.5} />
      {Array.from({ length: Math.max(0, Math.floor((cRobo - cAh) / 3)) }, (_, k) => <Sfx key={k} at={cAh + k * 3} name="type" volume={0.22} />)}
      <Sfx at={cRobo} name="impact" volume={0.7} />
      <Sfx at={cRobo} name="glitch" volume={0.35} />
    </>
  );
}

// 5. desconfiança -> equipe: 3 crachás balançando
function S5({ scene, fps }) {
  const frame = useCurrentFrame();
  const cues = [cueOf(scene, fps, 'diretor', 0, 2.5), cueOf(scene, fps, 'roteirista', 0, 3.2), cueOf(scene, fps, 'cinema', 0, 4)];
  const cPor = cueOf(scene, fps, 'cada', 0, 1.6);
  const roles = [['DIRETOR', 'Direção de cena'], ['ROTEIRISTA', 'História e falas'], ['EDIÇÃO', 'Corte de cinema']];
  // barra de desconfiança: cheia no início, cai um terço a cada crachá
  const dist = 1 - cues.reduce((acc, c) => acc + interpolate(frame, [c, c + 10], [0, 1 / 3], { ...cl, easing: ease }), 0);
  return (
    <>
      <div style={{ position: 'absolute', left: 120, right: 120, top: 220, ...card, padding: '22px 30px', opacity: inAt(frame, 0, fps), transform: `translateY(${(1 - inAt(frame, 0, fps)) * -80}px)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 28, letterSpacing: 3, marginBottom: 14 }}>
          <span>DESCONFIANÇA</span><span style={{ color: OR }}>{Math.round(dist * 100)}%</span>
        </div>
        <div style={{ height: 26, borderRadius: 13, border: `4px solid ${INK}`, overflow: 'hidden', background: '#FBF8F2' }}>
          <div style={{ width: `${dist * 100}%`, height: '100%', background: OR }} />
        </div>
      </div>
      {/* vagas da equipe (tracejadas) esperando cada crachá cair */}
      <div style={{ position: 'absolute', left: 50, right: 50, top: 430, display: 'flex', justifyContent: 'space-between' }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ width: 290, height: 345, marginTop: 70 + (i === 1 ? 60 : 0), borderRadius: 22, border: `5px dashed ${INK}55`, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: FONT, fontWeight: 900, fontSize: 120, color: `${INK}30`, opacity: inAt(frame, i * 4, fps) }}>?</div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 50, right: 50, top: 430, display: 'flex', justifyContent: 'space-between' }}>
        {roles.map(([r, d], i) => {
          const s = spring({ frame: frame - (cues[i] - 6), fps, config: { damping: 6, mass: 0.8 } });
          const swing = Math.sin((frame - cues[i]) / 5) * 9 * Math.exp(-Math.max(0, frame - cues[i]) / 24);
          return (
            <div key={i} style={{ width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', transformOrigin: '50% 0', opacity: interpolate(frame, [cues[i] - 6, cues[i] - 1], [0, 1], cl), transform: `translateY(${(1 - s) * -260}px) rotate(${frame > cues[i] ? swing : 0}deg)`, marginTop: i === 1 ? 60 : 0 }}>
              <div style={{ width: 14, height: 70, background: OR, border: `3px solid ${INK}` }} />
              <div style={{ ...card, width: 290, padding: '26px 18px', textAlign: 'center', borderRadius: 22 }}>
                <div style={{ width: 70, height: 14, borderRadius: 7, background: BG, border: `3px solid ${INK}`, margin: '0 auto 20px' }} />
                <div style={{ width: 130, height: 130, borderRadius: '50%', margin: '0 auto 18px', background: i === 1 ? OR : '#EDE6DA', border: `5px solid ${INK}`, overflow: 'hidden', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                  <div style={{ width: 80, height: 60, borderRadius: '40px 40px 0 0', background: INK }} />
                </div>
                <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 38, letterSpacing: 1 }}>{r}</div>
                <div style={{ fontFamily: MONO, fontSize: 21, color: MUTED, marginTop: 6 }}>{d}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Sfx at={0} name="swipe" volume={0.4} />
      {cues.map((c, i) => <Sfx key={i} at={c - 6} name="whoosh" volume={0.35} />)}
      {cues.map((c, i) => <Sfx key={`s${i}`} at={c} name="shutter" volume={0.5} />)}
    </>
  );
}

// 6. postar toda semana: calendário enchendo + set caro riscado item a item
function S6({ scene, fps }) {
  const frame = useCurrentFrame();
  const cSemana = cueOf(scene, fps, 'semana', 0, 2);
  const cuts = [cueOf(scene, fps, 'filmagem', 0, 3), cueOf(scene, fps, 'equipe', 0, 3.8), cueOf(scene, fps, 'cabeca', 0, 4.6)];
  const cal = inAt(frame, 0, fps);
  const list = inAt(frame, cuts[0] - 10, fps);
  const items = ['Set de filmagem', 'Equipe', 'Dor de cabeça'];
  const done = Math.floor(interpolate(frame, [cSemana - 2, cSemana + 24], [0, 4], cl));
  return (
    <>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 230, ...card, padding: 32, opacity: cal, transform: `translateY(${(1 - cal) * 140}px) rotate(${(1 - cal) * 5}deg)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 }}>
          <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: 42 }}>Posts do mês</span>
          <span style={{ fontFamily: MONO, fontSize: 34, color: OR }}>{done}/4</span>
        </div>
        <div style={{ display: 'flex', gap: 18 }}>
          {[1, 2, 3, 4].map((w) => (
            <div key={w} style={{ flex: 1, height: 150, borderRadius: 18, border: `4px solid ${INK}`, background: w <= done ? OR : '#FBF8F2', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <span style={{ fontFamily: MONO, fontSize: 22, color: w <= done ? WHITE : MUTED }}>SEM {w}</span>
              {w <= done ? <Check s={50} /> : null}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 640, ...card, padding: '26px 34px', opacity: list, transform: `translateX(${(1 - list) * 200}px)` }}>
        <div style={{ fontFamily: MONO, fontSize: 26, color: MUTED, letterSpacing: 4, marginBottom: 10 }}>VOCÊ NÃO PRECISA DE</div>
        {items.map((t, i) => {
          const k = interpolate(frame, [cuts[i], cuts[i] + 7], [0, 1], { ...cl, easing: ease });
          return (
            <div key={i} style={{ position: 'relative', fontFamily: FONT, fontWeight: 700, fontSize: 48, padding: '8px 0', color: k > 0.5 ? MUTED : INK, display: 'flex', alignItems: 'center', gap: 20 }}>
              <span style={{ width: 44, height: 44, borderRadius: 10, border: `4px solid ${INK}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: k > 0.5 ? OR : WHITE, color: WHITE, fontSize: 34, fontWeight: 900 }}>{k > 0.5 ? '×' : ''}</span>
              <span style={{ position: 'relative' }}>{t}<span style={{ position: 'absolute', left: -6, top: '52%', height: 7, borderRadius: 4, background: OR, width: `calc(${k * 100}% + ${k * 12}px)` }} /></span>
            </div>
          );
        })}
      </div>
      <Sfx at={0} name="swipe" volume={0.4} />
      <Sfx at={0} name="pop" volume={0.5} />
      {[0, 1, 2, 3].map((k) => <Sfx key={k} at={cSemana - 2 + k * 7} name="tick" volume={0.5} />)}
      <Sfx at={cSemana + 24} name="ding" volume={0.35} />
      {cuts.map((c, i) => <Sfx key={`c${i}`} at={c} name="swipe" volume={0.45} />)}
    </>
  );
}

// 7. CTA: comentário "FILME" sendo digitado + enviar + seguir
function S7({ scene, fps }) {
  const frame = useCurrentFrame();
  const cVer = cueOf(scene, fps, 'ver', 0, 0.4), cCom = cueOf(scene, fps, 'comenta', 0, 1.4), cDir = cueOf(scene, fps, 'direct', 0, 3.4);
  const a = inAt(frame, cVer - 4, fps);
  const typed = Math.floor(interpolate(frame, [cCom + 4, cCom + 22], [0, 5], cl));
  const sent = frame >= cCom + 30;
  const follow = inAt(frame, cDir - 4, fps);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 250, display: 'flex', justifyContent: 'center', opacity: a, transform: `scale(${0.7 + a * 0.3})` }}>
        <div style={{ ...card, width: 560, height: 560, background: INK, position: 'relative', overflow: 'hidden', borderRadius: 30 }}>
          <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 45%, ${OR} 0%, #7a2a05 60%, ${INK} 100%)` }} />
          <Mascot size={260} frame={frame} style={{ position: 'absolute', left: 150, top: 110 }} />
          <div style={{ position: 'absolute', left: 30, right: 30, bottom: 30, height: 10, borderRadius: 5, background: '#ffffff55' }}>
            <div style={{ width: `${(frame % 90) / 0.9}%`, height: '100%', borderRadius: 5, background: WHITE }} />
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 880, display: 'flex', gap: 18, alignItems: 'center', opacity: inAt(frame, cCom - 4, fps) }}>
        <div style={{ ...card, flex: 1, borderRadius: 60, padding: '22px 34px', fontFamily: FONT, fontWeight: 800, fontSize: 52, boxShadow: `8px 8px 0 ${INK}`, color: sent ? MUTED : INK }}>
          {sent ? 'Comentário enviado' : <>{'FILME'.slice(0, typed)}<span style={{ color: OR, opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span></>}
        </div>
        <div style={{ width: 110, height: 110, borderRadius: '50%', background: OR, border: `5px solid ${INK}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${frame >= cCom + 26 && frame < cCom + 32 ? 0.85 : 1})` }}>
          {sent ? <Check s={50} /> : <Play s={50} />}
        </div>
      </div>
      <div style={{ position: 'absolute', right: 90, top: 1030, opacity: follow, transform: `scale(${(0.6 + follow * 0.4) * (1 + 0.04 * Math.sin(frame / 5))})`,
        padding: '18px 46px', borderRadius: 50, background: INK, color: WHITE, fontFamily: FONT, fontWeight: 800, fontSize: 40, border: `5px solid ${INK}`, boxShadow: `8px 8px 0 ${OR}` }}>Seguir +</div>
      <Sfx at={cVer - 4} name="pop" volume={0.5} />
      {Array.from({ length: 5 }, (_, k) => <Sfx key={k} at={cCom + 4 + k * 4} name="type" volume={0.35} />)}
      <Sfx at={cCom + 28} name="tick" volume={0.6} />
      <Sfx at={cCom + 30} name="ding" volume={0.4} />
      <Sfx at={cDir - 4} name="pop" volume={0.5} />
    </>
  );
}

const SCENES = [S1, S2, S3, S4, S5, S6, S7];

// câmera: inclinação 3D contínua + chicote na troca de cena (com blur de movimento) + glitch RGB
function Camera({ children, local, len, idx, fps }) {
  const t = local / fps;
  const whip = interpolate(local, [0, 9], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) });
  const dir = idx % 2 ? -1 : 1;
  const rx = 5 + Math.sin(t * 0.9 + idx) * 3;
  const ry = Math.sin(t * 0.6 + idx * 2) * 6 + whip * 38 * dir;
  const z = interpolate(local, [0, len], [0, 70]) - whip * 260;
  const blur = idx > 0 ? whip * 12 : 0;
  return (
    <AbsoluteFill style={{ perspective: 1700, perspectiveOrigin: '50% 45%' }}>
      <AbsoluteFill style={{ transformStyle: 'preserve-3d', transform: `translateZ(${z}px) rotateX(${rx}deg) rotateY(${ry}deg) translateX(${whip * -120 * dir}px)`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function Glitch({ local, idx }) {
  if (idx === 0 || local > 5) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'multiply' }}>
      {Array.from({ length: 4 }, (_, k) => {
        const y = random(`g${idx}-${local}-${k}`) * 1920, h = 6 + random(`h${idx}-${local}-${k}`) * 34;
        return <div key={k} style={{ position: 'absolute', left: 0, right: 0, top: y, height: h, background: k % 2 ? OR : '#00B8FF', opacity: 0.4, transform: `translateX(${(random(`x${idx}-${local}-${k}`) - 0.5) * 160}px)` }} />;
      })}
    </AbsoluteFill>
  );
}

export const CremeFilme = ({ scenes, voice, music }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  // cena atual: da 1ª palavra dela até a 1ª palavra da próxima (cortes caem no silêncio entre frases)
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.max(0, s.start - 0.12)));
  let idx = starts.findIndex((st, i) => t < (starts[i + 1] ?? 1e9));
  if (idx < 0) idx = scenes.length - 1;
  const from = Math.round(starts[idx] * fps);
  const len = Math.round(((starts[idx + 1] ?? durationInFrames / fps) - starts[idx]) * fps);
  const local = frame - from;
  const Scene = SCENES[idx] || S1;
  const sc = scenes[idx];
  // profundidade de campo: no 1º terço da frase nova o texto está nítido e o fundo da cena ganha leve desfoque
  const rgb = idx > 0 && local < 7 ? interpolate(local, [0, 7], [14, 0], cl) : 0;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Backdrop frame={frame} />
      <Camera local={local} len={len} idx={idx} fps={fps}>
        <Sequence from={from} durationInFrames={len} layout="none" key={idx}>
          <Scene scene={sc} fps={fps} />
        </Sequence>
      </Camera>
      <div style={{ position: 'absolute', inset: 0, filter: rgb ? `drop-shadow(${rgb}px 0 0 ${OR}aa) drop-shadow(${-rgb}px 0 0 #00B8FFaa)` : undefined }}>
        <Caption scene={sc} frame={local} fps={fps} />
      </div>
      <Glitch local={local} idx={idx} />
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`w${i}`} at={Math.round(starts[i] * fps) - 3} name="glitch" volume={0.28} /> : null))}
      {scenes.map((s, i) => (i > 0 ? <Sfx key={`v${i}`} at={Math.round(starts[i] * fps) - 4} name="whoosh" volume={0.45} /> : null))}
      <Hud frame={frame} fps={fps} n={scenes.length} total={durationInFrames} sceneIdx={idx} />
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 30, durationInFrames], [0, 0.1, 0.1, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
