// Comercial da INSERT recriado plano a plano a partir da referência "SaveClip...AQO29VS9" (comercial de banco digital
// filmado no monitor, 35,5s, 16:9). Mesmos ícones e o mesmo motion; troca só a paleta (navy #030817 + ciano #4FC8FF,
// Archivo) e o conteúdo (Insert). Mapa da referência (s):
//  0.00-0.50 tela cheia na cor da marca, frase gigante correndo p/ esquerda   | 0.50-1.60 "mês inteiro" + celular subindo, ícones flutuando
//  1.60-5.73 celular à esquerda, título à direita troca 3x (última palavra colorida), notificações empilham, moedas entram à direita
//  5.73-8.00 "Agora" sai do blur letra a letra + frase digitada; moeda rola embaixo  | 8.00-8.40 chicote p/ esquerda
//  8.40-12.2 "Abre o [logo]"; câmera desce, caixa 3D sobe, busca digitada, tampa abre, moeda entra, chips "+R$" e "Rendendo"
// 12.2-15.9 lista à esquerda (bolinha anda) + cartão à direita troca a cada item  | 15.9-17.4 ícones em órbita + "No automático" com chave
// 17.4-20.0 celular de tela de bloqueio: "De dia." / "De noite." (fundo escuro) / "No fim de semana."
// 20.0-22.7 cartão + roleta de palavras (moedas empilhando, caixa, escudo)        | 22.7-25.7 contador gigante rolando + barras + notificação
// 25.7-28.2 frase digitada com chips flutuando e brilho no centro                 | 28.2-30.4 "o roxinho (moeda) cuida do seu dinheiro."
// 30.4-32.2 moeda cresce e vira a tela, logo desenhado                           | 32.2-35.5 assinatura + linha pequena embaixo.
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, Easing } from 'remotion';

export const INSERT_PLAY_SECONDS = 35.5;
const FPS = 30;
const C = {
  bg: '#030817', bg2: '#06102A', card: '#0B1730', card2: '#0F1F3E', line: 'rgba(79,200,255,0.16)',
  cy: '#4FC8FF', cyD: '#1C8FE3', cyDeep: '#0A4F9A', ink: '#F2F6FB', mut: '#7E8CAA', faint: '#2C3A5C', ok: '#6EF0B4',
};
const FONT = 'Archivo';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const eOut = Easing.bezier(0.16, 1, 0.3, 1);
const eIO = Easing.bezier(0.65, 0, 0.35, 1);
const eBack = Easing.bezier(0.34, 1.45, 0.64, 1);
const it = (t, a, b, x, y, e = eOut) => interpolate(t, [a, b], [x, y], { ...cl, easing: e });
const win = (t, a, b) => t >= a && t < b;

