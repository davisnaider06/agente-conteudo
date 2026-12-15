// Motion 1 de dezembro (Insert) REFEITO no estilo da referência "Estela" (15/12, pedido do cliente).
// Mesmo roteiro/voz de custom/dois-segundos (Fish clonada); o visual segue a referência plano a plano:
//   Estela 0-4s  texto 3 níveis + status mono + contador  -> fala 1 (2 segundos, contador de vídeos pulados)
//   Estela 4-8s  cronômetro "TEMPO DE ESPERA" + texto      -> fala 2 (tempo pra decidir, polegar)
//   Estela 16-19 balões de conversa em vidro               -> falas 3 e 7 (vídeo genérico, a pergunta)
//   Estela 9-13  esfera com anéis + nome no centro         -> fala 5 (3 jeitos)
//   Estela 19-23 barras 3D com a última ciano              -> fala 8 (conflito segura retenção)
//   Estela 23-28 logo espaçado + linha + slogan nos anéis  -> fim com o logo real da Insert
// Diferença consciente: falas 6 e 9 mostram filmes REAIS da Insert num painel de vidro (a ref não tem vídeo;
// é produtora de vídeo, então o portfólio entra no mesmo acabamento HUD).
// Props: { scenes: [{ narration, start, end, words }], voice, music, total }
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig, random } from 'remotion';
import {
  C, W, SANS, MONO, cl, lin, sp, glow, monoS, cueAt, useEstelaFonts, Backdrop, HudFrame, TextBlock, Status, Counter, Timer,
  OrbitSphere, Bubble, Bars3D, GlassMedia, Cam, Bloom,
} from './kit.jsx';
import { Sfx } from '../lib.jsx';

const LEAD = 8; // a fala entra na tela 8 quadros antes da voz
const LOGO_AT = 58.9; // segundos: cartão final

