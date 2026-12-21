// Motion do perfil @davisnaider.ai: "Criei uma IA que posta vídeos sozinha. O cliente detestou." (história real, sem nome do cliente)
// Roteiro: video/custom/ia-reprovada/roteiro.txt. Kit/área segura: ./kit.jsx.
import { AbsoluteFill, interpolate } from 'remotion';
import { C, CX, cl, lin, sp, mono, disp, cue, Label, Node, Phone, Stamp, Shell, sfxAtWord, BODY, DISPLAY, MONO, random } from './kit.jsx';

const Check = ({ s = 40, c = C.ink }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>;
const Cross = ({ s = 40, c = C.red }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="3.2" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>;

/** Post falso no celular: barra "postando" -> post publicado */
function AutoPost({ f, fps, post }) {
  const prog = lin(f, 6, post);
  const done = f >= post;
  const a = sp(f, post, fps);
  return (
    <AbsoluteFill style={{ padding: 34, paddingTop: 80, boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 52, height: 52, borderRadius: 26, background: C.ink }} />
        <div style={{ ...mono(18, C.ink, 2), textTransform: 'none' }}>cliente.oficial</div>
      </div>
      {!done ? (
        <div style={{ marginTop: 200, textAlign: 'center' }}>
          <div style={mono(20, C.mut, 4)}>IA postando sozinha</div>
          <div style={{ marginTop: 26, height: 12, borderRadius: 6, background: C.line }}><div style={{ width: `${prog * 100}%`, height: '100%', borderRadius: 6, background: C.ink }} /></div>
          <div style={{ ...mono(18, C.mut, 2), marginTop: 18 }}>{Math.round(prog * 100)}%</div>
        </div>
      ) : (
        <div style={{ marginTop: 26, opacity: a, transform: `scale(${0.9 + a * 0.1})` }}>
          <div style={{ height: 420, borderRadius: 16, background: `linear-gradient(160deg, #3a3d44, #16181b)`, position: 'relative', overflow: 'hidden' }}>
            {[0, 1, 2].map((k) => <div key={k} style={{ position: 'absolute', left: 30 + k * 20, top: 60 + k * 90, width: 200 - k * 40, height: 26, borderRadius: 13, background: '#ffffff22' }} />)}
            <div style={{ position: 'absolute', right: 24, bottom: 20, ...mono(16, C.ink, 2) }}>▶ reel</div>
          </div>
          <div style={{ ...mono(18, C.ink, 2), marginTop: 18, textTransform: 'none' }}>postado · sem revisão</div>
        </div>
      )}
    </AbsoluteFill>
  );
}

function S1(P) { // criei uma IA que posta sozinha... o cliente detestou
  const { f, fps } = P;
  const hate = cue(P, 'detestou', 0, 4.5);
  const post = Math.min(hate - 30, cue(P, 'sozinha', 0, 2.5) + 10);
  return (
    <>
      <Label f={f} fps={fps}>projeto real · 2026</Label>
      <Phone f={f} tilt={1} x={CX - 190} y={420} w={380}><AutoPost f={f} fps={fps} post={post} /></Phone>
      <div style={{ position: 'absolute', left: 60, top: 340, opacity: lin(f, 4, 14), ...mono(22, C.ink, 4) }}>agente de IA</div>
      <div style={{ position: 'absolute', left: 60, top: 376, opacity: lin(f, 8, 18), ...mono(18, C.mut, 3) }}>roteiro · imagem · voz · post</div>
      <Stamp f={f} at={hate} fps={fps} text="REPROVADO" y={800} size={112} />
      {f >= hate ? <div style={{ position: 'absolute', left: CX, top: 940, transform: 'translateX(-50%)', opacity: lin(f, hate + 8, hate + 16), ...mono(24, C.red, 6) }}>— primeiro cliente</div> : null}
    </>
  );
}

const STEPS = [['roteiro', 'ROTEIRO', '01'], ['imagens', 'IMAGEM', '02'], ['voz', 'VOZ', '03'], ['postava', 'POSTAR', '04']];
function Pipeline({ P, ons, bad = 0, shake = 0 }) {
  const { f } = P;
  return (
    <>
      {STEPS.map(([, t, n], i) => {
        const y = 400 + i * 175;
        const jx = shake ? (random(`sx${i}-${f}`) - 0.5) * shake : 0;
        return (
          <div key={i}>
            <Node x={CX - 230 + jx} y={y} w={460} h={128} title={t} sub={`etapa ${n}`} on={ons[i]} bad={bad} />
            {i < 3 ? <div style={{ position: 'absolute', left: CX - 2, top: y + 128, width: 4, height: 47, background: ons[i + 1] > 0.5 ? (bad ? C.red : C.ink) : C.line }} /> : null}
          </div>
        );
      })}
    </>
  );
}
function S2(P) { // pipeline automático, ninguém tocava
  const { f, fps } = P;
  const ons = STEPS.map(([w]) => lin(f, cue(P, w, 0, 1), cue(P, w, 0, 1) + 6));
  const none = cue(P, 'ninguem', 0, 4);
  const b = sp(f, none, fps);
  return (
    <>
      <Label f={f} fps={fps}>100% automático</Label>
      <Pipeline P={P} ons={ons} />
      {f >= none ? (
        <div style={{ position: 'absolute', left: CX, top: 1120, transform: `translate(-50%,-50%) scale(${0.8 + b * 0.2})`, opacity: b, display: 'flex', alignItems: 'center', gap: 16,
          padding: '14px 28px', border: `2px solid ${C.ink}`, borderRadius: 14, background: C.bg }}>
          <span style={mono(24, C.ink, 4)}>revisões humanas:</span><span style={disp(44, C.ink)}>0</span>
        </div>
      ) : null}
    </>
  );
}
function S3(P) { // o problema estava aí
  const { f, fps } = P;
  const at = cue(P, 'problema', 0, 0.5);
  const bad = f >= at ? 1 : 0;
  const k = sp(f, at, fps);
  return (
    <>
      <Label f={f} fps={fps}>o erro</Label>
      <div style={{ opacity: 1 - lin(f, at + 4, at + 14) * 0.6 }}><Pipeline P={P} ons={[1, 1, 1, 1]} bad={bad} shake={bad ? 10 * (1 - lin(f, at, at + 20)) : 0} /></div>
      {bad ? (
        <div style={{ position: 'absolute', left: CX, top: 740, transform: `translate(-50%,-50%) scale(${k})`, width: 300, height: 300, borderRadius: 150, background: C.red,
          display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 120px ${C.red}88`, ...disp(220, '#fff', 700) }}>!</div>
      ) : null}
    </>
  );
}

/** Personagem que vira cachorro (SVG simples) */
function Morph({ k }) {
  return (
    <svg width={260} height={240} viewBox="0 0 260 240">
      <g opacity={1 - k}>
        <circle cx="130" cy="80" r="46" fill={C.ink} />
        <path d="M60 230a70 70 0 0 1 140 0z" fill={C.ink} />
      </g>
      <g opacity={k}>
        <ellipse cx="130" cy="110" rx="62" ry="56" fill={C.ink} />
        <ellipse cx="72" cy="92" rx="20" ry="44" fill={C.mut} transform="rotate(-18 72 92)" />
        <ellipse cx="188" cy="92" rx="20" ry="44" fill={C.mut} transform="rotate(18 188 92)" />
        <ellipse cx="130" cy="138" rx="30" ry="22" fill="#d9d9d9" />
        <ellipse cx="130" cy="126" rx="12" ry="9" fill={C.bg} />
        <circle cx="108" cy="98" r="7" fill={C.bg} /><circle cx="152" cy="98" r="7" fill={C.bg} />
        <path d="M95 168q35 70 70 0z" fill={C.ink} />
      </g>
    </svg>
  );
}
function S4(P) { // defeitos
  const { f, fps } = P;
  const mm = cue(P, 'mais', 0, 2);
  const items = [
    ['roteiro', 'roteiro sem nexo'],
    ['imagem', 'imagem ≠ fala'],
    ['personagem', 'personagem → cachorro'],
  ];
  const a0 = sp(f, 0, fps);
  return (
    <>
      <Label f={f} fps={fps}>fazia tudo · mais ou menos</Label>
      {/* medidor de qualidade */}
      <div style={{ position: 'absolute', left: 60, top: 350, width: 890, opacity: a0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={mono(20, C.mut, 4)}>qualidade</span><span style={mono(20, C.red, 4)}>{Math.round(interpolate(f, [mm, mm + 20], [92, 41], cl))}%</span></div>
        <div style={{ height: 14, borderRadius: 7, marginTop: 12, background: C.line }}><div style={{ width: `${interpolate(f, [mm, mm + 20], [92, 41], cl)}%`, height: '100%', borderRadius: 7, background: f > mm + 6 ? C.red : C.ink }} /></div>
      </div>
      {items.map(([w, txt], i) => {
        const at = cue(P, w, 0, 3 + i * 1.5);
        const k = sp(f, at, fps);
        const y = 480 + i * 230;
        return f >= at - 1 ? (
          <div key={i} style={{ position: 'absolute', left: 60, top: y, width: 890, height: 200, borderRadius: 24, background: C.surf, border: `3px solid ${C.line}`,
            opacity: k, transform: `translateX(${(1 - k) * -80}px)`, display: 'flex', alignItems: 'center', padding: '0 34px', boxSizing: 'border-box', gap: 30 }}>
            <Cross s={64} />
            <div style={{ flex: 1, ...disp(50, C.ink, 700), letterSpacing: -1.2 }}>{txt}</div>
            {i === 2 ? <div style={{ width: 200, display: 'flex', justifyContent: 'center', transform: 'scale(0.7)' }}><Morph k={lin(f, at + 18, at + 34)} /></div> : null}
            {i === 0 ? <div style={{ width: 180 }}>{[0, 1, 2].map((r) => <div key={r} style={{ height: 12, marginTop: 12, borderRadius: 6, width: `${50 + random(`l${r}${Math.floor(f / 6)}`) * 50}%`, background: C.mut }} />)}</div> : null}
            {i === 1 ? <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><div style={{ width: 70, height: 70, borderRadius: 10, background: C.mut }} /><span style={disp(48, C.red)}>≠</span><div style={{ width: 70, height: 70, borderRadius: 35, border: `4px solid ${C.mut}` }} /></div> : null}
          </div>
        ) : null;
      })}
    </>
  );
}
function S5(P) { // três lições
  const { f, fps } = P;
  const k = sp(f, 0, fps, { damping: 12 });
  const ry = interpolate(f, [0, 60], [70, -8], cl);
  return (
    <>
      <div style={{ position: 'absolute', left: CX, top: 720, transform: `translate(-50%,-50%) perspective(1400px) rotateY(${ry}deg) scale(${0.6 + k * 0.4})`, opacity: k,
        ...disp(720, 'transparent', 700), WebkitTextStroke: `6px ${C.ink}`, lineHeight: 1 }}>3</div>
      <div style={{ position: 'absolute', left: CX, top: 1080, transform: 'translateX(-50%)', opacity: lin(f, 10, 20), ...mono(30, C.ink, 10) }}>lições</div>
    </>
  );
}
function LessonHead({ f, fps, n, title }) {
  const a = sp(f, 0, fps);
  return (
    <div style={{ position: 'absolute', left: 60, top: 300, width: 890, opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
        <span style={{ ...disp(150, 'transparent', 700), WebkitTextStroke: `3px ${C.ink}` }}>{n}</span>
        <span style={mono(24, C.mut, 6)}>lição</span>
      </div>
      <div style={{ ...disp(64, C.ink, 700), marginTop: 18, letterSpacing: -2, lineHeight: 1.02 }}>{title}</div>
    </div>
  );
}
function S6(P) { // lição 1: automatizar tudo de primeira
  const { f, fps } = P;
  const auto = interpolate(f, [16, 70], [10, 100], cl);
  const q = interpolate(auto, [10, 40, 100], [80, 78, 30], cl);
  const Bar = ({ y, label, v, red }) => (
    <div style={{ position: 'absolute', left: 60, top: y, width: 890 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={mono(22, C.mut, 4)}>{label}</span><span style={mono(22, red ? C.red : C.ink, 3)}>{Math.round(v)}%</span></div>
      <div style={{ height: 22, borderRadius: 11, marginTop: 14, background: C.line }}><div style={{ width: `${v}%`, height: '100%', borderRadius: 11, background: red ? C.red : C.ink }} /></div>
    </div>
  );
  return (
    <>
      <LessonHead f={f} fps={fps} n="01" title="Automatizar tudo de primeira." />
      <Bar y={760} label="automação" v={auto} />
      <Bar y={900} label="qualidade" v={q} red={q < 50} />
      <div style={{ position: 'absolute', left: 60, top: 1060, opacity: lin(f, 60, 72), ...mono(24, C.red, 4) }}>mais rápido ≠ melhor</div>
    </>
  );
}
function S7(P) { // lição 2: poucos e bons
  const { f, fps } = P;
  const pc = cue(P, 'poucos', 0, 2.5);
  const k = lin(f, pc - 4, pc + 14);
  const many = Array.from({ length: 24 }, (_, i) => i);
  return (
    <>
      <LessonHead f={f} fps={fps} n="02" title="Poucos e bons." />
      {many.map((i) => {
        const col = i % 6, row = Math.floor(i / 6);
        const keep = i === 7 || i === 9 || i === 20;
        const x0 = 60 + col * 150, y0 = 650 + row * 130;
        const tgt = keep ? (i === 7 ? 0 : i === 9 ? 1 : 2) : -1;
        const x1 = 60 + tgt * 305, y1 = 720;
        const a = sp(f, 4 + i * 0.8, fps);
        const x = keep ? interpolate(k, [0, 1], [x0, x1]) : x0, y = keep ? interpolate(k, [0, 1], [y0, y1]) : y0;
        const w = keep ? interpolate(k, [0, 1], [130, 280]) : 130, h = keep ? interpolate(k, [0, 1], [110, 380]) : 110;
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 14, background: keep && k > 0.5 ? C.ink : C.surf2,
            border: `2px solid ${keep && k > 0.5 ? C.ink : C.line}`, opacity: a * (keep ? 1 : 1 - k), display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 18, boxSizing: 'border-box' }}>
            {keep && k > 0.7 ? <span style={{ ...mono(20, C.bg, 3), opacity: lin(f, pc + 10, pc + 18) }}>▶ ótimo</span> : null}
          </div>
        );
      })}
    </>
  );
}
function S8(P) { // lição 3: IA produz, pessoa decide
  const { f, fps } = P;
  const ia = cue(P, 'produz', 0, 1), pes = cue(P, 'pessoa', 0, 3);
  const a = sp(f, ia, fps), b = sp(f, pes, fps);
  const Col = ({ x, k, tag, title, children, hi }) => (
    <div style={{ position: 'absolute', left: x, top: 690, width: 430, height: 400, borderRadius: 26, background: hi ? C.ink : C.surf, border: `3px solid ${hi ? C.ink : C.line}`,
      opacity: k, transform: `translateY(${(1 - k) * 60}px)`, padding: 34, boxSizing: 'border-box' }}>
      <div style={mono(22, hi ? '#555' : C.mut, 5)}>{tag}</div>
      <div style={{ ...disp(66, hi ? C.bg : C.ink, 700), marginTop: 14 }}>{title}</div>
      {children}
    </div>
  );
  return (
    <>
      <LessonHead f={f} fps={fps} n="03" title="Quem decide é uma pessoa." />
      <Col x={60} k={a} tag="IA" title="produz">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 30 }}>{Array.from({ length: 12 }, (_, i) => <div key={i} style={{ width: 54, height: 54, borderRadius: 10, background: C.surf2, opacity: lin(f, ia + i * 2, ia + i * 2 + 4) }} />)}</div>
      </Col>
      <Col x={520} k={b} tag="PESSOA" title="decide" hi>
        <div style={{ display: 'flex', gap: 14, marginTop: 40 }}>
          <div style={{ flex: 1, height: 84, borderRadius: 16, background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Check s={36} /><span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, color: C.ink }}>vai</span></div>
          <div style={{ flex: 1, height: 84, borderRadius: 16, border: `3px solid ${C.bg}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Cross s={34} c={C.bg} /><span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, color: C.bg }}>não</span></div>
        </div>
      </Col>
    </>
  );
}
function S9(P) { // fluxo novo
  const { f, fps } = P;
  const cues = [cue(P, 'crio', 0, 0.5), cue(P, 'reviso', 0, 2.5), cue(P, 'aprova', 0, 4)];
  const ap = cue(P, 'postar', 0, 6);
  const chato = cue(P, 'chato', 0, 8);
  const tit = [['eu + IA', 'criamos'], ['eu', 'reviso'], ['cliente', 'aprova']];
  const press = f >= ap ? sp(f, ap, fps, { damping: 9 }) : 0;
  return (
    <>
      <Label f={f} fps={fps}>o fluxo de hoje</Label>
      {tit.map(([s, t], i) => {
        const k = sp(f, cues[i], fps);
        return (
          <div key={i} style={{ opacity: k, transform: `translateX(${(1 - k) * -60}px)` }}>
            <Node x={60} y={360 + i * 175} w={470} h={128} title={t} sub={s} on={k} />
            {i < 2 ? <div style={{ position: 'absolute', left: 293, top: 360 + i * 175 + 128, width: 4, height: 47, background: C.ink }} /> : null}
          </div>
        );
      })}
      <Phone x={590} y={420} w={300} f={f}>
        <AbsoluteFill style={{ padding: 22, paddingTop: 70, boxSizing: 'border-box' }}>
          <div style={{ height: 250, borderRadius: 12, background: 'linear-gradient(160deg,#3a3d44,#16181b)' }} />
          <div style={{ ...mono(14, C.mut, 2), marginTop: 14, textTransform: 'none' }}>novo vídeo pronto</div>
          <div style={{ marginTop: 18, height: 70, borderRadius: 14, background: press > 0.5 ? C.surf2 : C.ink, color: press > 0.5 ? C.ink : C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            fontFamily: DISPLAY, fontWeight: 700, fontSize: 28, transform: `scale(${1 - (press > 0 && press < 0.6 ? 0.06 : 0)})`, opacity: lin(f, cues[2], cues[2] + 6) }}>
            {press > 0.5 ? <><Check s={26} />Postado</> : 'Aprovar'}
          </div>
          <div style={{ marginTop: 10, height: 60, borderRadius: 14, border: `2px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...mono(16, C.mut, 2), opacity: lin(f, cues[2], cues[2] + 6) }}>pedir ajuste</div>
        </AbsoluteFill>
      </Phone>
      <div style={{ position: 'absolute', left: 60, top: 1040, opacity: lin(f, chato, chato + 8), ...mono(22, C.ink, 4) }}>IA: trabalho chato · eu: decisões</div>
    </>
  );
}
function S10(P) { // comece pequeno
  const { f, fps } = P;
  const peq = cue(P, 'pequeno', 0, 2), meio = cue(P, 'meio', 0, 4);
  const a = sp(f, peq - 6, fps), b = sp(f, meio - 4, fps);
  const h0 = sp(f, 0, fps);
  return (
    <>
      <div style={{ position: 'absolute', left: 60, top: 300, width: 890, opacity: h0 * (1 - lin(f, peq - 8, peq) * 0.6), transform: `translateY(${(1 - h0) * 30}px)`, ...disp(56, C.mut, 500), letterSpacing: -1.5 }}>Se você está construindo com IA:</div>
      <div style={{ position: 'absolute', left: 60, top: 420, width: 890, opacity: a, transform: `translateY(${(1 - a) * 40}px)`, ...disp(120, C.ink, 700), letterSpacing: -4 }}>Comece<br />pequeno.</div>
      <div style={{ position: 'absolute', left: 60, top: 720, width: 890, opacity: b, display: 'flex', alignItems: 'center', gap: 18 }}>
        <div style={{ flex: 1, height: 100, borderRadius: 20, border: `3px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...mono(22, C.mut, 4) }}>IA</div>
        <div style={{ width: 200, height: 130, borderRadius: 20, background: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', ...disp(34, C.bg, 700), transform: `scale(${0.9 + b * 0.1})` }}>alguém</div>
        <div style={{ flex: 1, height: 100, borderRadius: 20, border: `3px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...mono(22, C.mut, 4) }}>post</div>
      </div>
      <div style={{ position: 'absolute', left: 60, top: 880, opacity: b, ...mono(22, C.mut, 4) }}>alguém no meio do caminho</div>
    </>
  );
}

const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];
const ENTER = [null, 'up', 'cut', 'left', 'flash', 'up', 'left', 'up', 'left', 'up'];
const extra = ({ fps, scenes }) => [
  sfxAtWord(scenes, fps, 0, 'detestou', 'impact', 0.7, 0),
  sfxAtWord(scenes, fps, 0, 'sozinha', 'ding', 0.25, 6),
  ...['roteiro', 'imagens', 'voz', 'postava'].map((w) => sfxAtWord(scenes, fps, 1, w, 'tick', 0.5)),
  sfxAtWord(scenes, fps, 1, 'ninguem', 'pop', 0.45),
  sfxAtWord(scenes, fps, 2, 'problema', 'glitch', 0.6),
  sfxAtWord(scenes, fps, 3, 'roteiro', 'pop', 0.45), sfxAtWord(scenes, fps, 3, 'imagem', 'pop', 0.45), sfxAtWord(scenes, fps, 3, 'personagem', 'pop', 0.45),
  sfxAtWord(scenes, fps, 3, 'cachorro', 'glitch', 0.4),
  sfxAtWord(scenes, fps, 6, 'poucos', 'whoosh', 0.35, -4),
  sfxAtWord(scenes, fps, 7, 'produz', 'pop', 0.45), sfxAtWord(scenes, fps, 7, 'pessoa', 'pop', 0.45),
  sfxAtWord(scenes, fps, 8, 'crio', 'tick', 0.5), sfxAtWord(scenes, fps, 8, 'reviso', 'tick', 0.5), sfxAtWord(scenes, fps, 8, 'aprova', 'tick', 0.5), sfxAtWord(scenes, fps, 8, 'postar', 'ding', 0.4),
  sfxAtWord(scenes, fps, 9, 'meio', 'pop', 0.45),
];

export const IaReprovada = (props) => <Shell {...props} SCENES={SCENES} ENTER={ENTER} extra={extra} />;