// ---------------------------------------------------------------- ícones (traço, 24x24)
const PATHS = {
  play: ['M8 5.5v13l10.5-6.5z'],
  cam: ['M3 7.5h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 15V9A1.5 1.5 0 0 1 3 7.5z', 'M15.5 11l6-3.5v9l-6-3.5'],
  clap: ['M3.5 10.5h17v8a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z', 'M3.2 10.4l-.6-3.2 16.4-3 .6 3.2z', 'M7.5 6.4l2 3.4M12 5.6l2 3.4'],
  film: ['M4 3.5h16v17H4z', 'M8 3.5v17M16 3.5v17M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4'],
  mic: ['M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z', 'M5.5 11.5a6.5 6.5 0 0 0 13 0', 'M12 18v3'],
  spark: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z', 'M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z'],
  cube: ['M12 2.8l8.5 4.7v9L12 21.2l-8.5-4.7v-9z', 'M12 12l8.5-4.5M12 12v9.2M12 12L3.5 7.5'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  img: ['M4 4.5h16v15H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M15.5 9a1.5 1.5 0 1 0 0-.01'],
  cut: ['M6 7a2.5 2.5 0 1 0 0-.01M6 17a2.5 2.5 0 1 0 0-.01', 'M8 8.5L20 18M8 15.5L20 6'],
  music: ['M9 18V5.5l11-2v12.5', 'M9 18a2.5 2.5 0 1 1-2.5-2.5A2.5 2.5 0 0 1 9 18zM20 16a2.5 2.5 0 1 1-2.5-2.5A2.5 2.5 0 0 1 20 16z'],
  swap: ['M7 7h13l-3.5-3.5M17 17H4l3.5 3.5'],
  cal: ['M4 5.5h16v15H4z', 'M4 10h16M8.5 3v4M15.5 3v4'],
  pct: ['M6 18L18 6', 'M7 7.5a1.5 1.5 0 1 0 0-.01M17 17.5a1.5 1.5 0 1 0 0-.01'],
  doc: ['M6 3h8l4 4v14H6z', 'M14 3v4h4M9 12h6M9 16h6'],
  pen: ['M4 20l4-1 11-11-3-3L5 16z'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  coffee: ['M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M16 10h1.5a2.5 2.5 0 0 1 0 5H16', 'M8 3.5v2.5M12 3.5v2.5'],
  plane: ['M3 13l18-8-5 15-4-6z', 'M12 14l9-9'],
  chart: ['M4 20V10M10 20V5M16 20v-7M21 20H3'],
  star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z'],
  chat: ['M4 5h16v11H9l-5 4z'],
};
function Icon({ n, s = 24, c = C.ink, w = 1.9, fill = false }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? c : 'none'} stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}>
      {PATHS[n].map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}
/** Símbolo da Insert: as três barras do "E" do logo. */
function Mark({ s = 40, c = '#fff', glow = false }) {
  return (
    <svg width={s} height={s * 0.86} viewBox="0 0 50 43" style={{ display: 'block', filter: glow ? `drop-shadow(0 0 ${s * 0.15}px ${C.cy})` : undefined }}>
      {[0, 16, 32].map((y) => <rect key={y} x="2" y={y + 1} width="46" height="9" rx="4.5" fill={c} />)}
    </svg>
  );
}
/** Logo real (logo.png) com revelação letra a letra (p = 0..1). */
const LOGO_CUTS = [0, 0.11, 0.3, 0.47, 0.64, 0.82, 1];
function Logo({ h = 60, p = 1, style }) {
  const w = h * (1000 / 118);
  return (
    <div style={{ position: 'relative', width: w, height: h, ...style }}>
      {LOGO_CUTS.slice(0, -1).map((a, i) => {
        const b = LOGO_CUTS[i + 1];
        const q = interpolate(p, [i / 7, i / 7 + 0.35], [0, 1], { ...cl, easing: eOut });
        return (
          <div key={i} style={{ position: 'absolute', left: a * w, top: 0, width: (b - a) * w + 1, height: h, overflow: 'hidden' }}>
            <Img src={staticFile('logo.png')} style={{ position: 'absolute', left: -a * w, top: 0, width: w, height: h, transform: `translateY(${(1 - q) * h * 0.9}px)`, opacity: q, filter: `blur(${(1 - q) * 8}px)` }} />
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- peças da referência, na paleta da Insert
/** Moeda 3D (mesma da referência), símbolo da Insert. spin em voltas. */
function Coin({ s = 120, spin = 0, style }) {
  const cos = Math.cos(spin * Math.PI * 2), sin = Math.sin(spin * Math.PI * 2);
  const sx = 0.84 + 0.16 * cos;
  const edge = Math.round(s * 0.07);
  const sh = Array.from({ length: edge }, (_, i) => `${-(i + 1) * 0.9}px ${i * 0.35}px 0 ${i > edge - 3 ? '#062a52' : '#0d4f8f'}`).join(',');
  return (
    <div style={{ width: s, height: s, ...style }}>
      <div style={{ width: s, height: s, borderRadius: '50%', transform: `rotate(${sin * 10}deg) scaleX(${sx})`, background: `radial-gradient(circle at 35% 30%, #9fe3ff 0%, ${C.cy} 28%, ${C.cyD} 62%, #0b4a8c 100%)`, boxShadow: `${sh}, 0 ${s * 0.12}px ${s * 0.3}px rgba(0,0,0,0.55), 0 0 ${s * 0.35}px ${C.cy}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        <div style={{ position: 'absolute', inset: s * 0.09, borderRadius: '50%', border: `${Math.max(2, s * 0.025)}px solid rgba(255,255,255,0.35)` }} />
        <div><Mark s={s * 0.36} c="rgba(255,255,255,0.95)" /></div>
      </div>
    </div>
  );
}
/** Caixa 3D da referência ("caixinha"), com tampa. open 0..1. */
function Box({ w = 300, open = 0, lidY = 0, style }) {
  const h = w * 0.72;
  return (
    <div style={{ position: 'relative', width: w, height: h + w * 0.22, ...style }}>
      {/* corpo */}
      <div style={{ position: 'absolute', left: 0, top: w * 0.2, width: w, height: h, borderRadius: w * 0.07, background: `linear-gradient(160deg, #5fd0ff 0%, ${C.cyD} 45%, #0a4f9a 100%)`, boxShadow: `inset 0 ${w * 0.012}px 0 rgba(255,255,255,0.55), inset ${-w * 0.03}px ${-w * 0.03}px ${w * 0.06}px rgba(0,20,60,0.5), 0 ${w * 0.08}px ${w * 0.16}px rgba(0,0,0,0.6), 0 0 ${w * 0.25}px ${C.cy}40`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'absolute', right: 0, top: 0, width: w * 0.1, height: '100%', borderRadius: `0 ${w * 0.07}px ${w * 0.07}px 0`, background: 'linear-gradient(90deg, rgba(0,0,0,0), rgba(0,20,60,0.45))' }} />
        <Mark s={w * 0.36} c="#fff" />
      </div>
      {/* tampa */}
      <div style={{ position: 'absolute', left: -w * 0.03, top: w * 0.08 - lidY - open * w * 0.2, width: w * 1.06, height: w * 0.16, borderRadius: w * 0.05, transform: `rotate(${-open * 6}deg)`, background: `linear-gradient(180deg, #8fe0ff 0%, ${C.cy} 30%, ${C.cyD} 100%)`, boxShadow: `inset 0 ${w * 0.01}px 0 rgba(255,255,255,0.7), 0 ${w * 0.03}px ${w * 0.05}px rgba(0,0,0,0.45)` }} />
    </div>
  );
}
/** Escudo com check (referência). */
function Shield({ s = 150, p = 1 }) {
  return (
    <svg width={s} height={s * 1.1} viewBox="0 0 100 110" style={{ display: 'block', transform: `scale(${p})`, filter: `drop-shadow(0 12px 18px rgba(0,0,0,0.5)) drop-shadow(0 0 18px ${C.cy}66)` }}>
      <defs><linearGradient id="shg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7fdcff" /><stop offset="0.5" stopColor={C.cyD} /><stop offset="1" stopColor="#0a4f9a" /></linearGradient></defs>
      <path d="M50 4 L90 18 V52 C90 78 72 96 50 106 C28 96 10 78 10 52 V18 Z" fill="url(#shg)" />
      <path d="M50 4 L90 18 V52 C90 78 72 96 50 106" fill="rgba(0,20,60,0.25)" />
      <path d="M32 56 L45 69 L70 41" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="70" strokeDashoffset={70 * (1 - it(p, 0.4, 1, 0, 1))} />
    </svg>
  );
}
/** Chave liga/desliga (referência "No automático"). on 0..1. */
function Toggle({ on = 0, w = 150 }) {
  const h = w * 0.55;
  return (
    <div style={{ width: w, height: h, borderRadius: h, background: interpolate(on, [0, 1], [0, 1]) > 0.5 ? `linear-gradient(90deg, ${C.cyD}, ${C.cy})` : C.faint, boxShadow: on > 0.5 ? `0 0 30px ${C.cy}77, inset 0 2px 0 rgba(255,255,255,0.3)` : 'inset 0 2px 6px rgba(0,0,0,0.4)', position: 'relative', transition: 'none' }}>
      <div style={{ position: 'absolute', top: h * 0.1, left: h * 0.1 + on * (w - h), width: h * 0.8, height: h * 0.8, borderRadius: '50%', background: '#fff', boxShadow: '0 4px 10px rgba(0,0,0,0.35)' }} />
    </div>
  );
}
/** Cartão de notificação da referência. */
function Note({ icon = 'check', title, sub, w = 520, s = 1, accent = false, style }) {
  return (
    <div style={{ width: w * s, padding: `${16 * s}px ${20 * s}px`, borderRadius: 18 * s, background: C.card, border: `1px solid ${C.line}`, boxShadow: '0 18px 40px rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', gap: 16 * s, ...style }}>
      <div style={{ width: 46 * s, height: 46 * s, borderRadius: 12 * s, background: accent ? C.cy : `linear-gradient(135deg, ${C.cy}, ${C.cyD})`, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Icon n={icon} s={26 * s} c={accent ? C.bg : '#fff'} w={2.4} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 21 * s, color: C.ink, whiteSpace: 'nowrap' }}>{title}</div>
        <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 16 * s, color: C.mut, marginTop: 3 * s, whiteSpace: 'nowrap' }}>{sub}</div>
      </div>
      <div style={{ fontFamily: FONT, fontWeight: 500, fontSize: 15 * s, color: C.mut, alignSelf: 'flex-start' }}>agora</div>
    </div>
  );
}
/** Chip pequeno (os "+R$ 0,47" e as tags da cena final). */
function Chip({ children, icon, s = 1, color = C.ink, style }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 * s, padding: `${10 * s}px ${18 * s}px`, borderRadius: 999, background: C.card2, border: `1px solid ${C.line}`, boxShadow: '0 10px 24px rgba(0,0,0,0.4)', fontFamily: FONT, fontWeight: 700, fontSize: 20 * s, color, whiteSpace: 'nowrap', ...style }}>
      {icon && <Icon n={icon} s={20 * s} c={color === C.ink ? C.cy : color} w={2.2} />}{children}
    </div>
  );
}
/** Celular (moldura) com conteúdo. */
function Phone({ w = 300, children, style, glass = true }) {
  const h = w * 2.05;
  return (
    <div style={{ position: 'relative', width: w, height: h, borderRadius: w * 0.16, background: 'linear-gradient(145deg, #c9d6ea, #5e6b82 40%, #222a3a)', padding: w * 0.028, boxShadow: `0 ${w * 0.12}px ${w * 0.3}px rgba(0,0,0,0.6), 0 0 ${w * 0.3}px ${C.cy}22`, ...style }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.135, overflow: 'hidden', background: '#050b1c' }}>
        {children}
        <div style={{ position: 'absolute', top: w * 0.035, left: '50%', width: w * 0.3, height: w * 0.085, marginLeft: -w * 0.15, borderRadius: w, background: '#000' }} />
        {glass && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 35%)' }} />}
      </div>
    </div>
  );
}
/** Tela do "app" da Insert (equivale à home do app na referência). */
function AppScreen({ w, cover }) {
  const s = w / 300;
  return (
    <div style={{ position: 'absolute', inset: 0, fontFamily: FONT, color: C.ink }}>
      <div style={{ height: 150 * s, background: `linear-gradient(160deg, ${C.cyD}, ${C.cyDeep})`, padding: `${46 * s}px ${18 * s}px 0` }}>
        <Mark s={22 * s} c="#fff" />
        <div style={{ fontSize: 11 * s, opacity: 0.8, marginTop: 14 * s, fontWeight: 600 }}>Seu filme</div>
        <div style={{ fontSize: 22 * s, fontWeight: 800, marginTop: 2 * s }}>Em produção</div>
      </div>
      <div style={{ margin: `${14 * s}px ${14 * s}px 0`, height: 120 * s, borderRadius: 12 * s, overflow: 'hidden', position: 'relative' }}>
        <Img src={staticFile(cover)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 34 * s, height: 34 * s, margin: -17 * s, borderRadius: '50%', background: 'rgba(3,8,23,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon n="play" s={18 * s} c="#fff" fill /></div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-around', margin: `${16 * s}px ${10 * s}px 0` }}>
        {['doc', 'img', 'cam', 'music'].map((n, i) => (
          <div key={n} style={{ width: 44 * s, height: 44 * s, borderRadius: '50%', background: i === 1 ? C.cy : C.card2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon n={n} s={20 * s} c={i === 1 ? C.bg : C.ink} /></div>
        ))}
      </div>
      <div style={{ margin: `${16 * s}px ${16 * s}px 0`, fontSize: 12 * s, fontWeight: 700 }}>Acesso rápido</div>
      <div style={{ margin: `${8 * s}px ${14 * s}px 0`, display: 'flex', gap: 8 * s }}>
        {[0, 1].map((i) => <div key={i} style={{ flex: 1, height: 56 * s, borderRadius: 10 * s, background: C.card2, padding: 8 * s }}><div style={{ width: '70%', height: 6 * s, borderRadius: 3, background: C.faint }} /><div style={{ width: '45%', height: 6 * s, borderRadius: 3, background: C.faint, marginTop: 6 * s }} /></div>)}
      </div>
    </div>
  );
}
/** Tela de bloqueio (cena "De dia / De noite / No fim de semana"). */
function LockScreen({ w, time, date, night }) {
  const s = w / 300;
  return (
    <div style={{ position: 'absolute', inset: 0, background: night ? 'linear-gradient(180deg, #061433, #020611)' : `linear-gradient(180deg, ${C.cyD} 0%, #0b3f84 70%, #061a3d 100%)`, fontFamily: FONT, color: '#fff', textAlign: 'center' }}>
      <div style={{ marginTop: 70 * s, fontSize: 12 * s, fontWeight: 600, opacity: 0.85 }}>{date}</div>
      <div style={{ fontSize: 76 * s, fontWeight: 800, lineHeight: 1, marginTop: 4 * s, letterSpacing: -2 * s }}>{time}</div>
      <div style={{ margin: `${30 * s}px ${14 * s}px 0`, padding: 10 * s, borderRadius: 14 * s, background: 'rgba(255,255,255,0.16)', backdropFilter: 'blur(4px)', display: 'flex', gap: 8 * s, textAlign: 'left', alignItems: 'center' }}>
        <div style={{ width: 28 * s, height: 28 * s, borderRadius: 7 * s, background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><Mark s={14 * s} c={C.cy} /></div>
        <div><div style={{ fontSize: 11 * s, fontWeight: 800 }}>INSERT</div><div style={{ fontSize: 10 * s, opacity: 0.85 }}>Sua cena ficou pronta para aprovar</div></div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- texto
/** Palavras saindo do blur (como na referência); a última pode ganhar a cor da marca com varredura. */
function Words({ text, t, at, step = 0.09, size = 64, weight = 700, color = C.ink, accentLast = false, accentAt, align = 'left', style }) {
  const ws = text.split(' ');
  return (
    <div style={{ fontFamily: FONT, fontWeight: weight, fontSize: size, color, letterSpacing: -size * 0.02, lineHeight: 1.08, whiteSpace: 'nowrap', textAlign: align, ...style }}>
      {ws.map((w, i) => {
        const a = at + i * step;
        const q = it(t, a, a + 0.38, 0, 1);
        const last = accentLast && i === ws.length - 1;
        const sweep = last ? it(t, accentAt ?? a + 0.15, (accentAt ?? a + 0.15) + 0.5, 0, 100, eIO) : 0;
        return (
          <span key={i} style={{ display: 'inline-block', opacity: q, filter: `blur(${(1 - q) * 14}px)`, transform: `translateY(${(1 - q) * size * 0.35}px)`, marginRight: size * 0.25,
            ...(last ? { backgroundImage: `linear-gradient(90deg, ${C.cy} ${sweep}%, ${color} ${sweep + 12}%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } : {}) }}>{w}</span>
        );
      })}
    </div>
  );
}
/** Digitação letra a letra (subtítulos e busca). */
const typed = (s, t, a, cps = 22) => s.slice(0, Math.max(0, Math.floor((t - a) * cps)));
/** Troca com blur (texto sai desfocando enquanto o próximo entra). */
const swapStyle = (t, a, b, d = 0.28) => {
  const qi = it(t, a, a + d, 0, 1), qo = b == null ? 0 : it(t, b - d * 0.6, b, 0, 1, eIO);
  const q = qi * (1 - qo);
  return { opacity: q, filter: `blur(${(1 - q) * 12}px)` };
};

// ---------------------------------------------------------------- fundo
const Bg = ({ glow = 0.12, x = 50, y = 45, children, color = C.bg }) => (
  <AbsoluteFill style={{ background: color }}>
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 50% at ${x}% ${y}%, rgba(79,200,255,${glow}) 0%, rgba(79,200,255,0) 70%)` }} />
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 80% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)' }} />
    {children}
  </AbsoluteFill>
);
/** Câmera contínua: empurra devagar o tempo todo; chicote horizontal com blur na saída. */
function Cam({ t, a, b, push = 0.08, whipOut = 0, whipIn = 0, children, origin = '50% 50%' }) {
  const u = (t - a) / (b - a);
  const sc = 1 + push * u;
  let x = 0, bl = 0;
  if (whipOut) { const q = it(t, b - 0.25, b, 0, 1, Easing.in(Easing.cubic)); x += -whipOut * q * 1400; bl += q * 40; }
  if (whipIn) { const q = it(t, a, a + 0.3, 1, 0); x += whipIn * q * 1400; bl += q * 40; }
  return (
    <AbsoluteFill style={{ transform: `translateX(${x}px) scale(${sc})`, transformOrigin: origin }}>
      <AbsoluteFill style={{ filter: bl > 0.5 ? `blur(${bl * 0.35}px)` : undefined }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
}

// ================================================================= cenas (t = segundos do vídeo)
// A 0-0.5: tela cheia na cor da marca, frase gigante correndo.
function SA({ t }) {
  const x = it(t, 0, 0.55, 260, -1250, Easing.bezier(0.3, 0, 0.6, 1));
  return (
    <AbsoluteFill style={{ background: `linear-gradient(135deg, ${C.cyD} 0%, #0b5bb8 55%, ${C.cyDeep} 100%)`, overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 60% 60% at 50% 50%, rgba(160,230,255,0.35), rgba(0,0,0,0) 70%)' }} />
      <div style={{ position: 'absolute', left: 540, top: 380, transform: `translateX(${x}px)`, fontFamily: FONT, fontWeight: 800, fontSize: 300, color: '#fff', letterSpacing: -12, whiteSpace: 'nowrap', textShadow: '0 0 60px rgba(255,255,255,0.45)', filter: `blur(${it(t, 0.3, 0.5, 0, 10)}px)` }}>Você imaginou</div>
    </AbsoluteFill>
  );
}
// B 0.5-1.6: "a cena inteira" + celular subindo, ícones em volta.
function SB({ t }) {
  const a = 0.5;
  const ph = it(t, a, a + 0.7, 520, 0);
  const tilt = it(t, a, a + 0.9, 18, 6);
  const out = it(t, 1.42, 1.62, 0, 1, eIO);
  const icons = [['play', 330, 260, 1], ['cam', 1520, 300, 0], ['spark', 360, 760, 0], ['clap', 1600, 700, 1], ['img', 560, 880, 0], ['film', 1380, 900, 0]];
  return (
    <Bg glow={0.18}>
      <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 18}px)`, transform: `scale(${1 + (t - a) * 0.06})` }}>
        {icons.map(([n, x, y, f], i) => {
          const q = it(t, a + 0.1 + i * 0.05, a + 0.6 + i * 0.05, 0, 1);
          return (
            <div key={n} style={{ position: 'absolute', left: x, top: y + Math.sin(t * 2 + i) * 10, opacity: q, transform: `scale(${0.6 + q * 0.4}) rotate(${(i % 2 ? 1 : -1) * 8}deg)`, filter: `blur(${(1 - q) * 6 + (i % 3 === 2 ? 2 : 0)}px)` }}>
              <div style={{ width: 110, height: 110, borderRadius: 28, background: f ? C.cy : C.card2, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 14px 30px rgba(0,0,0,0.4)' }}><Icon n={n} s={52} c={f ? C.bg : C.ink} /></div>
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: 730, top: 330 + ph, transform: `rotate(${-tilt}deg) perspective(1200px) rotateX(${tilt}deg)` }}>
          <Phone w={460}><AppScreen w={460} cover="granix.jpg" /></Phone>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center' }}>
          <Words text="a cena inteira" t={t} at={a + 0.02} step={0.12} size={190} weight={800} accentLast accentAt={a + 0.35} />
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// C 1.6-5.73: celular à esquerda, títulos trocando, notificações empilhando, moedas à direita.
const C_TITLES = [['Escreveu a ideia.', 1.72, 3.12], ['Aprovou o frame.', 3.12, 4.22], ['Guardou cada detalhe.', 4.22, 5.75]];
const C_NOTES = [
  ['doc', 'Roteiro aprovado', 'Filme institucional · 60s', 2.0],
  ['img', 'Frame master aprovado', '12 planos · referência de luz', 3.25],
  ['check', 'Cena 01 animada', 'Hiper-realista · 4K', 4.35],
];
function SC({ t }) {
  const a = 1.6;
  const ph = it(t, a, a + 0.5, 80, 0);
  const out = it(t, 5.45, 5.78, 0, 1, eIO);
  return (
    <Bg glow={0.1} x={30}>
      <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 16}px)`, transform: `scale(${1.04 - (t - a) * 0.012})` }}>
        <div style={{ position: 'absolute', left: 250, top: 90 + ph + Math.sin(t * 1.4) * 6, opacity: it(t, a, a + 0.3, 0, 1) }}>
          <Phone w={430}><AppScreen w={430} cover="granix.jpg" /></Phone>
        </div>
        {C_TITLES.map(([s, x, y]) => (
          <div key={s} style={{ position: 'absolute', left: 850, top: 170, ...swapStyle(t, x, y) }}>
            <Words text={s} t={t} at={x} step={0.08} size={100} weight={700} accentLast accentAt={x + 0.25} />
          </div>
        ))}
        {C_NOTES.map(([ic, ti, su, at], i) => {
          // a mais nova entra no topo e empurra as outras p/ baixo (como na referência)
          const q = it(t, at, at + 0.42, 0, 1);
          const below = C_NOTES.filter((n, j) => j > i && t >= n[3]).reduce((acc, n) => acc + it(t, n[3], n[3] + 0.42, 0, 1), 0);
          return (
            <div key={ti} style={{ position: 'absolute', left: 870, top: 370 + below * 150, opacity: q, transform: `translateX(${(1 - q) * -60}px) scale(${0.92 + q * 0.08})`, filter: `blur(${(1 - q) * 10}px)` }}>
              <Note icon={ic} title={ti} sub={su} w={600} s={1.25} />
            </div>
          );
        })}
        {[0, 1, 2].map((i) => {
          const at = 4.25 + i * 0.22;
          const q = it(t, at, at + 0.6, 0, 1);
          return <Coin key={i} s={130 - i * 14} spin={(t - at) * 0.9} style={{ position: 'absolute', left: 1690 - i * 40 + (1 - q) * 380, top: 600 + i * 150 - Math.sin(q * Math.PI) * 50, opacity: q }} />;
        })}
      </AbsoluteFill>
    </Bg>
  );
}
// D 5.73-8.0: "Agora" saindo do blur + frase digitada; moeda rola embaixo à esquerda.
function SD({ t }) {
  const a = 5.73;
  const sub = 'é a vez da sua ideia entrar em cena!';
  const s = typed(sub, t, 6.2, 26);
  const kw = 'entrar em cena!';
  const cut = sub.indexOf(kw);
  const roll = it(t, 5.85, 6.6, -300, 0);
  return (
    <Bg glow={0.1} y={40}>
      <Cam t={t} a={a} b={8.0} push={0.08} whipOut={1}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center' }}>
          {'Agora'.split('').map((ch, i) => {
            const q = it(t, 5.8 + i * 0.07, 6.25 + i * 0.07, 0, 1);
            return <span key={i} style={{ display: 'inline-block', fontFamily: FONT, fontWeight: 800, fontSize: 300, letterSpacing: -8, color: C.cy, opacity: q, filter: `blur(${(1 - q) * 22}px)`, transform: `scale(${1.3 - q * 0.3})`, textShadow: `0 0 50px ${C.cy}55` }}>{ch}</span>;
          })}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 52, color: C.ink }}>
          {s.slice(0, Math.min(s.length, cut))}<span style={{ color: C.cy }}>{s.slice(cut)}</span>
        </div>
        <Coin s={250} spin={(t - 5.85) * 0.8} style={{ position: 'absolute', left: 120 + roll, top: 760 }} />
      </Cam>
    </Bg>
  );
}
// E 8.0-12.23: "Chama a [logo]", caixa sobe, busca digitada, tampa abre, moeda entra, chips.
function SE({ t }) {
  const a = 8.0;
  const camDown = it(t, 9.55, 10.15, 0, 1, eIO); // câmera desce p/ revelar a caixa
  const boxY = it(t, 9.6, 10.15, 900, 0, eOut);
  const open = it(t, 10.0, 10.3, 0, 1) * (1 - it(t, 11.05, 11.25, 0, 1, Easing.in(Easing.cubic)));
  const coinIn = it(t, 10.35, 11.05, 0, 1, eIO);
  const q = (x) => it(t, x, x + 0.35, 0, 1, eBack);
  const titleY = 450 - camDown * 370;
  const titleS = 1 - camDown * 0.38;
  const out = it(t, 12.0, 12.25, 0, 1, eIO);
  const word = typed('Meu filme', t, 9.8, 16);
  return (
    <Bg glow={0.12}>
      <Cam t={t} a={a} b={12.23} push={0.07} whipIn={1}>
        <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 14}px)`, transform: `scale(${1 + out * 0.12})` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: titleY, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 30, transform: `scale(${titleS})` }}>
            <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 120, color: C.ink, opacity: it(t, 8.25, 8.55, 0, 1), filter: `blur(${it(t, 8.25, 8.55, 14, 0)}px)` }}>Chama a</span>
            <div style={{ opacity: it(t, 8.45, 8.7, 0, 1) }}><Logo h={100} p={it(t, 8.45, 9.1, 0, 1, Easing.linear)} /></div>
          </div>
          {/* busca digitada */}
          <div style={{ position: 'absolute', left: 1080, top: 235, opacity: it(t, 9.75, 9.95, 0, 1), transform: `translateY(${it(t, 9.75, 10.0, 20, 0)}px)` }}>
            <div style={{ width: 560, height: 86, borderRadius: 999, background: C.card2, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', padding: '0 26px', gap: 14, boxShadow: '0 14px 30px rgba(0,0,0,0.45)' }}>
              <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 38, color: C.ink, flex: 1 }}>{word}<span style={{ opacity: Math.floor(t * 4) % 2 ? 0 : 1, color: C.cy }}>|</span></span>
              <div style={{ width: 38, height: 38, borderRadius: '50%', background: t > 10.4 ? C.cy : C.faint, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${t > 10.4 ? it(t, 10.4, 10.7, 0.6, 1, eBack) : 1})` }}><Icon n="check" s={22} c={C.bg} w={3} /></div>
            </div>
          </div>
          <div style={{ position: 'absolute', left: 960 - 340, top: 300 + boxY, opacity: t < 9.58 ? 0 : 1 }}>
            <Box w={680} open={open} />
          </div>
          {/* moeda: do canto até dentro da caixa */}
          {t < 11.1 && <Coin s={interpolate(coinIn, [0, 1], [250, 130])} spin={(t - a) * 0.7} style={{ position: 'absolute', left: interpolate(coinIn, [0, 1], [120, 895]) + camDown * (1 - coinIn) * 80, top: interpolate(coinIn, [0, 1], [760 - camDown * 160, 300]) - Math.sin(coinIn * Math.PI) * 240, opacity: it(t, 8.0, 8.4, 0, 1) * (1 - it(t, 10.85, 11.05, 0, 1)) }} />}
          {/* chips */}
          <Chip icon="spark" color={C.ok} s={1.5} style={{ position: 'absolute', left: 560, top: 330, transform: `scale(${q(11.25)})`, opacity: q(11.25) > 0.02 ? 1 : 0 }}>+ Cena 01</Chip>
          <Chip icon="spark" color={C.ok} s={1.5} style={{ position: 'absolute', left: 520, top: 248, transform: `scale(${q(11.55)})`, opacity: q(11.55) > 0.02 ? 1 : 0 }}>+ Cena 02</Chip>
          <Chip icon="spark" s={1.5} style={{ position: 'absolute', left: 1340, top: 430, transform: `scale(${q(11.4)})`, opacity: q(11.4) > 0.02 ? 1 : 0 }}>Renderizando em 4K</Chip>
        </AbsoluteFill>
      </Cam>
    </Bg>
  );
}
// F 12.23-15.93: lista à esquerda + cartão à direita trocando.
const F_ITEMS = ['Filmes com IA', 'Animação 2D e 3D', 'Filmagem', 'Pós-produção'];
const F_AT = [12.35, 13.0, 13.7, 14.5];
function FCard({ i }) {
  const base = { width: 600, height: 520, borderRadius: 30, background: C.card, border: `1px solid ${C.line}`, boxShadow: `0 30px 60px rgba(0,0,0,0.5), 0 0 60px ${C.cy}18`, padding: 30, fontFamily: FONT, color: C.ink, position: 'relative', overflow: 'hidden' };
  if (i === 3) {
    const pts = [0, 14, 8, 26, 20, 42, 36, 60, 52, 78, 92];
    return (
      <div style={base}>
        <div style={{ fontSize: 22, color: C.mut, fontWeight: 600 }}>Pós-produção</div>
        <div style={{ fontSize: 54, fontWeight: 800, color: C.ok, marginTop: 8 }}>+ cor e som</div>
        <div style={{ fontSize: 20, color: C.mut, marginTop: 4 }}>edição, VFX e mixagem</div>
        <svg width="540" height="250" viewBox="0 0 540 250" style={{ position: 'absolute', left: 30, bottom: 30 }}>
          <defs><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.cy} stopOpacity="0.45" /><stop offset="1" stopColor={C.cy} stopOpacity="0" /></linearGradient></defs>
          <path d={`M0 250 ${pts.map((p, k) => `L${k * 54} ${230 - p * 2.2}`).join(' ')} L540 250Z`} fill="url(#fg)" />
          <path d={`M${pts.map((p, k) => `${k * 54} ${230 - p * 2.2}`).join(' L')}`} fill="none" stroke={C.cy} strokeWidth="5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  const data = [
    ['granix.jpg', 'Curta hiper-realista com IA', 'Granix'],
    ['cpb_ep46.jpg', 'Animação 3D', 'Casa Publicadora Brasileira'],
    ['yamaha.jpg', 'Gravação em locação e edição', 'Yamaha'],
  ][i];
  return (
    <div style={base}>
      <div style={{ width: 540, height: 304, borderRadius: 18, overflow: 'hidden', position: 'relative' }}>
        <Img src={staticFile(data[0])} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: 16, top: 16, width: 52, height: 52, borderRadius: '50%', background: C.cy, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon n="check" s={30} c={C.bg} w={3} /></div>
      </div>
      <div style={{ fontSize: 20, color: C.mut, marginTop: 22, fontWeight: 600 }}>{data[2]}</div>
      <div style={{ fontSize: 36, fontWeight: 800, marginTop: 6, whiteSpace: 'nowrap' }}>{data[1]}</div>
      <div style={{ fontSize: 18, color: C.cy, marginTop: 10, fontWeight: 600 }}>• Entregue pela INSERT</div>
    </div>
  );
}
function SF({ t }) {
  const a = 12.23;
  const flash = 1 - it(t, a, a + 0.25, 0, 1);
  let cur = 0; F_AT.forEach((x, i) => { if (t >= x) cur = i; });
  const out = it(t, 15.7, 15.95, 0, 1, eIO);
  return (
    <Bg glow={0.1} x={70}>
      <Cam t={t} a={a} b={15.93} push={0.07}>
        <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 12}px)` }}>
          <div style={{ position: 'absolute', left: 170, top: 300 }}>
            {F_ITEMS.map((s, i) => {
              const on = i === cur;
              const k = it(t, F_AT[i], F_AT[i] + 0.3, 0, 1);
              return (
                <div key={s} style={{ fontFamily: FONT, fontWeight: 700, fontSize: 74, lineHeight: '112px', color: on ? C.ink : C.faint, display: 'flex', alignItems: 'center', gap: 22, transform: `translateX(${on ? k * 10 : 0}px)` }}>
                  <span style={{ width: 14, height: 14, borderRadius: '50%', background: C.cy, opacity: on ? k : 0, boxShadow: `0 0 16px ${C.cy}` }} />{s}
                </div>
              );
            })}
          </div>
          {F_ITEMS.map((_, i) => {
            const b = F_AT[i + 1] ?? 99;
            if (t < F_AT[i] - 0.05 || t > b + 0.3) return null;
            const qi = it(t, F_AT[i], F_AT[i] + 0.45, 0, 1), qo = it(t, b, b + 0.3, 0, 1, eIO);
            return (
              <div key={i} style={{ position: 'absolute', left: 1020, top: 200, opacity: qi * (1 - qo), transformOrigin: '0 0', transform: `scale(1.27) perspective(1400px) rotateY(${(1 - qi) * -25 + qo * 20}deg) translateY(${(1 - qi) * 40 - qo * 30}px) scale(${0.9 + qi * 0.1})`, filter: `blur(${(1 - qi) * 12 + qo * 14}px)` }}>
                <FCard i={i} />
              </div>
            );
          })}
        </AbsoluteFill>
      </Cam>
      <AbsoluteFill style={{ background: '#bfeaff', opacity: flash * 0.5 }} />
    </Bg>
  );
}
// G 15.93-17.45: ícones em órbita + "Do roteiro à entrega" com a chave ligando.
const G_TILES = [['play', 1], ['pct', 0], ['cube', 0], ['spark', 1], ['cam', 0], ['swap', 0], ['check', 1], ['film', 0], ['clap', 1], ['music', 0], ['img', 0], ['mic', 0], ['cal', 0], ['star', 1]];
function SG({ t }) {
  const a = 15.93;
  const spin = it(t, a, a + 0.25, 0, 1);
  const on = it(t, 16.45, 16.7, 0, 1, eIO);
  const zoom = it(t, 17.15, 17.5, 0, 1, Easing.in(Easing.cubic));
  return (
    <Bg glow={0.14}>
      <AbsoluteFill style={{ transform: `scale(${1.08 - (t - a) * 0.05 + zoom * 1.5})`, opacity: 1 - zoom, filter: `blur(${zoom * 20}px)` }}>
        {/* carregando (bolinhas em círculo) antes da explosão de ícones */}
        {t < a + 0.2 && Array.from({ length: 10 }, (_, i) => <div key={i} style={{ position: 'absolute', left: 960 + Math.cos(i / 10 * 6.283 + t * 6) * 50 - 6, top: 540 + Math.sin(i / 10 * 6.283 + t * 6) * 50 - 6, width: 12, height: 12, borderRadius: '50%', background: C.cy, opacity: (i / 10) * (1 - spin) }} />)}
        {G_TILES.map(([n, f], i) => {
          const ang = (i / G_TILES.length) * Math.PI * 2 + (t - a) * 0.35;
          const q = it(t, a + 0.05 + (i % 5) * 0.03, a + 0.5 + (i % 5) * 0.03, 0, 1, eBack);
          const rx = 790 * q, ry = 430 * q;
          const sz = f ? 140 : 124;
          return (
            <div key={i} style={{ position: 'absolute', left: 960 + Math.cos(ang) * rx - sz / 2, top: 540 + Math.sin(ang) * ry - sz / 2, width: sz, height: sz, borderRadius: 32, background: f ? C.cy : C.card2, border: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: f ? `0 0 30px ${C.cy}66` : '0 14px 30px rgba(0,0,0,0.45)', transform: `rotate(${Math.sin(i * 3 + t) * 10}deg)`, opacity: q, filter: `blur(${i % 4 === 3 ? 3 : 0}px)` }}>
              <Icon n={n} s={sz * 0.45} c={f ? C.bg : C.ink} />
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 490, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 36, opacity: it(t, a + 0.15, a + 0.45, 0, 1), filter: `blur(${it(t, a + 0.15, a + 0.45, 12, 0)}px)` }}>
          <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: 92, color: C.ink }}>Do roteiro à entrega</span>
          <Toggle on={on} w={240} />
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// H 17.45-20.0: tela de bloqueio "De dia / De noite / No fim de semana".
function SH({ t }) {
  const a = 17.45;
  const night = t >= 18.22 && t < 19.0;
  const lbl = t < 18.22 ? 'De dia.' : t < 19.0 ? 'De noite.' : 'No fim de semana.';
  const lblAt = t < 18.22 ? a + 0.1 : t < 19.0 ? 18.22 : 19.0;
  const time = t < 18.22 ? '09:41' : t < 19.0 ? '23:14' : '10:30';
  const date = t < 18.22 ? 'quinta-feira, 11 de dezembro' : t < 19.0 ? 'quinta-feira, 11 de dezembro' : 'sábado, 13 de dezembro';
  const rise = it(t, a - 0.1, a + 0.45, 1, 0);
  const out = it(t, 19.8, 20.05, 0, 1, eIO);
  return (
    <Bg glow={night ? 0.04 : 0.16} color={night ? '#01030a' : C.bg} y={30}>
      {night && <AbsoluteFill style={{ background: 'radial-gradient(ellipse 50% 60% at 50% 70%, rgba(28,143,227,0.35), rgba(0,0,0,0) 70%)' }} />}
      <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 14}px)`, transform: `scale(${1.02 + (t - a) * 0.015})` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 90, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 104, color: C.ink, ...swapStyle(t, lblAt, null, 0.25) }}>{lbl}</div>
        <div style={{ position: 'absolute', left: 960 - 270, top: 270 + rise * 700, transform: `scale(${1 + rise * 0.6})` }}>
          <Phone w={540}><LockScreen w={540} time={time} date={date} night={night} /></Phone>
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// I 20.0-22.73: cartão + roleta de palavras.
const I_WORDS = ['Imaginando', 'Roteirizando', 'Animando', 'Editando', 'Finalizando', 'Revisando', 'Entregando', 'Celebrando'];
const I_STEPS = [[20.15, 2], [21.0, 4], [21.95, 6]];
function SI({ t }) {
  const a = 20.0;
  let pos = 1;
  I_STEPS.forEach(([x, k], i) => { const prev = i ? I_STEPS[i - 1][1] : 1; pos = t >= x ? interpolate(t, [x, x + 0.4], [prev, k], { ...cl, easing: eOut }) : pos; });
  const step = I_STEPS.reduce((n, [x], i) => (t >= x ? i : n), 0);
  const cardIn = it(t, a, a + 0.4, 0, 1);
  const out = it(t, 22.5, 22.73, 0, 1, eIO);
  const lt = t - I_STEPS[step][0];
  return (
    <Bg glow={0.1} x={35}>
      <Cam t={t} a={a} b={22.73} push={0.07}>
        <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 12}px)` }}>
          <div style={{ position: 'absolute', left: 40, top: 250, width: 900, height: 580, borderRadius: 34, background: C.card, border: `1px solid ${C.line}`, boxShadow: `0 30px 60px rgba(0,0,0,0.5)`, opacity: cardIn, transform: `translateX(${(1 - cardIn) * -120}px)`, filter: `blur(${(1 - cardIn) * 12}px)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {step === 0 && (
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 30, transform: 'scale(1.35)' }}>
                {[1, 2, 3, 4, 5].map((n, k) => (
                  <div key={k} style={{ position: 'relative', width: 70, height: 260 }}>
                    {Array.from({ length: n + 1 }, (_, j) => {
                      const q = it(lt, 0.05 + k * 0.08 + j * 0.05, 0.35 + k * 0.08 + j * 0.05, 0, 1, eBack);
                      return <div key={j} style={{ position: 'absolute', left: 0, bottom: j * 20 + (1 - q) * 120, width: 70, height: 26, borderRadius: '50%', background: `linear-gradient(180deg, ${C.cy}, ${C.cyD})`, boxShadow: `0 4px 0 #0a4f9a, 0 0 14px ${C.cy}44`, opacity: q }} />;
                    })}
                  </div>
                ))}
              </div>
            )}
            {step === 1 && <div style={{ transform: `scale(${it(lt, 0, 0.4, 0.5, 1, eBack)})` }}><Box w={330} open={it(lt, 0.3, 0.5, 0, 1) * (1 - it(lt, 0.65, 0.8, 0, 1))} /></div>}
            {step === 2 && <Shield s={250} p={it(lt, 0, 0.55, 0.3, 1, eBack)} />}
          </div>
          <div style={{ position: 'absolute', left: 1060, top: 540, width: 800 }}>
            {I_WORDS.map((w, i) => {
              const d = i - pos;
              const on = Math.abs(d) < 0.5;
              return (
                <div key={w} style={{ position: 'absolute', left: 0, top: d * 112 - 56, fontFamily: FONT, fontWeight: 700, fontSize: 74, color: on ? C.ink : C.mut, opacity: Math.max(0, 1 - Math.abs(d) * 0.38), filter: `blur(${Math.abs(d) * 1.6}px)`, display: 'flex', alignItems: 'center', gap: 20, transform: `perspective(800px) rotateX(${-d * 18}deg)` }}>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: C.cy, opacity: on ? 1 : 0 }} />{w}
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      </Cam>
    </Bg>
  );
}
// J 22.73-25.73: contador gigante rolando (timecode do filme) + barras + notificação.
function Digit({ ch, prev, k, size }) {
  if (ch === prev || !/\d/.test(ch)) return <span style={{ display: 'inline-block', width: /\d/.test(ch) ? size * 0.6 : size * 0.3, textAlign: 'center' }}>{ch}</span>;
  return (
    <span style={{ display: 'inline-block', width: size * 0.6, height: size * 1.1, lineHeight: `${size * 1.1}px`, overflow: 'hidden', position: 'relative', verticalAlign: 'bottom', textAlign: 'center' }}>
      <span style={{ position: 'absolute', left: 0, right: 0, top: -k * size * 1.1, filter: `blur(${Math.sin(k * Math.PI) * 6}px)` }}>{ch}</span>
      <span style={{ position: 'absolute', left: 0, right: 0, top: (1 - k) * size * 1.1, filter: `blur(${Math.sin(k * Math.PI) * 6}px)`, color: C.cy }}>{prev}</span>
    </span>
  );
}
const tc = (f) => { const fr = f % 24, s = Math.floor(f / 24) % 60, m = Math.floor(f / 1440); return `00:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(fr).padStart(2, '0')}`; };
function SJ({ t }) {
  const a = 22.73;
  const show = it(t, 22.95, 23.25, 0, 1);
  // conta de 00:00:56:00 até fechar em 00:01:00:00 (filme de 1 minuto), desacelerando como a referência
  const f0 = 56 * 24, f1 = 60 * 24;
  const p = it(t, 23.0, 25.3, 0, 1, Easing.bezier(0.1, 0.6, 0.3, 1));
  const fv = f0 + (f1 - f0) * p;
  const cur = tc(Math.floor(fv)), nxt = tc(Math.min(f1, Math.floor(fv) + 1));
  const k = fv % 1;
  const size = 200;
  const bars = [0.16, 0.24, 0.27, 0.34, 0.5, 0.6, 0.62, 0.72, 0.84, 1];
  const note = it(t, 24.15, 24.5, 0, 1);
  const out = it(t, 25.5, 25.73, 0, 1, eIO);
  return (
    <Bg glow={0.08} y={80}>
      <AbsoluteFill style={{ opacity: 1 - out, filter: `blur(${out * 14}px)`, transform: `scale(${1.03 - (t - a) * 0.01})` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 75, display: 'flex', justifyContent: 'center', opacity: note, transform: `translateY(${(1 - note) * -40}px)`, filter: `blur(${(1 - note) * 10}px)` }}>
          <Note icon="play" title="Seu filme ficou pronto" sub="00:01:00 · 4K · cor e som finalizados" w={640} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 240, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: size, color: C.ink, letterSpacing: -4, opacity: show, filter: `blur(${(1 - show) * 16}px)`, fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ fontSize: size * 0.34, color: C.mut, fontWeight: 700, marginRight: 24, verticalAlign: 'middle', letterSpacing: 0 }}>TC</span>
          {cur.split('').map((ch, i) => <Digit key={i} ch={ch} prev={nxt[i]} k={nxt[i] !== ch ? k : 0} size={size} />)}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 420, display: 'flex', alignItems: 'flex-end', gap: 14, padding: '0 0' }}>
          {bars.map((h, i) => {
            const g = it(t, 23.0 + i * 0.06, 24.1 + i * 0.12, 0, 1, eOut);
            const live = 1 + Math.sin(t * 5 + i) * 0.03 * g;
            return <div key={i} style={{ flex: 1, height: 400 * h * g * live, borderRadius: '14px 14px 0 0', background: `linear-gradient(180deg, ${C.cy} 0%, ${C.cyD} 60%, rgba(10,79,154,0.2) 100%)`, boxShadow: `0 0 30px ${C.cy}33` }} />;
          })}
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// K 25.73-28.23: frase digitada palavra a palavra com chips flutuando.
const K_CHIPS = [['Reunião', 'chat', 150, 170], ['Clientes', 'user', 470, 140], ['Lançamento', 'star', 700, 250], ['Café da manhã', 'coffee', 1180, 140], ['Viagem', 'plane', 1460, 300], ['Equipe', 'user', 1150, 700], ['Vendas', 'chart', 1420, 840], ['Evento', 'cal', 880, 870], ['Família', 'star', 420, 860], ['Agenda', 'cal', 200, 690]];
function SK({ t }) {
  const a = 25.73;
  const words = 'Então, enquanto você cuida do seu negócio,'.split(' ');
  const W_AT = [26.0, 26.45, 26.8, 27.05, 27.35, 27.55, 27.75];
  const out = it(t, 28.05, 28.3, 0, 1, eIO);
  return (
    <Bg glow={0.18 * it(t, a, a + 0.6, 0, 1)}>
      <AbsoluteFill style={{ transform: `scale(${1 + (t - a) * 0.05})`, opacity: 1 - out }}>
        {K_CHIPS.map(([s, ic, x, y], i) => {
          const q = it(t, 26.05 + i * 0.1, 26.5 + i * 0.1, 0, 1, eBack);
          const fy = Math.sin(t * 1.6 + i) * 8;
          return <Chip key={s} icon={ic} s={1.5 + (i % 3) * 0.12} style={{ position: 'absolute', left: x, top: y + fy, opacity: Math.min(1, q) * (i % 4 === 1 ? 0.6 : 1), transform: `scale(${q})`, filter: `blur(${i % 4 === 1 ? 2.5 : 0}px)` }}>{s}</Chip>;
        })}
        <div style={{ position: 'absolute', left: 200, top: 500, fontFamily: FONT, fontWeight: 600, fontSize: 72, color: C.ink, whiteSpace: 'nowrap' }}>
          {words.map((w, i) => {
            const q = it(t, W_AT[i], W_AT[i] + 0.3, 0, 1);
            const hi = i >= 5;
            return <span key={i} style={{ display: 'inline-block', marginRight: 16, opacity: q, filter: `blur(${(1 - q) * 10}px)`, color: hi ? C.cy : C.ink }}>{w}</span>;
          })}
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// L 28.23-30.45: "a INSERT (moeda) cuida do seu filme."
function SL({ t }) {
  const a = 28.23;
  const dot = it(t, a, a + 0.2, 1, 0);
  const coinQ = it(t, 28.7, 29.0, 0, 1, eBack);
  const parts = [['cuida', 29.0], ['do', 29.3], ['seu', 29.42], ['filme.', 29.6]];
  const out = it(t, 30.2, 30.45, 0, 1, eIO);
  return (
    <Bg glow={0.16}>
      <AbsoluteFill style={{ opacity: 1 - out * 0.7, filter: `blur(${out * 6}px)`, transform: `scale(${1 + (t - a) * 0.04})`, transformOrigin: '30% 50%' }}>
        {dot > 0 && <div style={{ position: 'absolute', left: 240, top: 532, width: 24 * dot + 4, height: 24 * dot + 4, borderRadius: '50%', border: `3px solid ${C.cy}`, opacity: dot }} />}
        <div style={{ position: 'absolute', left: 240, top: 490, display: 'flex', alignItems: 'center', gap: 30, fontFamily: FONT, fontWeight: 700, fontSize: 84, color: C.ink, whiteSpace: 'nowrap' }}>
          <span style={{ opacity: it(t, 28.4, 28.65, 0, 1), filter: `blur(${it(t, 28.4, 28.65, 12, 0)}px)` }}>a <span style={{ color: C.cy }}>INSERT</span></span>
          <div style={{ width: 96 * coinQ, display: 'flex', justifyContent: 'center' }}>{coinQ > 0.02 && <Coin s={96 * coinQ} spin={(t - 28.7) * 0.9} />}</div>
          {parts.map(([w, x]) => {
            const q = it(t, x, x + 0.3, 0, 1);
            return <span key={w} style={{ opacity: q, filter: `blur(${(1 - q) * 12}px)` }}>{w}</span>;
          })}
        </div>
      </AbsoluteFill>
    </Bg>
  );
}
// M 30.4-35.5: moeda cresce e vira a tela, logo desenhado, assinatura.
function SM({ t }) {
  const a = 30.4;
  const g = it(t, a, a + 0.42, 0, 1, Easing.bezier(0.6, 0, 0.3, 1));
  const r = interpolate(g, [0, 1], [48, 2300]);
  const logoP = it(t, 30.8, 31.55, 0, 1, Easing.linear);
  const logoOut = it(t, 31.95, 32.25, 0, 1, eIO);
  const site = 'insertmedia.com.br';
  const st = typed(site, t, 32.25, 30);
  const tag = it(t, 32.6, 33.0, 0, 1);
  const end = it(t, 35.05, 35.5, 0, 1);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <div style={{ position: 'absolute', left: 240 + 34 + 96 / 2 * 0 + 300 - r, top: 540 - r, width: r * 2, height: r * 2, borderRadius: '50%', background: `radial-gradient(circle at 50% 50%, ${C.cyD} 0%, #0b5bb8 45%, ${C.cyDeep} 100%)`, boxShadow: `0 0 0 ${30 * (1 - g)}px ${C.cy}55` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 45% 45% at 50% 50%, rgba(160,230,255,0.28), rgba(0,0,0,0) 70%)', opacity: g }} />
      <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 1 - logoOut, filter: `blur(${logoOut * 14}px)`, transform: `scale(${1 + (t - 30.8) * 0.06})` }}>
        {t > 30.75 && <Logo h={120} p={logoP} />}
      </AbsoluteFill>
      <AbsoluteFill style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 66, color: '#fff', textShadow: '0 0 30px rgba(255,255,255,0.8), 0 0 70px rgba(160,230,255,0.7)', transform: `scale(${1 + Math.max(0, t - 32.25) * 0.035})` }}>{st}</div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 20, letterSpacing: 6, color: 'rgba(255,255,255,0.85)', opacity: tag }}>PRODUTORA AUDIOVISUAL COM IA GENERATIVA</div>
      <AbsoluteFill style={{ background: '#000', opacity: end }} />
    </AbsoluteFill>
  );
}