// ---------- falas ----------
function F1({ f, cue }) { // Você tem dois segundos. Depois disso, ninguém mais vê a sua marca.
  const dep = cue('depois', 0, 1.8);
  return (
    <AbsoluteFill>
      <Status f={f} at={2} text="00:00:02  ·  FEED AO VIVO" top={330} />
      <TextBlock f={f} start={6} top={700} lines={[{ t: 'Você tem' }, { t: '2 segundos.', kind: 'bold' }, { t: 'Depois disso,', kind: 'med', at: dep }, { t: 'ninguém mais vê.', kind: 'med', at: dep + 10 }]} />
      <Counter f={f} at={dep + 6} from={312} to={1248} over={80} label="VÍDEOS PULADOS" top={1380} />
      <Sfx at={6} name="riser" volume={0.25} />
      <Sfx at={dep + 6} name="tick" volume={0.35} />
    </AbsoluteFill>
  );
}
function F2({ f, cue }) { // No feed, o polegar decide antes de você terminar a primeira frase. E ele é rápido.
  const rap = cue('rapido', 0, 4);
  const fmt = (v) => { const cs = Math.max(0, Math.round(v)); return `00:0${Math.floor(cs / 100)}:${String(cs % 100).padStart(2, '0')}`; };
  return (
    <AbsoluteFill>
      <Timer f={f} at={4} label="TEMPO PARA DECIDIR" from={200} to={38} over={rap - 4} fmt={fmt} top={330} />
      <TextBlock f={f} start={12} top={760} lines={[{ t: 'No feed, o polegar' }, { t: 'decide antes', kind: 'bold' }, { t: 'da sua primeira frase.', kind: 'med' }]} />
      <Status f={f} at={rap} text="E ELE É RÁPIDO  ·  0,4 S POR VÍDEO" top={1330} />
      {[0, 1, 2, 3, 4, 5].map((i) => <Sfx key={i} at={8 + i * 18} name="tick" volume={0.18} />)}
    </AbsoluteFill>
  );
}
function F3({ f, cue }) { // logo girando, música calma e um bom dia, pessoal.
  const lg = cue('logo', 0, 2.4), mu = cue('musica', 0, 3.2), bd = cue('bom', 0, 4.2);
  return (
    <AbsoluteFill>
      <Status f={f} at={2} text="ABERTURA PADRÃO  ·  DETECTADA" top={300} color={C.mut} />
      <Bubble f={f} at={lg - 6} text="▶  logo girando…" x={110} y={420} w={560} typing={8} />
      <Bubble f={f} at={mu - 6} text="♪  música calma de fundo" x={330} y={560} w={640} typing={8} />
      <Bubble f={f} at={bd - 6} text="“Bom dia, pessoal!”" x={160} y={700} w={560} typing={8} />
      <TextBlock f={f} start={6} top={1060} lines={[{ t: 'E quase todo vídeo' }, { t: 'começa igual.', kind: 'bold' }]} />
      <Sfx at={lg - 6} name="pop" volume={0.35} /><Sfx at={mu - 6} name="pop" volume={0.35} /><Sfx at={bd - 6} name="pop" volume={0.35} />
    </AbsoluteFill>
  );
}
function F4({ f }) { // Pulado.
  const g = f < 22 ? 1 - f / 22 : 0;
  const jx = (random(`p${f}`) - 0.5) * 40 * g;
  const a = lin(f, 4, 10);
  return (
    <AbsoluteFill>
      <Status f={f} at={0} text="SKIP  ·  00:00:00" top={640} color={C.cy} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 790, textAlign: 'center', transform: `translateX(${jx}px) scale(${1.15 - a * 0.15 + f * 0.001})`, opacity: a }}>
        <span style={{ fontFamily: SANS, fontWeight: 800, fontSize: 210, color: C.cy, letterSpacing: -6, textShadow: `${12 * g}px 0 0 #ff2a6d, ${-12 * g}px 0 0 #2af5ff, ${glow(C.cy, 40)}` }}>Pulado.</span>
      </div>
      {g > 0 ? [0, 1, 2, 3].map((i) => (
        <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: 700 + random(`l${i}-${f}`) * 500, height: 6 + random(`h${i}-${f}`) * 22, background: `${C.cy}55`, transform: `translateX(${(random(`x${i}-${f}`) - 0.5) * 300}px)`, opacity: g }} />
      )) : null}
      <Sfx at={2} name="glitch" volume={0.55} /><Sfx at={4} name="impact" volume={0.5} />
    </AbsoluteFill>
  );
}
function F5({ f, cue }) { // Quem segura a atenção faz exatamente o contrário. E dá pra fazer isso de três jeitos, em qualquer vídeo.
  const tr = cue('tres', 0, 3.2);
  const a3 = sp(f, tr - 4, 30, { damping: 12, mass: 0.8 });
  return (
    <AbsoluteFill>
      <TextBlock f={f} start={4} top={330} size={0.82} lines={[{ t: 'Quem segura a atenção' }, { t: 'faz o contrário.', kind: 'bold' }]} />
      <OrbitSphere f={f} at={tr - 18} cy={1080} r={300}>
        <div style={{ opacity: Math.min(1, a3 * 1.3), transform: `scale(${0.7 + a3 * 0.3})`, filter: a3 < 0.95 ? `blur(${(1 - a3) * 14}px)` : undefined, textAlign: 'center' }}>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 230, color: C.ink, lineHeight: 0.9, letterSpacing: -6 }}>3</div>
          <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 104, color: C.cy, lineHeight: 1, textShadow: glow(C.cy, 30), letterSpacing: 2 }}>JEITOS</div>
        </div>
      </OrbitSphere>
      <Status f={f} at={tr + 20} text="EM QUALQUER VÍDEO  //  ONLINE" top={1530} color={C.mut} size={26} />
      <Sfx at={tr - 18} name="riser" volume={0.3} /><Sfx at={tr - 4} name="impact" volume={0.42} />
    </AbsoluteFill>
  );
}
function F6({ f, cue }) { // Primeiro: imagem em movimento já no primeiro quadro. ...
  const olho = cue('olho', 0, 3.2), nada = cue('nada', 0, 5);
  const ticks = Array.from({ length: 24 }, (_, i) => i);
  return (
    <AbsoluteFill>
      <GlassMedia f={f} at={2} src="clips/mar.mp4" y={300} label="01 // QUADRO 1">
        <div style={{ position: 'absolute', left: 30, right: 30, bottom: 24, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          {ticks.map((i) => <div key={i} style={{ flex: 1, height: i === 0 ? 30 : 14, background: i === 0 ? C.cy : '#ffffff55', boxShadow: i === 0 ? glow(C.cy, 10) : undefined }} />)}
        </div>
      </GlassMedia>
      <TextBlock f={f} start={14} top={950} lines={[{ t: 'Primeiro:' }, { t: 'movimento', kind: 'bold' }, { t: 'já no primeiro quadro.', kind: 'med' }]} />
      <Status f={f} at={olho} text="O OLHO SEGUE O QUE SE MEXE" top={1420} />
      <Status f={f} at={nada} text="TELA PARADA  =  PULADO" top={1475} color={C.mut} />
      <Sfx at={2} name="whoosh" volume={0.3} /><Sfx at={olho} name="tick" volume={0.3} /><Sfx at={nada} name="tick" volume={0.3} />
    </AbsoluteFill>
  );
}
function F7({ f, cue }) { // Segundo: uma pergunta que a pessoa responde na cabeça. Você lembra do cheiro do pão da sua avó? Pronto, ...
  const vl = cue('voce', 0, 3), pr = cue('pronto', 0, 5.5);
  return (
    <AbsoluteFill>
      <TextBlock f={f} start={4} top={300} size={0.9} lines={[{ t: 'Segundo:' }, { t: 'uma pergunta', kind: 'bold' }, { t: 'que a pessoa responde.', kind: 'med' }]} />
      <Bubble f={f} at={vl - 8} text="Você lembra do cheiro do pão da sua avó?" x={300} y={820} w={660} typing={10} />
      <Bubble f={f} at={pr - 10} side="out" text="…lembro. Parei pra pensar." x={120} y={1030} w={600} typing={14} />
      <Status f={f} at={pr + 8} text="ATENÇÃO  ·  RETIDA" top={1330} />
      <Sfx at={vl - 8} name="type" volume={0.4} /><Sfx at={vl + 2} name="pop" volume={0.35} /><Sfx at={pr + 4} name="ding" volume={0.3} />
    </AbsoluteFill>
  );
}
function F8({ f, cue }) { // Terceiro: um conflito. Alguém quer muito alguma coisa, e algo está no caminho. A gente fica pra ver quem ganha.
  const ag = cue('alguem', 0, 1.6), gf = cue('gente', 0, 4.8);
  return (
    <AbsoluteFill>
      <Bars3D f={f} at={ag - 10} top={300} values={[0.22, 0.3, 0.26, 0.42, 0.5, 0.64, 1]} label="RETENÇÃO" pct={212} />
      <TextBlock f={f} start={4} top={960} lines={[{ t: 'Terceiro:' }, { t: 'um conflito.', kind: 'bold' }, { t: 'A gente fica pra ver.', kind: 'med', at: gf - 4 }]} />
      <Sfx at={ag - 10} name="whoosh" volume={0.3} />{[0, 1, 2, 3, 4, 5, 6].map((i) => <Sfx key={i} at={ag - 4 + i * 4} name="tick" volume={0.15} />)}
    </AbsoluteFill>
  );
}
const REEL = ['clips/leoes.mp4', 'clips/trem.mp4', 'clips/menino.mp4', 'clips/vila.mp4', 'clips/criancas.mp4', 'clips/agua.mp4'];
function F9({ f, cue, fps }) { // É assim que a Insert pensa cada filme que entrega: o primeiro segundo já é cena.
  const per = 18;
  const k = Math.min(REEL.length - 1, Math.floor(Math.max(0, f - 2) / per));
  return (
    <AbsoluteFill>
      <GlassMedia f={f} at={2} y={300} label={`INSERT // FILME 0${k + 1}`}>
        {REEL.map((s, i) => (i === k ? (
          <Sequence key={i} from={2 + i * per} layout="none">
            <AbsoluteFill><GlassClip src={s} /></AbsoluteFill>
          </Sequence>
        ) : null))}
      </GlassMedia>
      <TextBlock f={f} start={10} top={950} lines={[{ t: 'Na Insert,' }, { t: 'o 1º segundo', kind: 'bold' }, { t: 'já é cena.', kind: 'med', at: cue('primeiro', 0, 2) }]} />
      {REEL.map((_, i) => <Sfx key={i} at={2 + i * per} name="shutter" volume={0.18} />)}
    </AbsoluteFill>
  );
}
function GlassClip({ src }) {
  return <OffthreadVideo src={staticFile(src)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'saturate(0.85) contrast(1.05)' }} />;
}
function F10({ f, cue }) { // Escreve aqui nos comentários a primeira frase do vídeo da sua marca, que a gente te diz se ela passa dos dois segundos.
  const pf = cue('primeira', 0, 1.4), dg = cue('gente', 0, 3.2);
  const txt = 'Minha primeira frase é…';
  const n = Math.floor(interpolate(f, [pf, pf + 30], [0, txt.length], cl));
  const a = lin(f, 2, 16);
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 110, right: 110, top: 380, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 12}px)` : undefined }}>
        <div style={{ ...monoS(22, C.cy, 7), marginBottom: 16 }}>COMENTÁRIOS  ·  AO VIVO</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '28px 30px', borderRadius: 16, background: '#0B2230e6', border: `1.5px solid ${C.cy}66`, boxShadow: `0 0 40px ${C.cy}22` }}>
          <div style={{ width: 64, height: 64, borderRadius: 32, background: `linear-gradient(135deg, ${C.cy}, #1A6F8F)` }} />
          <div style={{ fontFamily: SANS, fontSize: 40, color: C.ink }}>{txt.slice(0, n)}<span style={{ opacity: Math.floor(f / 8) % 2 ? 1 : 0, color: C.cy }}>|</span></div>
        </div>
      </div>
      <TextBlock f={f} start={8} top={820} lines={[{ t: 'Comenta aqui' }, { t: 'a 1ª frase', kind: 'bold' }, { t: 'do vídeo da sua marca.', kind: 'med' }]} />
      <Status f={f} at={dg} text="A GENTE DIZ SE PASSA DOS 2 SEGUNDOS" top={1330} />
      {Array.from({ length: 8 }, (_, i) => <Sfx key={i} at={pf + i * 4} name="type" volume={0.25} />)}
    </AbsoluteFill>
  );
}
function Logo({ f }) {
  const a = lin(f, 6, 26), ln = lin(f, 16, 40), tg = lin(f, 26, 44);
  return (
    <AbsoluteFill>
      <OrbitSphere f={f} at={0} cy={960} r={320} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 880, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Img src={staticFile('logo.png')} style={{ width: 860, opacity: a, filter: `${a < 0.98 ? `blur(${(1 - a) * 16}px) ` : ''}drop-shadow(0 0 24px ${C.cy}66)`, transform: `scale(${0.94 + a * 0.06 + f * 0.0006})` }} />
        <div style={{ width: 700 * ln, height: 3, marginTop: 40, background: `linear-gradient(90deg, #0000, ${C.cy}, #0000)`, boxShadow: glow(C.cy, 10) }} />
        <div style={{ marginTop: 34, fontFamily: SANS, fontWeight: 300, fontSize: 46, color: C.ink, opacity: tg, filter: tg < 0.98 ? `blur(${(1 - tg) * 10}px)` : undefined }}>Filmes com inteligência artificial.</div>
      </div>
      <Sfx at={4} name="impact" volume={0.5} />
    </AbsoluteFill>
  );
}
const FALAS = [F1, F2, F3, F4, F5, F6, F7, F8, F9, F10];

