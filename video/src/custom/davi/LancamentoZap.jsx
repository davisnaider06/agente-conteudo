// Filme de lançamento do agente de WhatsApp para PMEs (perfil @davisnaider.ai, 21/12).
// Formato da referência "olha o nível de edição do Claude pro vídeo de lançamento do meu app" (app de treino, 44s):
// filme 16:9 tocado em tela cheia no Mac e filmado com o celular. 3 cores (destaque, preto, branco), mascote como
// logo, uma frase curta por plano, cada uma com um movimento próprio, cortes no ritmo da trilha.
// Tudo trocável por props: name, accent, cta, tagline (paleta/nome/CTA ainda em escolha pelo Davi).
// Mapa (s): 0-4.6 roleta de dias | 4.6-8.2 linha que pulsa "Dessa vez, não." | 8.2-12 mascote nasce, zoom nos olhos
// 12-16.4 conversa respondida em segundos | 16.4-20.4 agenda | 20.4-23.6 anel do orçamento | 23.6-27 "visto" riscado
// 27-31.2 campo de mensagem digitado + resposta | 31.2-35 "24 horas" + texto em órbita | 35-39 roleta de horas
// 39-44 nome gigante com reflexo + tagline + CTA.
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, Easing } from 'remotion';

export const LANCAMENTO_SECONDS = 44;
const FPS = 30;
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const eOut = Easing.bezier(0.16, 1, 0.3, 1);
const eIO = Easing.bezier(0.65, 0, 0.35, 1);
const eBack = Easing.bezier(0.34, 1.5, 0.64, 1);
const it = (t, a, b, x, y, e = eOut) => interpolate(t, [a, b], [x, y], { ...cl, easing: e });
const UI = 'Inter', BIG = 'Anton';
const INK = '#0B0B0C', PAPER = '#F2F2F0', MUT = '#8A8A8A';

function shade(hex, k) { // k<0 escurece, k>0 clareia
  const n = parseInt(hex.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const m = c.map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k));
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------ mascote: balão de conversa com dois olhos
export function Mascot({ size = 300, body = INK, eye = '#FFFFFF', blink = 0, look = 0, happy = 0, style }) {
  const eh = 70 * (1 - blink * 0.92);
  return (
    <svg width={size} height={size} viewBox="0 0 300 300" style={style}>
      <path d="M150 28c80 0 132 46 132 112s-52 112-132 112c-16 0-31-2-45-6l-58 30c-7 4-15-3-12-11l16-44C27 201 18 172 18 140 18 74 70 28 150 28z" fill={body} />
      {happy > 0.5 ? (
        <g fill="none" stroke={eye} strokeWidth="18" strokeLinecap="round">
          <path d={`M${98 + look} 150q22-30 44 0`} /><path d={`M${158 + look} 150q22-30 44 0`} />
        </g>
      ) : (
        <g fill={eye}>
          <rect x={104 + look} y={140 - eh / 2} width="34" height={eh} rx="17" transform={`rotate(-6 ${121 + look} 140)`} />
          <rect x={162 + look} y={140 - eh / 2} width="34" height={eh} rx="17" transform={`rotate(-6 ${179 + look} 140)`} />
        </g>
      )}
    </svg>
  );
}
const blinkAt = (t, at) => (t > at && t < at + 0.16 ? Math.sin(((t - at) / 0.16) * Math.PI) : 0);