// ================================================================= sons (SFX nos cortes, como a referência)
const SFX = [
  [0.0, 'impact', 0.5], [0.45, 'whoosh', 0.45], [1.5, 'swipe', 0.4], [2.0, 'pop', 0.35], [3.1, 'swipe', 0.3], [3.25, 'pop', 0.35], [4.2, 'swipe', 0.3], [4.35, 'pop', 0.35],
  [4.3, 'tick', 0.3], [4.5, 'tick', 0.3], [4.72, 'tick', 0.3], [5.65, 'whoosh', 0.35], [5.85, 'riser', 0.25], [6.2, 'type', 0.25], [6.7, 'type', 0.25], [7.2, 'type', 0.25],
  [7.95, 'whoosh', 0.5], [8.5, 'pop', 0.35], [9.55, 'whoosh', 0.35], [9.8, 'type', 0.3], [10.1, 'type', 0.3], [10.4, 'ding', 0.3], [10.95, 'pop', 0.4], [11.25, 'pop', 0.35], [11.55, 'pop', 0.35],
  [12.2, 'impact', 0.35], [13.0, 'swipe', 0.3], [13.7, 'swipe', 0.3], [14.5, 'swipe', 0.3], [15.9, 'whoosh', 0.4], [16.45, 'tick', 0.45], [16.55, 'ding', 0.3], [17.2, 'whoosh', 0.45],
  [18.22, 'swipe', 0.35], [19.0, 'swipe', 0.35], [20.0, 'whoosh', 0.35], [20.15, 'tick', 0.35], [21.0, 'tick', 0.35], [21.95, 'tick', 0.35], [22.1, 'ding', 0.25],
  [23.0, 'riser', 0.3], [24.15, 'pop', 0.35], [25.3, 'ding', 0.3], [25.7, 'whoosh', 0.3], [26.0, 'pop', 0.25], [26.5, 'pop', 0.2], [27.0, 'pop', 0.2],
  [28.2, 'swipe', 0.3], [28.7, 'pop', 0.4], [30.35, 'whoosh', 0.5], [30.8, 'impact', 0.55], [32.2, 'swipe', 0.3],
];