export function DoisSegundosEstela({ scenes, voice, music, total }) {
  useEstelaFonts();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const starts = scenes.map((s, i) => (i === 0 ? 0 : Math.round(s.start * fps) - LEAD));
  const logoF = Math.round(LOGO_AT * fps);
  const bounds = [...starts, logoF];
  const segs = [...FALAS.slice(0, scenes.length).map((Comp, i) => ({ Comp, from: bounds[i], len: bounds[i + 1] - bounds[i], scene: scenes[i] })),
    { Comp: Logo, from: logoF, len: durationInFrames - logoF, scene: null }];
  // clarão: pico em cada troca
  const bloom = Math.max(0, ...bounds.slice(1).map((b) => interpolate(frame, [b - 6, b, b + 8], [0, 1, 0], cl)));
  const glitchHud = Math.max(0, ...bounds.slice(1).map((b) => interpolate(frame, [b - 2, b, b + 4], [0, 1, 0], cl)));
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop frame={frame} />
      {segs.map(({ Comp, from, len, scene }, i) => (
        <Sequence key={i} from={from} durationInFrames={len}>
          <SceneWrap Comp={Comp} len={len} scene={scene} t0={from / fps} fps={fps} first={i === 0} last={i === segs.length - 1} dir={i % 2 ? -1 : 1} />
        </Sequence>
      ))}
      <Bloom k={bloom} />
      <HudFrame frame={frame} fps={fps} brand="INSERT" glitch={glitchHud} />
      {bounds.slice(1).map((b, i) => <Sfx key={`w${i}`} at={b - 7} name="whoosh" volume={0.38} />)}
      {bounds.slice(1).map((b, i) => <Sfx key={`g${i}`} at={b - 1} name="glitch" volume={0.16} />)}
      {voice ? <Audio src={staticFile(voice)} /> : null}
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 20, durationInFrames - 45, durationInFrames], [0, 0.13, 0.13, 0], cl)} /> : null}
    </AbsoluteFill>
  );
}
function SceneWrap({ Comp, len, scene, t0, fps, first, last, dir }) {
  const f = useCurrentFrame();
  const cue = (w, n = 0, fb = 0) => (scene ? cueAt(scene, t0, fps, w, n, fb) : 0);
  return (
    <Cam f={f} len={last ? len + 999 : len} first={first} dir={dir}>
      <Comp f={f} cue={cue} fps={fps} len={len} />
    </Cam>
  );
}