const K = 1.3; // textos maiores: o filme é filmado da tela com o celular
const Txt = ({ children, size = 44, color = '#fff', w = 500, style }) => (
  <div style={{ fontFamily: UI, fontWeight: w, fontSize: size * K, color, letterSpacing: -size * K * 0.02, whiteSpace: 'nowrap', ...style }}>{children}</div>
);
// texto que sai do desfoque
const Blur = ({ t, at, children, out = 99, ...p }) => {
  const a = it(t, at, at + 0.45, 0, 1) * it(t, out, out + 0.3, 1, 0);
  return <Txt {...p} style={{ opacity: a, filter: `blur(${(1 - a) * 14}px)`, transform: `translateY(${(1 - a) * 18}px)`, ...(p.style || {}) }}>{children}</Txt>;
};
const Grad = ({ A, light = 0.25, dark = -0.35, x = 30, y = 20 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(120% 90% at ${x}% ${y}%, ${shade(A, light)} 0%, ${A} 45%, ${shade(A, dark)} 100%)` }} />
);
const Center = ({ children, style }) => <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', ...style }}>{children}</AbsoluteFill>;

// ------------------------------------------------------------ 1. roleta de dias (0-4.6)
const DAYS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
function S1({ t, A }) {
  // roleta gira rápido e assenta em "segunda", depois em "sexta"
  const pos = t < 2.3 ? it(t, 0, 1.0, 9, 14, eOut) : it(t, 2.3, 2.9, 14, 18, eOut); // índice contínuo
  const line = t < 2.3 ? ['Toda ', ' você promete.'] : ['Toda ', ' fica no vácuo.'];
  const zoom = it(t, 0, 4.6, 1.08, 1.0, eIO);
  const exitY = it(t, 4.15, 4.6, 0, -1080, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill style={{ transform: `translateY(${exitY}px)` }}>
      <Grad A={A} />
      <Center style={{ transform: `scale(${zoom})` }}>
        <div style={{ position: 'relative', width: 1920, height: 1080 }}>
          {Array.from({ length: 24 }, (_, i) => {
            const d = i - pos; if (Math.abs(d) > 5) return null;
            const isC = Math.abs(d) < 0.5;
            return (
              <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: 540 + d * 96 - 40, textAlign: 'center', opacity: isC ? 0 : 0.55 - Math.abs(d) * 0.09,
                filter: `blur(${Math.min(6, Math.abs(d - Math.round(d)) * 10)}px)`, fontFamily: UI, fontWeight: 500, fontSize: 60, color: '#fff', letterSpacing: -1 }}>{DAYS[i % 7]}</div>
            );
          })}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 540 - 46, display: 'flex', justifyContent: 'center', whiteSpace: 'pre', fontFamily: UI, fontWeight: 600, fontSize: 76, color: '#fff', letterSpacing: -1.5 }}>
            <span>{line[0]}</span><span style={{ fontWeight: 700 }}>{DAYS[Math.round(pos) % 7]}</span><span>{line[1]}</span>
          </div>
        </div>
      </Center>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 2. linha que pulsa (4.6-8.2)
function S2({ t, A }) {
  const pts = [];
  const beat = (x, c, amp) => { const d = (x - c) / 26; return Math.abs(d) < 3 ? amp * Math.exp(-d * d) * Math.sin(d * 4.2) : 0; };
  const p1 = it(t, 0.5, 1.0, 0, 1), p2 = it(t, 1.9, 2.3, 0, 1);
  const travel = it(t, 0.3, 3.0, -200, 2100, Easing.linear);
  for (let x = 0; x <= 1920; x += 6) {
    let y = beat(x, 960, 260 * p1 * (1 - it(t, 1.0, 1.6, 0, 0.85)));
    y += beat(x, travel, 120) + beat(x, travel - 760, 90 * p2);
    pts.push(`${x},${540 - y}`);
  }
  const glow = it(t, 0.5, 1.2, 0, 1) * it(t, 3.2, 3.6, 1, 0);
  const lineOn = it(t, 0, 0.4, 0, 1);
  return (
    <AbsoluteFill style={{ background: '#050506' }}>
      <AbsoluteFill style={{ background: `radial-gradient(40% 55% at 50% 50%, ${A}66, transparent 70%)`, opacity: glow }} />
      <svg width="1920" height="1080" style={{ position: 'absolute', opacity: lineOn }}>
        <defs><filter id="gl"><feGaussianBlur stdDeviation="6" /></filter></defs>
        <polyline points={pts.join(' ')} fill="none" stroke={A} strokeWidth="10" opacity="0.5" filter="url(#gl)" />
        <polyline points={pts.join(' ')} fill="none" stroke={shade(A, 0.35)} strokeWidth="4" />
        <rect x={960 - 380} y={485} width={760} height={110} fill="#050506" opacity={it(t, 1.15, 1.3, 0, 1)} />
      </svg>
      <Center>
        <div style={{ display: 'flex', gap: 14, fontFamily: UI, fontWeight: 600, fontSize: 84, letterSpacing: -2 }}>
          <span style={{ color: '#fff', opacity: it(t, 1.2, 1.5, 0, 1), filter: `blur(${it(t, 1.2, 1.5, 10, 0)}px)` }}>Dessa vez,</span>
          <span style={{ color: A, opacity: it(t, 2.0, 2.2, 0, 1), transform: `scale(${it(t, 2.0, 2.4, 1.6, 1, eBack)})`, display: 'inline-block' }}>não.</span>
        </div>
      </Center>
      {/* linha fecha em dois traços antes do mascote */}
      <AbsoluteFill style={{ background: '#050506', opacity: it(t, 3.05, 3.25, 0, 1) }}>
        <div style={{ position: 'absolute', top: 538, height: 4, background: '#fff', left: it(t, 3.2, 3.55, 560, 900), width: it(t, 3.2, 3.55, 360, 50) }} />
        <div style={{ position: 'absolute', top: 538, height: 4, background: '#fff', right: it(t, 3.2, 3.55, 560, 900), width: it(t, 3.2, 3.55, 360, 50) }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 3. mascote nasce (8.2-12)
function S3({ t, A }) {
  const pop = it(t, 0, 0.5, 0.2, 1, eBack);
  const wob = Math.sin(t * 9) * it(t, 0, 0.8, 6, 0);
  const zoom = it(t, 1.5, 2.2, 1, 3.4, eIO);
  const ring = it(t, 0.05, 0.9, 0, 1);
  return (
    <AbsoluteFill>
      <Grad A={A} x={it(t, 0, 3.8, 20, 70)} y={30} />
      <div style={{ position: 'absolute', left: 960 - 700 * ring, top: 540 - 700 * ring, width: 1400 * ring, height: 1400 * ring, borderRadius: '50%', border: `3px solid #ffffff`, opacity: 0.35 * (1 - ring) }} />
      <Center style={{ transform: `scale(${zoom}) translateY(${it(t, 1.5, 2.2, 0, 30)}px)` }}>
        <Mascot size={420} blink={blinkAt(t, 1.0) + blinkAt(t, 3.1)} look={it(t, 0.6, 0.9, 0, -10) + it(t, 1.2, 1.4, 0, 14)} style={{ transform: `scale(${pop}) rotate(${wob}deg)` }} />
      </Center>
      <Center style={{ paddingTop: 680 }}>
        <Blur t={t} at={2.3} size={50} w={600}>Sua atendente no WhatsApp.</Blur>
      </Center>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ chat helpers
const Bubble = ({ me, children, a = 1, w = 700, accent, size = 44 }) => (
  <div style={{ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: w, padding: '18px 26px', borderRadius: 30, borderBottomRightRadius: me ? 8 : 30, borderBottomLeftRadius: me ? 30 : 8,
    background: me ? accent : '#1D1D20', color: me ? INK : '#fff', fontFamily: UI, fontWeight: 500, fontSize: size, letterSpacing: -0.5, lineHeight: 1.25,
    opacity: a, transform: `translateY(${(1 - a) * 40}px) scale(${0.9 + a * 0.1})`, transformOrigin: me ? 'right bottom' : 'left bottom' }}>{children}</div>
);
const Dots = ({ t, color = '#fff', s = 14 }) => (
  <div style={{ display: 'flex', gap: s * 0.7 }}>{[0, 1, 2].map((i) => <div key={i} style={{ width: s, height: s, borderRadius: s, background: color, opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 10 - i * 0.9)) }} />)}</div>
);