export function InsertPlay({ music = null, mute = false }) {
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [
    [0, 0.5, SA], [0.5, 1.62, SB], [1.6, 5.78, SC], [5.73, 8.0, SD], [8.0, 12.25, SE], [12.23, 15.95, SF], [15.93, 17.5, SG],
    [17.45, 20.05, SH], [20.0, 22.73, SI], [22.73, 25.73, SJ], [25.73, 28.3, SK], [28.23, 30.5, SL], [30.4, 36, SM],
  ];
  const active = scenes.filter(([a, b]) => win(t, a, b));
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {/* câmera viva: deriva lenta e contínua por cima de tudo (a referência nunca fica parada; ela é filmada na mão) */}
      <AbsoluteFill style={{ transform: `translate(${Math.sin(t * 0.7) * 14 + Math.sin(t * 1.9) * 4}px, ${Math.cos(t * 0.55) * 10 + Math.sin(t * 2.3) * 3}px) rotate(${Math.sin(t * 0.4) * 0.35}deg) scale(${1.03 + Math.sin(t * 0.5) * 0.012})` }}>
        {active.map(([a, , S], i) => <AbsoluteFill key={a} style={{ zIndex: i }}><S t={t} /></AbsoluteFill>)}
      </AbsoluteFill>
            {music && <Audio src={staticFile(music)} volume={0.55} />}
      {!mute && SFX.map(([s, n, v], i) => (
        <Sequence key={i} from={Math.round(s * FPS)} durationInFrames={50} layout="none"><Audio src={staticFile(`sfx2/${n}.wav`)} volume={v} /></Sequence>
      ))}
    </AbsoluteFill>
  );
}

/** Versão vertical (Reels): o comercial 16:9 no meio, como o monitor da referência, com reflexo embaixo. */
export function InsertPlayV(props) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#01040c' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 30% at 50% 50%, rgba(79,200,255,0.16), rgba(0,0,0,0) 70%)' }} />
      <div style={{ position: 'absolute', left: 0, top: 656, width: 1920, height: 1080, transform: 'scale(0.5625)', transformOrigin: '0 0', boxShadow: '0 0 120px rgba(79,200,255,0.25)' }}>
        <InsertPlay {...props} />
      </div>
      <div style={{ position: 'absolute', left: 0, top: 656 + 608 + 14, width: 1920, height: 1080, transform: 'scale(0.5625, -0.5625)', transformOrigin: '0 0', opacity: 0.18, filter: 'blur(6px)', WebkitMaskImage: 'linear-gradient(0deg, rgba(0,0,0,0.9), rgba(0,0,0,0) 40%)' }}>
        <InsertPlay music={null} mute />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 54, color: '#fff', opacity: interpolate(f, [0, 10], [0, 1], cl) }}>
        Comercial feito pela <span style={{ color: C.cy }}>INSERT</span>
      </div>
    </AbsoluteFill>
  );
}
