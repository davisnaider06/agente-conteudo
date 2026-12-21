// Motion do perfil @davisnaider.ai: "Ninguém editou esse vídeo" (como um motion é feito em código com IA + Remotion).
// Roteiro: video/custom/ninguem-editou/roteiro.txt. Kit/área segura: ./kit.jsx.
import { AbsoluteFill, interpolate } from 'remotion';
import { C, CX, cl, lin, sp, mono, disp, cue, Label, Phone, Shell, sfxAtWord, Typed, BODY, DISPLAY, MONO, random } from './kit.jsx';

const Cross = ({ s = 40, c = C.red }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>;
const Check = ({ s = 40, c = C.ink }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>;

// trecho REAL deste arquivo (cena 2 e Shell), mostrado na tela
const CODE = [
  ['k', 'function '], ['f', 'S4'], ['p', '(P) {'], ['n', ''],
  ['c', '  // "o que, quando, cor, movimento"'], ['n', ''],
  ['k', '  const '], ['p', 'k = '], ['f', 'sp'], ['p', '(f, '], ['f', 'cue'], ['p', "(P, 'cor'), fps);"], ['n', ''],
  ['k', '  return '], ['p', '<'], ['f', 'Tag'], ['p', ' label='], ['s', '"COR"'], ['p', ' on={k} />;'], ['n', ''],
  ['p', '}'], ['n', ''], ['n', ''],
  ['k', 'export const '], ['f', 'NinguemEditou'], ['p', ' = (props) =>'], ['n', ''],
  ['p', '  <'], ['f', 'Shell'], ['p', ' {...props} SCENES={SCENES} />;'],
];
const COL = { k: '#9A9A9A', f: C.ink, p: '#C8C8C8', s: '#FFFFFF', c: '#6B6B6B' };
function Code({ f, at = 0, cps = 60, size = 30, w = 890, h = 560, x = 60, y = 640, title = 'NinguemEditou.jsx' }) {
  const n = Math.max(0, Math.floor(((f - at) / 30) * cps));
  let left = n;
  const lines = [[]];
  for (const [t, txt] of CODE) {
    if (t === 'n') { lines.push([]); continue; }
    if (left <= 0) break;
    const part = txt.slice(0, left); left -= txt.length;
    lines[lines.length - 1].push([t, part]);
  }
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 22, background: '#111215', border: `2px solid ${C.line}`, overflow: 'hidden', boxShadow: '0 30px 80px #000a' }}>
      <div style={{ height: 56, background: C.surf, display: 'flex', alignItems: 'center', gap: 10, padding: '0 22px' }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: 16, height: 16, borderRadius: 8, background: C.line }} />)}
        <span style={{ ...mono(18, C.mut, 2), textTransform: 'none', marginLeft: 14 }}>{title}</span>
      </div>
      <div style={{ padding: '24px 28px', fontFamily: MONO, fontSize: size, lineHeight: 1.5, whiteSpace: 'pre' }}>
        {lines.map((ln, i) => (
          <div key={i} style={{ display: 'flex' }}>
            <span style={{ width: 44, color: '#4a4a4a' }}>{i + 1}</span>
            {ln.map(([t, s], j) => <span key={j} style={{ color: COL[t] }}>{s}</span>)}
            {i === lines.length - 1 && Math.floor(f / 8) % 2 === 0 ? <span style={{ color: C.ink }}>▍</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function Timeline({ f }) {
  return (
    <div style={{ position: 'absolute', left: 60, top: 360, width: 890, height: 300, borderRadius: 22, background: C.surf, border: `2px solid ${C.line}`, overflow: 'hidden' }}>
      <div style={{ ...mono(18, C.mut, 3), padding: '16px 22px' }}>editor de vídeo · timeline</div>
      {[0, 1, 2, 3].map((r) => (
        <div key={r} style={{ position: 'relative', height: 46, margin: '0 22px 10px', background: '#111215', borderRadius: 8 }}>
          {[0, 1, 2].map((k) => <div key={k} style={{ position: 'absolute', left: 30 + k * 260 + r * 40, top: 6, width: 150 + random(`t${r}${k}`) * 80, height: 34, borderRadius: 6, background: r === 3 ? '#3a3d44' : '#2a2d33' }} />)}
        </div>
      ))}
      <div style={{ position: 'absolute', left: 120 + (f % 90) * 6, top: 50, width: 3, height: 240, background: C.ink }} />
    </div>
  );
}
function S1(P) { // ninguém editou -> código por IA
  const { f, fps } = P;
  const x = cue(P, 'ninguem', 1, 1.5), cod = cue(P, 'codigo', 0, 3.5);
  const k = sp(f, x, fps);
  return (
    <>
      <Label f={f} fps={fps}>bastidores</Label>
      <div style={{ opacity: 1 - lin(f, cod, cod + 10) * 0.7 }}><Timeline f={f} /></div>
      {f >= x ? <div style={{ position: 'absolute', left: CX, top: 510, transform: `translate(-50%,-50%) scale(${k})` }}><Cross s={280} /></div> : null}
      {f >= cod - 4 ? <Code f={f} at={cod - 4} cps={90} y={700} h={470} size={26} /> : null}
    </>
  );
}
function S2(P) { // três passos
  const { f, fps } = P;
  const k = sp(f, 0, fps, { damping: 12 });
  return (
    <>
      {[1, 2, 3].map((n, i) => {
        const a = sp(f, 2 + i * 4, fps);
        return <div key={n} style={{ position: 'absolute', left: 60 + i * 305, top: 420, width: 280, height: 560, borderRadius: 26, border: `3px solid ${i === 2 ? C.ink : C.line}`,
          background: i === 2 ? C.ink : C.surf, opacity: a, transform: `translateY(${(1 - a) * 80}px)`, display: 'flex', alignItems: 'center', justifyContent: 'center',
          ...disp(220, i === 2 ? C.bg : C.ink, 700) }}>{n}</div>;
      })}
      <div style={{ position: 'absolute', left: CX, top: 1060, transform: 'translateX(-50%)', opacity: k, ...mono(30, C.ink, 10) }}>passos</div>
    </>
  );
}
function StepHead({ f, fps, n, title }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: 60, top: 300, opacity: a, transform: `translateX(${(1 - a) * -50}px)`, display: 'flex', alignItems: 'center', gap: 24 }}>
      <div style={{ width: 110, height: 110, borderRadius: 55, background: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', ...disp(64, C.bg, 700) }}>{n}</div>
      <div><div style={mono(22, C.mut, 6)}>passo {n}</div><div style={{ ...disp(64, C.ink, 700), marginTop: 6 }}>{title}</div></div>
    </div>
  );
}
function S3(P) { // roteiro em texto
  const { f, fps } = P;
  const t = 'Ninguém editou esse vídeo. Ninguém abriu o After Effects. Ele foi escrito em código, por uma IA.';
  return (
    <>
      <StepHead f={f} fps={fps} n="1" title="o roteiro" />
      <div style={{ position: 'absolute', left: 60, top: 480, width: 890, height: 640, borderRadius: 22, background: '#F4F4F4', padding: 44, boxSizing: 'border-box', boxShadow: '0 30px 80px #000a' }}>
        <div style={mono(18, '#777', 3)}>roteiro.txt</div>
        <div style={{ fontFamily: BODY, fontSize: 52, lineHeight: 1.3, color: C.bg, marginTop: 26 }}><Typed text={t} f={f} at={8} cps={26} /></div>
      </div>
    </>
  );
}
const TAGS = [['o', 'O QUE ENTRA', 'texto'], ['quando', 'QUANDO', '00:03.20'], ['cor', 'COR', '#F4F4F4'], ['movimento', 'MOVIMENTO', 'mola, de baixo']];
function S4(P) { // frase vira cena
  const { f, fps } = P;
  const cl0 = cue(P, 'claude', 0, 1);
  const ca = sp(f, cl0, fps);
  return (
    <>
      <StepHead f={f} fps={fps} n="2" title="frase → cena" />
      <div style={{ position: 'absolute', left: 60, top: 470, width: 890, padding: '26px 32px', boxSizing: 'border-box', borderRadius: 20, border: `2px dashed ${C.mut}`, fontFamily: BODY, fontSize: 40, color: C.ink, lineHeight: 1.3 }}>
        "Ninguém editou esse vídeo."
      </div>
      <div style={{ position: 'absolute', left: 60, top: 600, opacity: ca, display: 'flex', alignItems: 'center', gap: 14, ...mono(22, C.ink, 4) }}>
        <div style={{ width: 4, height: 40, background: C.ink }} /> claude transforma em
      </div>
      {TAGS.map(([w, lab, val], i) => {
        const at = w === 'o' ? cue(P, 'entra', 0, 3) - 6 : cue(P, w, 0, 3 + i);
        const k = sp(f, at, fps);
        const row = Math.floor(i / 2), col = i % 2;
        return (
          <div key={i} style={{ position: 'absolute', left: 60 + col * 455, top: 680 + row * 230, width: 435, height: 205, borderRadius: 22, background: k > 0.5 ? C.ink : C.surf,
            border: `2px solid ${C.ink}`, opacity: k, transform: `scale(${0.8 + k * 0.2})`, padding: 28, boxSizing: 'border-box' }}>
            <div style={mono(20, '#555', 4)}>{lab}</div>
            <div style={{ ...disp(44, C.bg, 700), marginTop: 26, display: 'flex', alignItems: 'center', gap: 14 }}>
              {lab === 'COR' ? <div style={{ width: 44, height: 44, borderRadius: 10, background: C.bg }} /> : null}{val}
            </div>
          </div>
        );
      })}
    </>
  );
}
function S5(P) { // Remotion: vídeo como site; cada elemento é código
  const { f, fps } = P;
  const cada = cue(P, 'cada', 0, 4);
  const boxes = [[60, 300, 880, 90, '<Label />'], [60, 440, 880, 170, '<Browser />'], [60, 650, 880, 520, '<Code />']];
  const site = cue(P, 'site', 0, 3);
  return (
    <>
      <div style={{ position: 'absolute', left: 60, top: 300, ...disp(70, C.ink, 700) }}>Remotion</div>
      <div style={{ position: 'absolute', left: 60, top: 380, ...mono(20, C.mut, 4) }}>vídeo feito como um site</div>
      <div style={{ position: 'absolute', left: 60, top: 440, width: 890, height: 170, borderRadius: 18, background: C.surf, border: `2px solid ${C.line}`, overflow: 'hidden', opacity: lin(f, site - 6, site + 4) }}>
        <div style={{ height: 40, background: '#111215', display: 'flex', alignItems: 'center', padding: '0 16px', ...mono(16, C.mut, 1), textTransform: 'none' }}>localhost:3000 · preview</div>
        <div style={{ position: 'absolute', left: 40 + ((f * 6) % 700), top: 70, width: 160, height: 70, borderRadius: 12, background: C.ink }} />
      </div>
      <Code f={f + 200} at={0} cps={60} y={650} h={520} size={27} />
      {f >= cada ? boxes.map(([x, y, w, h, lab], i) => {
        const k = sp(f, cada + i * 8, fps);
        return (
          <div key={i} style={{ position: 'absolute', left: x - 8, top: y - 8, width: w + 8, height: h + 16, border: `3px solid ${C.ink}`, borderRadius: 14, opacity: k, boxShadow: '0 0 30px #ffffff44' }}>
            <div style={{ position: 'absolute', left: 10, top: -30, background: C.ink, padding: '2px 10px', borderRadius: 6, ...mono(16, C.bg, 1), textTransform: 'none' }}>{lab}</div>
          </div>
        );
      }) : null}
    </>
  );
}
function S6(P) { // render quadro a quadro
  const { f, fps, scene, t0 } = P;
  const len = Math.round((scene.end - t0) * fps);
  const p = lin(f, 6, Math.max(20, len - 10), (x) => x);
  const N = 48;
  return (
    <>
      <StepHead f={f} fps={fps} n="3" title="o render" />
      <div style={{ position: 'absolute', left: 60, top: 470, width: 890, display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 10 }}>
        {Array.from({ length: N }, (_, i) => {
          const on = i / N < p;
          return <div key={i} style={{ height: 136, borderRadius: 8, background: on ? (i % 5 === 0 ? C.ink : '#3a3d44') : C.surf, border: `1px solid ${on ? '#666' : C.line}`, opacity: on ? 1 : 0.6 }} />;
        })}
      </div>
      <div style={{ position: 'absolute', left: 60, top: 1100, width: 890 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={mono(24, C.ink, 3)}>quadro {String(Math.round(p * 1800)).padStart(4, '0')} / 1800</span>
          <span style={mono(24, C.mut, 3)}>1080 × 1920</span>
        </div>
        <div style={{ height: 14, borderRadius: 7, marginTop: 14, background: C.line }}><div style={{ width: `${p * 100}%`, height: '100%', borderRadius: 7, background: C.ink }} /></div>
      </div>
    </>
  );
}
const SWAP = ['#F4F4F4', '#FFD23F', '#3DA5FF', '#7CF29A', '#FF5A36'];
function S7(P) { // troca de cor ao vivo + texto mais rápido
  const { f, fps } = P;
  const peco = cue(P, 'peco', 0, 3.5), rap = cue(P, 'rapido', 0, 6);
  const ci = f < peco ? 0 : Math.min(SWAP.length - 1, 1 + Math.floor((f - peco) / 9));
  const acc = SWAP[ci];
  const hasRap = P.scene.words.some((w) => w.text.toLowerCase().startsWith('rápido'));
  const speed = f < rap ? 0 : lin(f, rap, rap + 8);
  const typedAt = rap + 2;
  return (
    <>
      <Label f={f} fps={fps}>pedido: "troca a cor"</Label>
      <div style={{ position: 'absolute', left: 60, top: 360, width: 890, height: 520, borderRadius: 26, background: C.surf, border: `3px solid ${acc}`, overflow: 'hidden', boxShadow: `0 0 70px ${acc}44` }}>
        <div style={{ position: 'absolute', left: 40, top: 40, ...mono(20, acc, 4) }}>cena 07</div>
        <div style={{ position: 'absolute', left: 40, top: 100, ...disp(96, acc, 700) }}>Título</div>
        <div style={{ position: 'absolute', left: 40, top: 230, width: 360, height: 26, borderRadius: 13, background: acc, opacity: 0.8 }} />
        <div style={{ position: 'absolute', left: 40, top: 280, width: 260, height: 26, borderRadius: 13, background: acc, opacity: 0.5 }} />
        <div style={{ position: 'absolute', right: 40, bottom: 40, width: 220, height: 220, borderRadius: 110, background: acc, transform: `scale(${1 + Math.sin(f / 8) * 0.04})` }} />
      </div>
      <div style={{ position: 'absolute', left: 60, top: 910, display: 'flex', gap: 14 }}>
        {SWAP.map((c, i) => <div key={i} style={{ width: 64, height: 64, borderRadius: 14, background: c, border: i === ci ? `4px solid ${C.ink}` : `4px solid transparent`, outline: i === ci ? `3px solid ${C.bg}` : 'none', outlineOffset: -7 }} />)}
      </div>
      {hasRap && f >= rap - 2 ? (
        <div style={{ position: 'absolute', left: 60, top: 1010, width: 890, opacity: lin(f, rap - 2, rap + 4) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={mono(20, C.mut, 4)}>velocidade do texto</span><span style={mono(20, C.ink, 3)}>{speed > 0.5 ? '2×' : '1×'}</span></div>
          <div style={{ height: 12, borderRadius: 6, marginTop: 12, background: C.line }}><div style={{ width: `${45 + speed * 50}%`, height: '100%', borderRadius: 6, background: C.ink }} /></div>
          <div style={{ marginTop: 18, fontFamily: DISPLAY, fontWeight: 700, fontSize: 40, color: acc }}><Typed text="Mesma coisa." f={f} at={typedAt} cps={40} /></div>
        </div>
      ) : null}
    </>
  );
}
function S8(P) { // custo
  const { f, fps } = P;
  const z = cue(P, 'zero', 0, 2), g = cue(P, 'gratuita', 0, 4), r = cue(P, 'render', 0, 5.5);
  const k = sp(f, z - 4, fps, { damping: 11 });
  const rows = [['Remotion', 'grátis', g], ['render', 'meu computador', r]];
  return (
    <>
      <Label f={f} fps={fps}>custo extra</Label>
      <div style={{ position: 'absolute', left: CX, top: 600, transform: `translate(-50%,-50%) scale(${0.7 + k * 0.3})`, opacity: k, ...disp(300, C.ink, 700), letterSpacing: -12, whiteSpace: 'nowrap' }}>
        <div style={{ ...mono(28, C.mut, 8), letterSpacing: 8, textAlign: 'center', marginBottom: 10 }}>praticamente</div><span style={{ fontSize: 130, letterSpacing: -4, verticalAlign: 'top', marginRight: 16 }}>R$</span>0
      </div>
      {rows.map(([a, b, at], i) => {
        const q = sp(f, at, fps);
        return (
          <div key={i} style={{ position: 'absolute', left: 60, top: 860 + i * 130, width: 890, height: 110, borderRadius: 18, background: C.surf, border: `2px solid ${C.line}`,
            opacity: q, transform: `translateX(${(1 - q) * -60}px)`, display: 'flex', alignItems: 'center', padding: '0 30px', boxSizing: 'border-box', gap: 20 }}>
            <Check s={44} /><span style={{ ...disp(44, C.ink, 700), flex: 1 }}>{a}</span><span style={mono(22, C.mut, 3)}>{b}</span>
          </div>
        );
      })}
    </>
  );
}
function S9(P) { // descrever com precisão
  const { f, fps } = P;
  const res = cue(P, 'resto', 0, 4);
  const t = 'Quero o título entrando de baixo, com uma mola, no instante em que eu falo "código". Branco, sem sombra.';
  return (
    <>
      <Label f={f} fps={fps}>a parte difícil</Label>
      <div style={{ position: 'absolute', left: 60, top: 360, width: 890, borderRadius: 26, background: C.surf, border: `2px solid ${C.ink}`, padding: 40, boxSizing: 'border-box' }}>
        <div style={mono(20, C.mut, 4)}>prompt</div>
        <div style={{ fontFamily: BODY, fontSize: 46, lineHeight: 1.32, color: C.ink, marginTop: 22, minHeight: 360 }}><Typed text={t} f={f} at={6} cps={34} /></div>
      </div>
      {f >= res ? <div style={{ position: 'absolute', left: 60, top: 1000, display: 'flex', alignItems: 'center', gap: 16, opacity: lin(f, res, res + 8) }}>
        <Check s={48} /><span style={mono(26, C.ink, 4)}>o resto, a IA faz</span></div> : null}
    </>
  );
}
function S10(P) { // me segue
  const { f, fps } = P;
  const a = sp(f, 0, fps);
  return (
    <>
      <div style={{ position: 'absolute', left: 60, top: 420, width: 890, opacity: a, transform: `translateY(${(1 - a) * 40}px)`, ...disp(110, C.ink, 700), letterSpacing: -4 }}>Os bastidores<br />dos próximos.</div>
      <div style={{ position: 'absolute', left: 60, top: 720, opacity: lin(f, 8, 16), ...mono(24, C.mut, 5) }}>todo vídeo daqui sai do código</div>
    </>
  );
}

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];
const ENTER = [null, 'flash', 'up', 'left', 'up', 'left', 'up', 'cut', 'left', 'up'];
const extra = ({ fps, scenes }) => [
  sfxAtWord(scenes, fps, 0, 'ninguem', 'glitch', 0.5, 0, 1), sfxAtWord(scenes, fps, 0, 'codigo', 'whoosh', 0.35, -4),
  sfxAtWord(scenes, fps, 3, 'entra', 'pop', 0.45, -6), sfxAtWord(scenes, fps, 3, 'quando', 'pop', 0.45), sfxAtWord(scenes, fps, 3, 'cor', 'pop', 0.45), sfxAtWord(scenes, fps, 3, 'movimento', 'pop', 0.45),
  sfxAtWord(scenes, fps, 4, 'cada', 'tick', 0.5), sfxAtWord(scenes, fps, 4, 'cada', 'tick', 0.5, 7), sfxAtWord(scenes, fps, 4, 'cada', 'tick', 0.5, 15),
  sfxAtWord(scenes, fps, 5, 'sessenta', 'riser', 0.3, -10), sfxAtWord(scenes, fps, 5, 'reels', 'ding', 0.35),
  sfxAtWord(scenes, fps, 6, 'peco', 'swipe', 0.4), sfxAtWord(scenes, fps, 6, 'peco', 'swipe', 0.4, 9), sfxAtWord(scenes, fps, 6, 'peco', 'swipe', 0.4, 18), sfxAtWord(scenes, fps, 6, 'peco', 'swipe', 0.4, 27),
  sfxAtWord(scenes, fps, 7, 'zero', 'impact', 0.55, -4), sfxAtWord(scenes, fps, 7, 'gratuita', 'pop', 0.4), sfxAtWord(scenes, fps, 7, 'render', 'pop', 0.4),
  sfxAtWord(scenes, fps, 8, 'resto', 'ding', 0.35),
];

export const NinguemEditou = (props) => <Shell {...props} SCENES={SCENES} ENTER={ENTER} extra={extra} />;