// ------------------------------------------------------------ 4. responde em segundos (12-16.4)
function S4({ t, A }) {
  const msgs = [
    { at: 0.25, me: false, tx: 'Oi! Vocês abrem sábado?' },
    { at: 0.95, me: true, tx: 'Abrimos sim, das 9h às 14h.' },
    { at: 1.7, me: false, tx: 'Quanto fica o corte + barba?' },
    { at: 2.3, me: true, tx: 'R$ 65. Quer que eu já reserve?' },
  ];
  const scroll = it(t, 1.5, 2.6, 0, -150);
  const secs = Math.min(3, Math.floor(it(t, 0.3, 2.4, 0, 3.99, Easing.linear)));
  return (
    <AbsoluteFill style={{ background: '#08080A' }}>
      <div style={{ position: 'absolute', left: 140, top: 0, bottom: 0, width: 860, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, transform: `translateY(${scroll}px)` }}>
        {msgs.map((m, i) => (t > m.at - 0.35 && t < m.at && m.me) ? <div key={i} style={{ alignSelf: 'flex-end', padding: '22px 28px', borderRadius: 30, background: '#1D1D20' }}><Dots t={t} color={A} /></div>
          : <Bubble key={i} me={m.me} accent={A} a={it(t, m.at, m.at + 0.3, 0, 1, eBack)}>{m.tx}</Bubble>)}
      </div>
      <div style={{ position: 'absolute', left: 1090, top: 330, width: 760 }}>
        <Blur t={t} at={0.6} size={30} color={MUT} w={500}>tempo de resposta</Blur>
        <div style={{ fontFamily: BIG, fontSize: 230, color: '#fff', lineHeight: 1, marginTop: 10, opacity: it(t, 0.6, 0.9, 0, 1) }}>
          0{secs}<span style={{ color: A }}>s</span>
        </div>
        <Blur t={t} at={2.7} size={52} w={600} style={{ marginTop: 20 }}>Responde em segundos.</Blur>
      </div>
      <AbsoluteFill style={{ background: PAPER, clipPath: `circle(${it(t, 4.05, 4.4, 0, 120, Easing.in(Easing.cubic))}% at 50% 50%)` }} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 5. agenda (16.4-20.4)
function S5({ t, A }) {
  const days = ['seg', 'ter', 'qua', 'qui', 'sex'];
  const hours = ['09:00', '10:30', '13:00', '15:30', '17:00'];
  const pick = [3, 3]; // qui 15:30
  const cur = it(t, 0.9, 1.9, 0, 1, eIO);
  const cx = interpolate(cur, [0, 1], [0, pick[0]]), cy = interpolate(cur, [0, 1], [0, pick[1]]);
  const ok = it(t, 2.0, 2.3, 0, 1, eBack);
  const camZ = it(t, 0, 4, 1.0, 1.12, Easing.linear);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Center style={{ transform: `scale(${camZ})` }}>
        <div style={{ position: 'relative', width: 5 * 190, height: 80 + 5 * 96 }}>
          {days.map((d, i) => <div key={d} style={{ position: 'absolute', left: i * 190, width: 170, top: 0, textAlign: 'center', fontFamily: UI, fontWeight: 600, fontSize: 28, color: i === 3 ? INK : MUT, opacity: it(t, 0.05 * i, 0.3 + 0.05 * i, 0, 1) }}>{d}</div>)}
          {days.map((_, i) => hours.map((h, j) => {
            const busy = (i * 7 + j * 3) % 4 === 0 && !(i === 3 && j === 3);
            const a = it(t, 0.1 + (i + j) * 0.04, 0.4 + (i + j) * 0.04, 0, 1);
            const sel = i === 3 && j === 3 ? ok : 0;
            return (
              <div key={`${i}-${j}`} style={{ position: 'absolute', left: i * 190, top: 70 + j * 96, width: 170, height: 78, borderRadius: 18, opacity: a, transform: `scale(${0.8 + a * 0.2 + sel * 0.08})`,
                background: sel > 0.1 ? A : busy ? '#E3E3E0' : '#fff', border: `2px solid ${sel > 0.1 ? A : '#E3E3E0'}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: UI, fontWeight: 600, fontSize: 26, color: sel > 0.1 ? INK : busy ? '#B5B5B2' : INK, textDecoration: busy ? 'line-through' : 'none' }}>{sel > 0.5 ? '15:30 ✓' : h}</div>
            );
          }))}
          {/* cursor */}
          <div style={{ position: 'absolute', left: cx * 190 + 120, top: 70 + cy * 96 + 46, opacity: it(t, 0.7, 0.9, 0, 1) * it(t, 2.4, 2.6, 1, 0), transform: `scale(${t > 1.9 && t < 2.1 ? 0.8 : 1})` }}>
            <svg width="44" height="44" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill={INK} stroke="#fff" strokeWidth="1.5" /></svg>
          </div>
        </div>
      </Center>
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Blur t={t} at={2.3} size={54} color={INK} w={600}>Agenda o horário.</Blur>
      </div>
      <div style={{ position: 'absolute', bottom: 110, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}>
        <Blur t={t} at={2.8} size={30} color={MUT} w={500}>Quinta, 15:30 · confirmado com o cliente</Blur>
      </div>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 6. anel do orçamento (20.4-23.6)
function S6({ t, A }) {
  const p = it(t, 0.2, 1.6, 0, 1, eIO);
  const val = Math.round(p * 1240);
  const R = 340, C2 = 2 * Math.PI * R;
  const flip = t > 2.2;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Center>
        <svg width="800" height="800" style={{ position: 'absolute', transform: `rotate(${-90 + t * 8}deg)` }}>
          <circle cx="400" cy="400" r={R} fill="none" stroke={INK} strokeWidth={flip ? 4 : 14} strokeDasharray={`${C2} ${C2}`} strokeDashoffset={flip ? 0 : C2 * (0.02 + 0.98 * p) * -1 + C2} opacity={flip ? it(t, 2.2, 2.5, 0, 1) : 1} />
          {!flip && <circle cx="400" cy="400" r={R} fill="none" stroke={A} strokeWidth="14" strokeDasharray={`${C2 * p * 0.62} ${C2}`} strokeLinecap="round" />}
        </svg>
        {!flip ? (
          <div style={{ textAlign: 'center' }}>
            <Txt size={30} color={MUT} style={{ opacity: it(t, 0.2, 0.5, 0, 1) }}>orçamento enviado</Txt>
            <Txt size={80} color={INK} w={700} style={{ marginTop: 6 }}>R$ {val.toLocaleString('pt-BR')}</Txt>
            <Blur t={t} at={1.4} size={30} color={A} w={600} style={{ marginTop: 8 }}>fechado ✓</Blur>
          </div>
        ) : (
          <Blur t={t} at={2.35} size={46} color={INK} w={600}>Cliente no vácuo?</Blur>
        )}
      </Center>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 7. "visto" riscado (23.6-27)
function S7({ t, A }) {
  const z = it(t, 0, 0.5, 1.5, 1, eOut);
  const x1 = it(t, 0.6, 0.85, 0, 1, Easing.in(Easing.quad)), x2 = it(t, 0.85, 1.1, 0, 1, Easing.in(Easing.quad));
  const fat = it(t, 1.5, 1.95, 0, 1, Easing.in(Easing.cubic));
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <Center style={{ transform: `scale(${z})`, filter: `blur(${it(t, 0, 0.4, 10, 0)}px)` }}>
        <div style={{ width: 760, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ alignSelf: 'flex-end', padding: '22px 30px', borderRadius: 30, borderBottomRightRadius: 8, background: '#DCDCD8', fontFamily: UI, fontWeight: 500, fontSize: 40, color: INK }}>Oi, ainda tem horário hoje?</div>
          <Txt size={26} color={MUT} style={{ alignSelf: 'flex-end' }}>visto às 14:02 · sem resposta há 2 dias</Txt>
        </div>
      </Center>
      <svg width="1920" height="1080" style={{ position: 'absolute' }}>
        <line x1="380" y1="140" x2={380 + 1160 * x1} y2={140 + 800 * x1} stroke={A} strokeWidth={10 + fat * 260} strokeLinecap="round" />
        <line x1="1540" y1="140" x2={1540 - 1160 * x2} y2={140 + 800 * x2} stroke={A} strokeWidth={10 + fat * 260} strokeLinecap="round" />
      </svg>
      <AbsoluteFill style={{ background: A, opacity: it(t, 1.85, 2.0, 0, 1) }}>
        <Grad A={A} x={70} y={30} />
        <Center>
          <Blur t={t} at={2.05} out={3.0} size={56} w={600}>Ninguém fica no vácuo.</Blur>
        </Center>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 8. campo de mensagem (27-31.2)
function S8({ t, A, name }) {
  const q = 'Tem horário amanhã cedo?';
  const n = Math.floor(it(t, 0.5, 1.5, 0, q.length, Easing.linear));
  const sent = it(t, 1.75, 2.1, 0, 1, eIO);
  const reply = it(t, 2.65, 2.95, 0, 1, eBack);
  const inW = it(t, 0, 0.45, 80, 1300, eOut);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      {/* campo */}
      <div style={{ position: 'absolute', left: 960 - inW / 2, top: interpolate(sent, [0, 1], [500, 250]), width: inW * interpolate(sent, [0, 1], [1, 0.48]), height: 104, borderRadius: 52,
        background: sent > 0.5 ? INK : '#fff', boxShadow: '0 10px 40px #0000001a', display: 'flex', alignItems: 'center', padding: '0 34px', gap: 20, overflow: 'hidden', boxSizing: 'border-box',
        marginLeft: interpolate(sent, [0, 1], [0, inW * 0.26]) }}>
        <Txt size={34} color={sent > 0.5 ? '#fff' : n ? INK : '#B0B0AC'} w={500}>{n ? q.slice(0, n) : `Escreva para ${name}...`}{sent < 0.5 && Math.floor(t * 3) % 2 ? '|' : ''}</Txt>
        <div style={{ flex: 1 }} />
        {sent < 0.5 && <div style={{ width: 52, height: 52, borderRadius: 26, background: A, opacity: inW > 900 ? 1 : 0, transform: `scale(${t > 1.6 && t < 1.75 ? 0.8 : 1})` }} />}
      </div>
      {t > 2.1 && t < 2.65 && <div style={{ position: 'absolute', left: 420, top: 440 }}><Dots t={t} color={A} s={20} /></div>}
      <div style={{ position: 'absolute', left: 300, top: 380, display: 'flex', alignItems: 'center', gap: 28, opacity: reply, transform: `translateY(${(1 - reply) * 30}px)` }}>
        <Mascot size={120} blink={blinkAt(t, 3.4)} />
        <Txt size={40} color={INK} w={500}>Tenho às 8h e às 9h30. Qual prefere?</Txt>
      </div>
      <div style={{ position: 'absolute', left: 448, top: 560, display: 'flex', gap: 22 }}>
        {['08:00', '09:30'].map((h, i) => {
          const a = it(t, 3.0 + i * 0.15, 3.3 + i * 0.15, 0, 1, eBack); const tap = i === 1 && t > 3.75;
          return <div key={h} style={{ padding: '18px 34px', borderRadius: 40, border: `3px solid ${tap ? A : '#D9D9D5'}`, background: tap ? A : '#fff', fontFamily: UI, fontWeight: 600, fontSize: 42, color: INK, opacity: a, transform: `scale(${a * (tap && t < 3.9 ? 0.92 : 1)})` }}>{h}{tap ? '  ✓' : ''}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 9. 24 horas (31.2-35)
function S9({ t, A }) {
  const pill = t < 0.9;
  const word = '24 HORAS';
  const shown = Math.min(word.length, Math.floor(it(t, 0.9, 1.25, 2, word.length + 0.99, Easing.linear)));
  const roll = it(t, 1.6, 2.2, 1300, 0, eOut);
  const orbit = it(t, 2.3, 2.6, 0, 1);
  const ringTxt = '24H • 7 DIAS • SEM FOLGA • ';
  return (
    <AbsoluteFill style={{ background: pill ? '#050506' : A }}>
      {pill ? (
        <Center><div style={{ padding: '14px 36px', borderRadius: 40, background: A, fontFamily: UI, fontWeight: 600, fontSize: 34, color: INK, transform: `scale(${it(t, 0, 0.3, 0.4, 1, eBack)})` }}>{t < 0.45 ? '24h' : '24h por dia'}</div></Center>
      ) : (
        <>
          <Grad A={A} x={30} y={70} />
          <Center style={{ opacity: it(t, 2.2, 2.4, 1, 0) }}>
            <div style={{ fontFamily: BIG, fontSize: 330, color: '#fff', letterSpacing: 4, transform: `translateX(${it(t, 0.9, 2.2, 40, -40, Easing.linear)}px)` }}>{word.slice(0, shown)}</div>
          </Center>
          <Center style={{ transform: `translateX(${roll}px) rotate(${-roll * 0.25}deg)` }}>
            <Mascot size={330} blink={blinkAt(t, 3.0)} />
          </Center>
          <Center style={{ opacity: orbit }}>
            <svg width="760" height="760" viewBox="0 0 760 760" style={{ transform: `rotate(${t * 40}deg) scale(${0.85 + orbit * 0.15})` }}>
              <defs><path id="orb" d="M380 380m-300 0a300 300 0 1 1 600 0a300 300 0 1 1 -600 0" /></defs>
              <text fontFamily={BIG} fontSize="66" fill={INK} letterSpacing="6"><textPath href="#orb">{ringTxt.repeat(2)}</textPath></text>
            </svg>
          </Center>
          <Center style={{ paddingTop: 560 }}><Blur t={t} at={2.6} size={40} w={600}>Inclusive às 3 da manhã.</Blur></Center>
        </>
      )}
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 10. roleta de momentos (35-39)
const WHEN = ['segunda', 'terça', 'sábado', 'domingo', 'feriado', 'Natal', 'Réveillon', 'madrugada'];
function S10({ t, A }) {
  const pos = it(t, 0, 2.3, 0, WHEN.length - 1, eIO);
  const split = it(t, 0.2, 2.3, 1080, 0, eIO); // tela clara vira destaque e depois escura (como a referência)
  const dark = it(t, 1.4, 2.3, 1080, 0, eIO);
  const end = t > 2.5;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1080 - split, background: A }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1080 - dark, background: '#060607' }} />
      {!end && WHEN.map((w, i) => {
        const d = i - pos; if (Math.abs(d) > 4) return null;
        const y = 540 + d * 90;
        const onDark = y > dark, onA = y > split;
        return <div key={w} style={{ position: 'absolute', left: 0, right: 0, top: y - 34, textAlign: 'center', fontFamily: UI, fontWeight: Math.abs(d) < 0.5 ? 700 : 500, fontSize: Math.abs(d) < 0.5 ? 60 : 44,
          color: onDark || onA ? '#fff' : INK, opacity: 1 - Math.min(0.85, Math.abs(d) * 0.3), filter: `blur(${Math.min(5, Math.abs(d) * 1.5)}px)` }}>{w}</div>;
      })}
      {/* régua lateral */}
      {!end && Array.from({ length: 40 }, (_, i) => <div key={i} style={{ position: 'absolute', left: 60, top: ((i * 30 - pos * 90) % 1200 + 1200) % 1200 - 60, width: i % 5 ? 18 : 34, height: 3, background: i % 5 ? '#ffffff55' : A }} />)}
      {end && (
        <AbsoluteFill style={{ background: PAPER }}>
          <Center><Blur t={t} at={2.55} size={52} color={INK} w={500}>O ano inteiro.</Blur></Center>
          <AbsoluteFill style={{ background: '#000', opacity: it(t, 3.55, 3.65, 0, 1) }}>
            <div style={{ position: 'absolute', top: 538, height: 4, left: 0, width: it(t, 3.6, 3.95, 0, 1920), background: '#fff' }} />
          </AbsoluteFill>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ 11. nome gigante (39-44)
function S11({ t, A, name, tagline, cta }) {
  // Nome em Inter Display (mesma família do resto do filme), peso 800, tracking apertado, sentence case.
  const letters = name.split('');
  const flash = it(t, 0, 0.12, 1, 0);
  const peek = it(t, 1.4, 1.9, 0, 1, eBack);
  const NAMEF = 'Inter Display', FS = 380;
  const word = (refl) => letters.map((ch, i) => {
    const a = it(t, 0.05 + i * 0.07, 0.5 + i * 0.07, 0, 1, eOut);
    return <span key={i} style={{ fontFamily: NAMEF, fontWeight: 800, fontSize: FS, lineHeight: 1, letterSpacing: -FS * 0.045, color: '#FFFFFF', display: 'inline-block', opacity: a,
      filter: refl ? 'none' : `blur(${(1 - a) * 18}px)`, transform: `translateY(${(1 - a) * 60}px)`, textShadow: refl ? 'none' : `0 0 50px ${A}cc, 0 0 140px ${A}88` }}>{ch}</span>;
  });
  return (
    <AbsoluteFill style={{ background: '#050806' }}>
      <AbsoluteFill style={{ background: `radial-gradient(70% 70% at 50% 30%, ${shade(A, 0.1)} 0%, ${shade(A, -0.5)} 45%, #050806 85%)`, opacity: 0.9 }} />
      <AbsoluteFill style={{ background: `repeating-conic-gradient(from ${t * 6}deg at 50% 20%, #ffffff0d 0deg 4deg, transparent 4deg 13deg)`, opacity: 0.6 }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 180, display: 'flex', justifyContent: 'center' }}>
        <div style={{ position: 'relative', display: 'flex', paddingRight: FS * 0.05 }}>
          {word(false)}
          {/* mascote espiando atrás da última letra */}
          <div style={{ position: 'absolute', right: -150, top: 30 - peek * 90, opacity: peek > 0.02 ? 1 : 0 }}>
            <Mascot size={170} body="#0B140E" eye="#FFFFFF" blink={blinkAt(t, 2.8)} happy={t > 3.6 ? 1 : 0} />
          </div>
        </div>
      </div>
      {/* reflexo */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 180 + FS * 0.96, display: 'flex', justifyContent: 'center', transform: 'scaleY(-0.5)', transformOrigin: 'top', opacity: 0.18, filter: 'blur(4px)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, #000 100%)' }}>
        <div style={{ display: 'flex', paddingRight: FS * 0.05 }}>{word(true)}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <Blur t={t} at={1.9} size={40} w={600}>{tagline}</Blur>
        <Blur t={t} at={2.6} size={32} color={shade(A, 0.35)} w={600}>{cta}</Blur>
      </div>
      <AbsoluteFill style={{ background: '#fff', opacity: flash }} />
    </AbsoluteFill>
  );
}

// ------------------------------------------------------------ montagem
const CUTS = [
  [0, 4.6, S1], [4.6, 8.2, S2], [8.2, 12.0, S3], [12.0, 16.4, S4], [16.4, 20.4, S5], [20.4, 23.6, S6],
  [23.6, 27.0, S7], [27.0, 31.2, S8], [31.2, 35.0, S9], [35.0, 39.0, S10], [39.0, 44.0, S11],
];
// SFX (s, nome, volume)
const FX = [
  [0.0, 'riser', 0.35], [2.3, 'tick', 0.5], [4.15, 'whoosh', 0.6], [5.1, 'pop', 0.4], [6.6, 'impact', 0.5], [7.4, 'swipe', 0.5],
  [8.2, 'pop', 0.8], [9.7, 'whoosh', 0.5], [12.25, 'pop', 0.4], [12.95, 'pop', 0.4], [13.7, 'pop', 0.4], [14.3, 'pop', 0.4], [16.05, 'whoosh', 0.5],
  [18.3, 'tick', 0.6], [18.4, 'ding', 0.35], [20.4, 'swipe', 0.5], [21.8, 'ding', 0.3], [24.2, 'swipe', 0.6], [24.45, 'swipe', 0.6], [25.45, 'impact', 0.6],
  [27.5, 'type', 0.3], [27.9, 'type', 0.3], [28.3, 'type', 0.3], [28.75, 'whoosh', 0.4], [29.65, 'pop', 0.6], [30.75, 'tick', 0.6],
  [31.2, 'pop', 0.6], [32.1, 'glitch', 0.35], [32.8, 'whoosh', 0.6], [35.0, 'riser', 0.3], [37.5, 'swipe', 0.4], [38.6, 'whoosh', 0.5], [39.0, 'impact', 0.9], [40.5, 'pop', 0.5],
];

export function LancamentoZap({ name = 'Stella', accent = '#25D366', tagline = 'Sua atendente no WhatsApp.', cta = 'Link na bio.', music = null, voice = [], mute = false }) {
  const frame = useCurrentFrame();
  const T = frame / FPS;
  const A = accent;
  return (
    <AbsoluteFill style={{ background: '#000', overflow: 'hidden' }}>
      {CUTS.map(([a, b, S], i) => (T >= a && T < b ? <S key={i} t={T - a} A={A} name={name} tagline={tagline} cta={cta} /> : null))}
      {!mute && music && <Audio src={staticFile(music)} volume={voice.length ? 0.32 : 0.6} />}
      {!mute && voice.map((v, i) => (
        <Sequence key={'v' + i} from={Math.round(v.at * FPS)} layout="none"><Audio src={staticFile(v.src)} volume={1} /></Sequence>
      ))}
      {!mute && FX.map(([s, n, v], i) => (
        <Sequence key={i} from={Math.round(s * FPS)} durationInFrames={60} layout="none"><Audio src={staticFile(`sfx2/${n}.wav`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
}
