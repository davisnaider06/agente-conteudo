import { useCurrentFrame, interpolate, spring, Easing } from 'remotion';
import { card, cl, ease, FONT, MONO, Sfx, cueOf, inAt, countUp, Check, Cross, Heart, Eye, User, Arrow, Star, Phone } from '../lib.jsx';

export const KEYS = [];
export const HUD_LABEL = 'INSERT // CENAS DE CINEMA';

// ---------- utilitários de layout (canvas 720x1280, área livre y 190 a 870) ----------
const W = 720;
const mid = (w) => Math.round((W - w) / 2);
const at = (x, y, w) => ({ position: 'absolute', left: x, top: y, width: w, boxSizing: 'border-box' });
const centered = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const mini = (T, r = 20) => {
  const b = card(T);
  return { ...b, borderRadius: r, border: T.dark ? b.border : `4px solid ${T.ink}`, boxShadow: T.dark ? b.boxShadow : `6px 6px 0 ${T.ink}` };
};
const op = (s) => Math.min(1, Math.max(0, s * 1.4));
const bob = (frame, k = 0, a = 4) => Math.sin(frame / 11 + k) * a;
const monoS = (T, c) => ({ fontFamily: MONO, fontWeight: 600, fontSize: 30, letterSpacing: 1, color: c || T.muted, whiteSpace: 'nowrap', lineHeight: 1.2 });
const big = (T, size = 38, c) => ({ fontFamily: FONT, fontWeight: 900, fontSize: size, letterSpacing: -0.5, color: c || T.ink, lineHeight: 1.05, whiteSpace: 'nowrap' });

// miniatura de cena: janela de luz + silhueta
function Shot({ T, w, h, light = 0.6, winLeft = 0.12, blur = 0, frame = 0 }) {
  return (
    <div style={{ position: 'relative', width: w, height: h, overflow: 'hidden', background: T.soft, borderRadius: 12, flexShrink: 0 }}>
      <div style={{ position: 'absolute', left: w * winLeft, top: h * 0.12, width: w * 0.3, height: h * 0.45, background: T.accent, opacity: 0.25 + 0.6 * light, borderRadius: 6, boxShadow: `0 0 ${Math.round(20 * light)}px ${T.accent}`, filter: blur ? `blur(${blur}px)` : undefined }} />
      <div style={{ position: 'absolute', left: w * 0.5 - h * 0.14, top: h * 0.32 + Math.sin(frame / 12) * 1.5, width: h * 0.28, height: h * 0.28, borderRadius: '50%', background: T.ink }} />
      <div style={{ position: 'absolute', left: w * 0.5 - h * 0.26, top: h * 0.62, width: h * 0.52, height: h * 0.5, borderRadius: `${h * 0.26}px ${h * 0.26}px 0 0`, background: T.ink, opacity: 0.85 }} />
    </div>
  );
}

// ---------- cenas ----------
// 1. foto de banco de imagem desliza em "banco"; selo 4 FRASES carimba em "quatro"; X em "resolvem"
function S1({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cBanco = cueOf(scene, fps, 'banco', 0, 1.34);
  const cQuatro = cueOf(scene, fps, 'quatro', 0, 2.82);
  const cRes = cueOf(scene, fps, 'resolvem', 0, 3.54);
  const a = inAt(frame, cBanco - 4, fps, { damping: 11, mass: 0.8 });
  const swing = frame > cBanco + 4 ? Math.sin((frame - cBanco) / 5) * 4 * Math.exp(-(frame - cBanco) / 25) : 0;
  const b = spring({ frame: frame - (cQuatro - 4), fps, config: { damping: 9, mass: 0.9 } });
  const n = countUp(frame, cQuatro - 2, cQuatro + 12, 0, 4);
  const ok = inAt(frame, cRes - 2, fps, { damping: 10, mass: 0.6 });
  const w = 400;
  return (
    <>
      <div style={{ ...at(mid(w), 200, w), ...mini(T), overflow: 'hidden', opacity: op(a), transformOrigin: '50% 0',
        transform: `translateX(${(1 - a) * -520}px) rotate(${(1 - a) * -14 + swing}deg) translateY(${bob(frame, 0, 3)}px)` }}>
        <div style={{ position: 'relative', height: 140, background: T.soft, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: `repeating-linear-gradient(135deg, ${T.ink}14 0 14px, transparent 14px 28px)`, backgroundPosition: `${frame * 0.6}px 0px` }} />
          <div style={{ position: 'absolute', left: 280, top: 20, width: 54, height: 54, borderRadius: '50%', background: `${T.muted}66` }} />
          <div style={{ position: 'absolute', left: -20, right: -20, bottom: 0, height: 80, background: `${T.muted}55`, clipPath: 'polygon(0 100%, 22% 20%, 40% 70%, 62% 10%, 84% 60%, 100% 30%, 100% 100%)', transform: `translateX(${Math.sin(frame / 20) * 8}px)` }} />
          <div style={{ position: 'absolute', inset: 0, ...centered, fontFamily: FONT, fontWeight: 900, fontSize: 110, color: `${T.ink}30` }}>©</div>
          {frame >= cRes - 2 ? (
            <div style={{ position: 'absolute', inset: 0, ...centered, opacity: op(ok), transform: `scale(${0.4 + 0.6 * ok})` }}>
              <div style={{ width: 96, height: 96, borderRadius: 48, background: T.accent, ...centered }}><Cross s={56} c={T.onAccent} /></div>
            </div>
          ) : null}
        </div>
        <div style={{ ...monoS(T, T.ink), padding: '12px 10px', textAlign: 'center' }}>BANCO DE IMAGEM</div>
      </div>
      {frame >= cQuatro - 4 ? (
        <div style={{ ...at(460, 450, 230), ...mini(T), padding: '12px 18px', display: 'flex', alignItems: 'center', gap: 14, opacity: op(b),
          transform: `scale(${2 - Math.min(1, b)}) rotate(${-6 + (1 - b) * 14}deg) translateY(${bob(frame, 1, 4)}px)` }}>
          <span style={{ ...big(T, 84, T.accent), fontVariantNumeric: 'tabular-nums', minWidth: 52, textAlign: 'center' }}>{n}</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={monoS(T, T.ink)}>FRASES</span>
            <div style={{ width: 44, height: 44, borderRadius: 22, background: T.ink, ...centered, transform: `scale(${frame >= cRes - 2 ? ok : 0})` }}><Check s={28} c={T.bg} /></div>
          </div>
        </div>
      ) : null}
      <Sfx at={cBanco - 4} name="whoosh" volume={0.5} />
      <Sfx at={cQuatro - 4} name="impact" volume={0.55} />
      <Sfx at={cQuatro + 6} name="tick" volume={0.35} />
      <Sfx at={cRes - 2} name="ding" volume={0.4} />
    </>
  );
}

// 2. pedido "padaria bonita" sendo digitado; qualidade despenca; 200 views em "graça"
function S2({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cPed = cueOf(scene, fps, 'pedia', 0, 0.37);
  const cPad = cueOf(scene, fps, 'padaria', 0, 0.95);
  const cBon = cueOf(scene, fps, 'bonita', 0, 1.29);
  const cCena = cueOf(scene, fps, 'cena', 0, 2.35);
  const cGr = cueOf(scene, fps, 'graca', 0, 2.93);
  const a = inAt(frame, cPed - 6, fps);
  const txt = 'padaria bonita';
  const typed = Math.floor(interpolate(frame, [cPad - 3, cBon + 10], [0, txt.length], cl));
  const q = interpolate(frame, [cCena - 2, cGr + 8], [0.92, 0.16], { ...cl, easing: ease });
  const v = inAt(frame, cGr - 4, fps, { damping: 12, mass: 0.7 });
  const views = countUp(frame, cGr - 2, cGr + 30, 0, 200);
  const line = interpolate(frame, [cGr, cGr + 24], [0, 1], cl);
  const w = 420;
  return (
    <>
      <div style={{ ...at(mid(w), 200, w), ...mini(T), padding: '16px 22px', opacity: op(a), transform: `translateY(${(1 - a) * 60 + bob(frame, 0, 3)}px) rotate(${(1 - a) * 5 - 1}deg)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 16, height: 16, borderRadius: 8, background: T.accent, opacity: Math.floor(frame / 10) % 2 ? 0.3 : 1 }} />
          <span style={monoS(T)}>SEU PEDIDO</span>
        </div>
        <div style={{ ...big(T, 42), fontWeight: 800, marginTop: 8, minHeight: 46 }}>
          {txt.slice(0, typed)}<span style={{ color: T.accent, opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <span style={monoS(T)}>QUALIDADE</span>
          <div style={{ flex: 1, height: 18, borderRadius: 9, border: `3px solid ${T.ink}`, overflow: 'hidden', background: T.paper }}>
            <div style={{ width: `${q * 100}%`, height: '100%', background: T.accent }} />
          </div>
        </div>
      </div>
      {frame >= cGr - 4 ? (
        <div style={{ ...at(24, 440, 240), ...mini(T), padding: '14px 18px', opacity: op(v), transform: `translateX(${(1 - v) * -280}px) translateY(${bob(frame, 2, 4)}px)` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Eye s={44} c={T.ink} />
            <span style={{ ...big(T, 56), fontVariantNumeric: 'tabular-nums' }}>{views}</span>
          </div>
          <div style={monoS(T)}>VIEWS</div>
          <svg width={190} height={40} viewBox="0 0 190 40" style={{ marginTop: 4 }}>
            <polyline points="0,30 40,31 80,28 120,32 160,30 190,31" fill="none" stroke={T.accent} strokeWidth="4" strokeLinecap="round" strokeDasharray="220" strokeDashoffset={220 * (1 - line)} />
          </svg>
        </div>
      ) : null}
      <Sfx at={cPed - 6} name="pop" volume={0.5} />
      <Sfx at={cPad - 3} name="type" volume={0.3} />
      <Sfx at={cPad + 7} name="type" volume={0.3} />
      <Sfx at={cGr - 4} name="glitch" volume={0.35} />
    </>
  );
}

// 3. quatro partes: QUEM, LUZ, CÂMERA, AJUSTE girando em 3D; seta de ordem acendendo
function S3({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cQ = cueOf(scene, fps, 'quatro', 0, 1.04);
  const cSem = cueOf(scene, fps, 'sempre', 0, 2.18);
  const cOrd = cueOf(scene, fps, 'ordem', 0, 2.8);
  const labels = ['QUEM', 'LUZ', 'CÂMERA', 'AJUSTE'];
  const tw = 158, gap = 12, total = tw * 4 + gap * 3, x0 = mid(total);
  const track = interpolate(frame, [cSem - 2, cOrd + 16], [0, 1], { ...cl, easing: ease });
  return (
    <>
      <div style={{ ...at(x0, 200, total), display: 'flex', gap, perspective: 800 }}>
        {labels.map((t, i) => {
          const s = inAt(frame, cQ - 4 + i * 5, fps, { damping: 12, mass: 0.7 });
          const lit = frame >= cOrd - 6 + i * 5;
          return (
            <div key={i} style={{ ...mini(T, 18), boxSizing: 'border-box', width: tw, height: 132, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: lit ? T.accent : T.surface, opacity: op(s), transformOrigin: '50% 0', transform: `rotateX(${(1 - s) * -100}deg) translateY(${bob(frame, i, 3)}px)` }}>
              <div style={{ width: 52, height: 52, borderRadius: 26, background: lit ? T.onAccent : T.ink, color: lit ? T.accent : T.bg, ...centered, fontFamily: FONT, fontWeight: 900, fontSize: 32 }}>{i + 1}</div>
              <div style={{ ...big(T, 30, lit ? T.onAccent : T.ink), fontWeight: 800 }}>{t}</div>
            </div>
          );
        })}
      </div>
      <div style={{ ...at(x0, 360, total), height: 14 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, height: 14, width: `${track * 100}%`, borderRadius: 7, background: T.accent }} />
        {track > 0.02 ? <div style={{ position: 'absolute', left: `calc(${track * 100}% - 26px)`, top: -16 }}><Arrow s={46} c={T.accent} /></div> : null}
      </div>
      {labels.map((_, i) => <Sfx key={i} at={cQ - 4 + i * 5} name="pop" volume={0.35} />)}
      <Sfx at={cOrd + 14} name="ding" volume={0.4} />
    </>
  );
}

// 4. passo 1: chips QUEM e + EMOÇÃO lado a lado, sem sobreposição
function S4({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cPri = cueOf(scene, fps, 'primeiro', 0, 0.31);
  const cQuem = cueOf(scene, fps, 'quem', 0, 1.25);
  const cApa = cueOf(scene, fps, 'aparece', 0, 1.59);
  const cSen = cueOf(scene, fps, 'sente', 0, 2.55);
  const chip = inAt(frame, cPri - 4, fps);
  const q = inAt(frame, cQuem - 4, fps);
  const ap = interpolate(frame, [cApa - 2, cApa + 10], [0, 1], cl);
  const e = inAt(frame, cSen - 4, fps);
  const hb = inAt(frame, cSen + 2, fps, { damping: 8, mass: 0.5 });
  const fill = interpolate(frame, [cPri, cPri + 10], [0, 1], cl);
  const beat = 1 + 0.14 * Math.abs(Math.sin(frame / 6));
  return (
    <>
      <div style={{ ...at(mid(300), 200, 300), ...mini(T, 18), padding: '10px 18px', opacity: op(chip), transform: `translateY(${(1 - chip) * 40}px) scale(${0.8 + 0.2 * Math.min(1, chip)})` }}>
        <div style={{ ...monoS(T, T.ink), textAlign: 'center' }}>PASSO 1 DE 4</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {[0, 1, 2, 3].map((k) => (
            <div key={k} style={{ flex: 1, height: 12, borderRadius: 6, border: `3px solid ${T.ink}`, background: T.paper, overflow: 'hidden' }}>
              <div style={{ width: `${k === 0 ? fill * 100 : 0}%`, height: '100%', background: T.accent }} />
            </div>
          ))}
        </div>
      </div>
      {frame >= cQuem - 4 ? (
        <div style={{ ...at(40, 300, 160), ...mini(T, 16), height: 50, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          opacity: op(q), transform: `translateX(${(1 - q) * -240}px) translateY(${bob(frame, 0, 2)}px)` }}>
          <div style={{ width: 30, height: 30, borderRadius: 15, background: T.accent, ...centered, flexShrink: 0, transform: `scale(${1 + 0.3 * Math.sin(ap * Math.PI)})` }}><User s={20} c={T.onAccent} /></div>
          <span style={{ ...big(T, 30), fontWeight: 800 }}>QUEM</span>
        </div>
      ) : null}
      {frame >= cSen - 4 ? (
        <div style={{ ...at(220, 300, 200), ...mini(T, 16), height: 50, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          opacity: op(e), transform: `translateX(${(1 - e) * 300}px) translateY(${bob(frame, 2, 2)}px)` }}>
          <span style={{ ...big(T, 30, T.accent) }}>+</span>
          <span style={{ ...big(T, 30), fontWeight: 800 }}>EMOÇÃO</span>
          <div style={{ position: 'absolute', right: -14, top: -16, width: 34, height: 34, borderRadius: 17, background: T.accent, ...centered, transform: `scale(${(frame >= cSen + 2 ? hb : 0) * beat})` }}>
            <Heart s={20} c={T.onAccent} />
          </div>
        </div>
      ) : null}
      <Sfx at={cPri - 4} name="tick" volume={0.4} />
      <Sfx at={cQuem - 4} name="swipe" volume={0.5} />
      <Sfx at={cApa - 2} name="pop" volume={0.4} />
      <Sfx at={cSen - 4} name="pop" volume={0.55} />
    </>
  );
}

// 5. exemplo: ficha "Dona de padaria", relógio 5:00, carimbo EMOCIONADA
function S5({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cDona = cueOf(scene, fps, 'dona', 0, 1.18);
  const cPad = cueOf(scene, fps, 'padaria', 0, 1.52);
  const cAs = cueOf(scene, fps, 'as', 0, 1.94);
  const cCinco = cueOf(scene, fps, 'cinco', 0, 2.24);
  const cMan = cueOf(scene, fps, 'manha', 0, 2.72);
  const cEmo = cueOf(scene, fps, 'emocionada', 0, 3.02);
  const f = inAt(frame, cDona - 6, fps);
  const nameW = interpolate(frame, [cDona - 2, cPad + 8], [0, 1], { ...cl, easing: ease });
  const ck = inAt(frame, cAs - 4, fps, { damping: 10, mass: 0.7 });
  const hv = interpolate(frame, [cCinco - 4, cCinco + 14], [1, 5], { ...cl, easing: ease });
  const mAng = interpolate(frame, [cAs - 2, cCinco + 14], [0, 1440], { ...cl, easing: Easing.out(Easing.cubic) });
  const manha = interpolate(frame, [cMan - 3, cMan + 5], [0, 1], cl);
  const st = spring({ frame: frame - (cEmo - 2), fps, config: { damping: 9, mass: 0.9 } });
  return (
    <>
      <div style={{ ...at(140, 200, 440), ...mini(T), padding: '16px 22px', opacity: op(f), transform: `translateY(${(1 - f) * 60 + bob(frame, 0, 3)}px) scale(${0.9 + 0.1 * Math.min(1, f)})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><User s={30} c={T.accent} /><span style={monoS(T)}>PERSONAGEM</span></div>
        <div style={{ ...big(T, 38), marginTop: 6, clipPath: `inset(0 ${(1 - nameW) * 100}% 0 0)` }}>Dona de padaria</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10, height: 50 }}>
          <span style={monoS(T)}>EMOÇÃO:</span>
          {frame < cEmo - 2 ? <span style={{ ...monoS(T), opacity: 0.5 + 0.5 * Math.sin(frame / 5) }}>_ _ _</span> : null}
        </div>
      </div>
      {frame >= cEmo - 2 ? (
        <div style={{ position: 'absolute', left: 312, top: 312, padding: '4px 16px', border: `5px solid ${T.accent}`, borderRadius: 12, background: T.surface, ...big(T, 32, T.accent),
          opacity: Math.min(1, st * 1.6), transform: `rotate(-6deg) scale(${2 - Math.min(1, st)})` }}>EMOCIONADA</div>
      ) : null}
      {frame >= cAs - 4 ? (
        <div style={{ ...at(466, 440, 240), ...mini(T), padding: '14px 14px', opacity: op(ck), transform: `translateX(${(1 - ck) * 280}px) translateY(${bob(frame, 1, 4)}px)` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width={70} height={70} viewBox="0 0 70 70" style={{ flexShrink: 0 }}>
              <circle cx="35" cy="35" r="30" fill={T.paper} stroke={T.ink} strokeWidth="5" />
              <line x1="35" y1="35" x2="35" y2="18" stroke={T.ink} strokeWidth="6" strokeLinecap="round" transform={`rotate(${hv * 30} 35 35)`} />
              <line x1="35" y1="35" x2="35" y2="10" stroke={T.accent} strokeWidth="4" strokeLinecap="round" transform={`rotate(${mAng} 35 35)`} />
              <circle cx="35" cy="35" r="4" fill={T.ink} />
            </svg>
            <span style={{ ...big(T, 50), fontVariantNumeric: 'tabular-nums' }}>{Math.round(hv)}:00</span>
          </div>
          <div style={{ ...monoS(T, T.accent), marginTop: 6, opacity: manha, transform: `translateY(${(1 - manha) * 10}px)` }}>DA MANHÃ</div>
        </div>
      ) : null}
      <Sfx at={cDona - 6} name="pop" volume={0.5} />
      <Sfx at={cAs - 4} name="tick" volume={0.4} />
      <Sfx at={cCinco + 10} name="ding" volume={0.35} />
      <Sfx at={cEmo - 2} name="impact" volume={0.6} />
    </>
  );
}

// 6. re-gancho: claquete bate em "filme"
function S6({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cProx = cueOf(scene, fps, 'proximo', 0, 0.63);
  const cFaz = cueOf(scene, fps, 'faz', 0, 1.53);
  const cFil = cueOf(scene, fps, 'filme', 0, 2.01);
  const a = inAt(frame, cProx - 8, fps, { damping: 13, mass: 0.8 });
  const shut = frame >= cFil;
  const arm = interpolate(frame, [cFil - 3, cFil], [-9, 0], cl) + (frame < cFil - 3 ? Math.sin(frame / 4) * 1.5 : 0);
  const flash = interpolate(frame, [cFil, cFil + 10], [1, 0], cl);
  const pop = inAt(frame, cFil, fps, { damping: 9, mass: 0.6 });
  const w = 340;
  const stripe = `repeating-linear-gradient(-60deg, ${T.ink} 0 28px, ${T.surface} 28px 56px)`;
  return (
    <>
      <div style={{ ...at(mid(w), 246, w), opacity: op(a), transform: `perspective(900px) rotateY(${(1 - a) * 80}deg) translateY(${bob(frame, 0, 3)}px)` }}>
        <div style={{ height: 44, borderRadius: 10, border: `4px solid ${T.ink}`, background: stripe, transformOrigin: '6px 100%', transform: `rotate(${arm}deg)` }} />
        <div style={{ ...mini(T, 16), background: T.ink, overflow: 'hidden', marginTop: 4, position: 'relative' }}>
          <div style={{ height: 36, background: stripe, borderBottom: `4px solid ${T.ink}` }} />
          <div style={{ padding: '10px 12px', ...centered, height: 64 }}>
            {shut
              ? <span style={{ ...big(T, 32, T.bg), transform: `scale(${0.6 + 0.4 * pop})` }}>PARECE FILME</span>
              : <span style={{ ...big(T, 30, T.bg), opacity: 0.85 }}>PRÓXIMO PASSO</span>}
          </div>
          <div style={{ display: 'flex', gap: 10, padding: '0 10px 12px', transform: `translateX(${-((frame * 2) % 34)}px)` }}>
            {Array.from({ length: 12 }, (_, k) => <div key={k} style={{ width: 24, height: 14, borderRadius: 3, background: T.bg, opacity: 0.55, flexShrink: 0 }} />)}
          </div>
          {flash > 0 && shut ? <div style={{ position: 'absolute', inset: 0, background: T.accent, opacity: flash * 0.6 }} /> : null}
        </div>
      </div>
      <Sfx at={cProx - 8} name="whoosh" volume={0.5} />
      <Sfx at={cFaz - 4} name="riser" volume={0.3} />
      <Sfx at={cFil - 1} name="shutter" volume={0.6} />
      <Sfx at={cFil + 1} name="impact" volume={0.5} />
    </>
  );
}

// 7. passo 2: camadas LUZ DOURADA (janela acende) e FUNDO DESFOCADO (bokeh desfoca)
function S7({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cSeg = cueOf(scene, fps, 'segundo', 0, 0.33);
  const cLuz = cueOf(scene, fps, 'luz', 0, 1.03);
  const cJan = cueOf(scene, fps, 'janela', 0, 1.89);
  const cFun = cueOf(scene, fps, 'fundo', 0, 2.55);
  const cDes = cueOf(scene, fps, 'desfocado', 0, 2.87);
  const badge = inAt(frame, cSeg - 4, fps, { damping: 9, mass: 0.6 });
  const l1 = inAt(frame, cLuz - 4, fps, { damping: 13, mass: 0.8 });
  const l2 = inAt(frame, cFun - 4, fps, { damping: 13, mass: 0.8 });
  const glow = interpolate(frame, [cLuz, cJan + 6], [0.2, 1], { ...cl, easing: ease });
  const blur = interpolate(frame, [cDes - 2, cDes + 12], [0, 6], cl);
  const bokeh = [[10, 12, 22], [44, 8, 18], [56, 46, 26], [14, 50, 16], [34, 30, 14]];
  return (
    <>
      <div style={{ ...at(92, 228, 56), height: 56, borderRadius: 28, background: T.accent, ...centered, ...big(T, 34, T.onAccent), opacity: op(badge), transform: `scale(${badge}) rotate(${(1 - badge) * -180}deg)` }}>2</div>
      {frame >= cLuz - 4 ? (
        <div style={{ ...at(160, 200, 400), ...mini(T), height: 112, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 18, overflow: 'hidden',
          opacity: op(l1), transformOrigin: '50% 0', transform: `perspective(700px) rotateX(${(1 - l1) * 80}deg) translateY(${bob(frame, 0, 3)}px)` }}>
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, ${T.accent}44, transparent 60%)`, opacity: glow }} />
          <div style={{ width: 84, height: 84, borderRadius: 8, border: `4px solid ${T.ink}`, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, padding: 4, boxSizing: 'border-box', flexShrink: 0, background: T.ink,
            boxShadow: `0 0 ${Math.round(30 * glow)}px ${T.accent}` }}>
            {[0, 1, 2, 3].map((k) => <div key={k} style={{ background: T.accent, opacity: 0.25 + 0.75 * glow * (0.85 + 0.15 * Math.sin(frame / 5 + k)), borderRadius: 2 }} />)}
          </div>
          <div style={{ position: 'relative' }}>
            <div style={big(T, 34)}>LUZ</div>
            <div style={big(T, 34, T.accent)}>DOURADA</div>
          </div>
        </div>
      ) : null}
      {frame >= cFun - 4 ? (
        <div style={{ ...at(160, 334, 400), ...mini(T), height: 112, padding: '0 16px', display: 'flex', alignItems: 'center', gap: 18,
          opacity: op(l2), transformOrigin: '50% 0', transform: `perspective(700px) rotateX(${(1 - l2) * 80}deg) translateY(${bob(frame, 2, 3)}px)` }}>
          <div style={{ position: 'relative', width: 84, height: 84, borderRadius: 8, overflow: 'hidden', background: T.soft, border: `4px solid ${T.ink}`, boxSizing: 'border-box', flexShrink: 0 }}>
            <div style={{ position: 'absolute', inset: 0, filter: `blur(${blur}px)` }}>
              {bokeh.map(([x, y, r], k) => <div key={k} style={{ position: 'absolute', left: x + Math.sin(frame / 15 + k) * 3, top: y, width: r, height: r, borderRadius: '50%', background: k % 2 ? T.accent : T.muted, opacity: 0.8 }} />)}
            </div>
            <div style={{ position: 'absolute', left: 28, top: 30, width: 22, height: 22, borderRadius: 11, background: T.ink }} />
            <div style={{ position: 'absolute', left: 20, top: 54, width: 38, height: 30, borderRadius: '19px 19px 0 0', background: T.ink }} />
          </div>
          <div>
            <div style={big(T, 34)}>FUNDO</div>
            <div style={big(T, 34, T.accent)}>DESFOCADO</div>
          </div>
        </div>
      ) : null}
      <Sfx at={cSeg - 4} name="pop" volume={0.45} />
      <Sfx at={cLuz - 4} name="whoosh" volume={0.5} />
      <Sfx at={cJan} name="ding" volume={0.35} />
      <Sfx at={cFun - 4} name="swipe" volume={0.5} />
    </>
  );
}

// 8. passo 3: quase ninguém pede; celular com câmera avançando devagar até o rosto
function S8({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cNing = cueOf(scene, fps, 'ninguem', 0, 1.15);
  const cPede = cueOf(scene, fps, 'pede', 0, 1.47);
  const cCam = cueOf(scene, fps, 'camera', 0, 2.29);
  const cAv = cueOf(scene, fps, 'avancando', 0, 2.65);
  const cRosto = cueOf(scene, fps, 'rosto', 0, 4.19);
  const c1 = inAt(frame, cNing - 6, fps);
  const ph = inAt(frame, cCam - 4, fps, { damping: 14, mass: 0.8 });
  const zoom = interpolate(frame, [cAv, cRosto + 6], [1, 2.4], { ...cl, easing: Easing.inOut(Easing.quad) });
  const prog = interpolate(frame, [cAv, cRosto + 6], [0, 1], cl);
  const lab = inAt(frame, cAv - 4, fps);
  const lit = inAt(frame, cPede - 2, fps, { damping: 8, mass: 0.6 });
  const corner = (pos) => <div style={{ position: 'absolute', width: 26, height: 26, ...pos }} />;
  const cb = `4px solid ${T.accent}`;
  const blink = Math.floor(frame / 40) % 3 === 0 && frame % 40 < 4 ? 0.2 : 1;
  return (
    <>
      <div style={{ ...at(24, 200, 300), ...mini(T), padding: '12px 16px', opacity: op(c1), transform: `translateX(${(1 - c1) * -300}px) translateY(${bob(frame, 0, 3)}px)` }}>
        <div style={monoS(T, T.ink)}>QUASE NINGUÉM</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {[0, 1, 2, 3, 4, 5].map((k) => {
            const s = inAt(frame, cNing - 4 + k * 2, fps);
            const me = k === 4 && frame >= cPede - 2;
            return <div key={k} style={{ transform: `scale(${s * (me ? 1 + 0.25 * lit * Math.abs(Math.sin(frame / 6)) : 1)})`, opacity: me ? 1 : 0.35 }}><User s={34} c={me ? T.accent : T.ink} /></div>;
          })}
        </div>
      </div>
      {frame >= cCam - 4 ? (
        <div style={{ ...at(456, 210, 230), opacity: op(ph), transform: `perspective(900px) translateX(${(1 - ph) * 320}px) rotateY(${(1 - ph) * -50}deg) translateY(${bob(frame, 1, 4)}px)` }}>
          <Phone T={T} width={230}>
            <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, ${T.soft}, ${T.paper})` }} />
            <div style={{ position: 'absolute', inset: 0, transformOrigin: '107px 190px', transform: `scale(${zoom})` }}>
              <div style={{ position: 'absolute', left: 14, top: 80, width: 62, height: 96, borderRadius: 6, background: T.accent, opacity: 0.55, boxShadow: `0 0 30px ${T.accent}` }} />
              <div style={{ position: 'absolute', left: 75, top: 158, width: 64, height: 64, borderRadius: 32, background: T.ink }}>
                <div style={{ position: 'absolute', left: 16, top: 26, width: 8, height: 8 * blink, borderRadius: 4, background: T.surface }} />
                <div style={{ position: 'absolute', left: 40, top: 26, width: 8, height: 8 * blink, borderRadius: 4, background: T.surface }} />
              </div>
              <div style={{ position: 'absolute', left: 42, top: 230, width: 130, height: 170, borderRadius: '65px 65px 0 0', background: T.muted }} />
            </div>
            {corner({ left: 14, top: 72, borderLeft: cb, borderTop: cb })}
            {corner({ right: 14, top: 72, borderRight: cb, borderTop: cb })}
            {corner({ left: 14, bottom: 126, borderLeft: cb, borderBottom: cb })}
            {corner({ right: 14, bottom: 126, borderRight: cb, borderBottom: cb })}
            <div style={{ position: 'absolute', left: 16, top: 34, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 14, height: 14, borderRadius: 7, background: T.accent, opacity: Math.floor(frame / 12) % 2 ? 0.3 : 1 }} />
              <span style={monoS(T, T.ink)}>REC</span>
            </div>
            <div style={{ position: 'absolute', left: 16, right: 16, bottom: 108, height: 8, borderRadius: 4, background: `${T.ink}22` }}>
              <div style={{ width: `${prog * 100}%`, height: '100%', borderRadius: 4, background: T.accent }} />
            </div>
            <div style={{ position: 'absolute', left: 10, right: 10, bottom: 14, padding: '6px 0', borderRadius: 14, background: T.ink, textAlign: 'center', opacity: op(lab), transform: `translateY(${(1 - lab) * 30}px)` }}>
              <div style={monoS(T, T.bg)}>AVANÇO</div>
              <div style={monoS(T, T.bg)}>LENTO</div>
            </div>
          </Phone>
        </div>
      ) : null}
      <Sfx at={cNing - 6} name="pop" volume={0.45} />
      <Sfx at={cCam - 4} name="whoosh" volume={0.5} />
      <Sfx at={cAv} name="riser" volume={0.3} />
      <Sfx at={cRosto} name="shutter" volume={0.55} />
    </>
  );
}

// 9. erro de todos: 1ª versão, carimbo ERRO abaixo do cartão, cursor clicando "Aceitar"
function S9({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cErra = cueOf(scene, fps, 'erra', 0, 1.1);
  const cAce = cueOf(scene, fps, 'aceita', 0, 1.74);
  const a = inAt(frame, 0, fps);
  const shake = frame >= cErra && frame < cErra + 14 ? Math.sin(frame * 2.2) * 8 * (1 - (frame - cErra) / 14) : 0;
  const st = spring({ frame: frame - (cErra - 2), fps, config: { damping: 9, mass: 0.9 } });
  const mv = interpolate(frame, [cAce - 12, cAce + 2], [0, 1], { ...cl, easing: ease });
  const press = frame >= cAce + 3 && frame < cAce + 8;
  const clicked = frame >= cAce + 5;
  const ck = inAt(frame, cAce + 5, fps, { damping: 9, mass: 0.5 });
  const curOut = interpolate(frame, [cAce + 8, cAce + 14], [1, 0], cl);
  const cx = interpolate(mv, [0, 1], [600, 400]) + (1 - curOut) * 60;
  const cy = interpolate(mv, [0, 1], [560, 300]) + (1 - curOut) * 80;
  return (
    <>
      <div style={{ ...at(160, 200, 400), ...mini(T), padding: 18, display: 'flex', alignItems: 'center', gap: 16, opacity: op(a),
        transform: `translateX(${shake}px) scale(${0.6 + 0.4 * Math.min(1, a)}) rotate(${(1 - a) * -8}deg) translateY(${bob(frame, 0, 3)}px)` }}>
        <Shot T={T} w={120} h={96} light={0.15} frame={frame} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
          <span style={big(T, 32)}>1ª VERSÃO</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {clicked ? <div style={{ width: 34, height: 34, borderRadius: 17, background: T.ink, ...centered, flexShrink: 0, transform: `scale(${ck})` }}><Check s={22} c={T.bg} /></div> : null}
            <div style={{ padding: '6px 18px', borderRadius: 30, background: clicked ? T.ink : T.accent, transform: `scale(${press ? 0.88 : 1})` }}>
              <span style={{ ...big(T, 30, clicked ? T.bg : T.onAccent), fontWeight: 800 }}>{clicked ? 'Aceito' : 'Aceitar'}</span>
            </div>
          </div>
        </div>
      </div>
      {frame >= cErra - 2 ? (
        <div style={{ position: 'absolute', left: 296, top: 356, width: 146, height: 50, boxSizing: 'border-box', ...centered, border: `5px solid ${T.accent}`, borderRadius: 12, background: T.surface, ...big(T, 36, T.accent),
          opacity: Math.min(1, st * 1.6), transform: `rotate(6deg) scale(${1.6 - 0.6 * Math.min(1, st)})` }}>ERRO</div>
      ) : null}
      {frame >= cAce - 14 && curOut > 0 ? (
        <svg width={44} height={50} viewBox="0 0 30 36" style={{ position: 'absolute', left: cx, top: cy, transform: `scale(${press ? 0.85 : 1})`, opacity: interpolate(frame, [cAce - 14, cAce - 10], [0, 1], cl) * curOut }}>
          <path d="M4 2 L4 28 L11 22 L16 33 L21 31 L16 20 L26 20 Z" fill={T.ink} stroke={T.surface} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      ) : null}
      <Sfx at={0} name="pop" volume={0.45} />
      <Sfx at={cErra - 2} name="impact" volume={0.55} />
      <Sfx at={cErra} name="glitch" volume={0.3} />
      <Sfx at={cAce + 3} name="tick" volume={0.5} />
    </>
  );
}

// 10. passo 4: três versões, moldura comparando, checklist Gera 3 / Compara / Ajusta
function S10({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cGer = cueOf(scene, fps, 'gerar', 0, 1.47);
  const cTres = cueOf(scene, fps, 'tres', 0, 1.75);
  const cVer = cueOf(scene, fps, 'versoes', 0, 2.07);
  const cComp = cueOf(scene, fps, 'comparar', 0, 2.91);
  const cAju = cueOf(scene, fps, 'ajustar', 0, 3.81);
  const tw = 124, gap = 14, x0 = 160;
  const pos = interpolate(frame, [cComp - 2, cComp + 12, cComp + 26], [0, 2, 1], { ...cl, easing: ease });
  const hl = inAt(frame, cComp - 2, fps);
  const star = inAt(frame, cAju - 2, fps, { damping: 8, mass: 0.6 });
  const list = inAt(frame, cGer - 4, fps);
  const n = countUp(frame, cTres - 2, cTres + 10, 0, 3);
  const rows = [[`Gera ${n}`, cVer], ['Compara', cComp], ['Ajusta', cAju]];
  return (
    <>
      <div style={{ ...at(x0, 200, tw * 3 + gap * 2), display: 'flex', gap }}>
        {[0, 1, 2].map((i) => {
          const s = inAt(frame, cTres - 4 + i * 5, fps, { damping: 11, mass: 0.7 });
          return (
            <div key={i} style={{ ...mini(T, 16), width: tw, padding: 6, boxSizing: 'border-box', opacity: op(s), transform: `translateY(${(1 - s) * 80 + bob(frame, i, 3)}px) rotate(${(1 - s) * (i - 1) * 12}deg)` }}>
              <Shot T={T} w={104} h={90} light={0.3 + i * 0.3} winLeft={0.08 + i * 0.25} frame={frame + i * 7} />
              <div style={{ ...monoS(T, T.ink), textAlign: 'center', marginTop: 4 }}>V{i + 1}</div>
            </div>
          );
        })}
      </div>
      {frame >= cComp - 2 ? (
        <div style={{ position: 'absolute', left: x0 - 8 + pos * (tw + gap), top: 192, width: tw + 16, height: 160, borderRadius: 22, border: `6px solid ${T.accent}`, boxSizing: 'border-box', opacity: op(hl), transform: `scale(${0.8 + 0.2 * Math.min(1, hl)})` }} />
      ) : null}
      {frame >= cAju - 2 ? (
        <div style={{ position: 'absolute', left: x0 + tw + gap + tw - 30, top: 190, width: 48, height: 48, borderRadius: 24, background: T.accent, ...centered, transform: `scale(${star}) rotate(${(1 - star) * 120}deg)` }}><Star s={30} c={T.onAccent} /></div>
      ) : null}
      {frame >= cGer - 4 ? (
        <div style={{ ...at(24, 392, 250), ...mini(T), padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8, opacity: op(list), transform: `translateX(${(1 - list) * -280}px) translateY(${bob(frame, 2, 3)}px)` }}>
          {rows.map(([t, c], i) => {
            const k = inAt(frame, c - 2, fps, { damping: 9, mass: 0.5 });
            const done = frame >= c - 2;
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, height: 54 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, border: `4px solid ${T.ink}`, boxSizing: 'border-box', background: done ? T.accent : T.paper, ...centered, flexShrink: 0 }}>
                  {done ? <div style={{ transform: `scale(${k})` }}><Check s={26} c={T.onAccent} /></div> : null}
                </div>
                <span style={{ ...big(T, 32, done ? T.ink : T.muted), fontWeight: 800 }}>{t}</span>
              </div>
            );
          })}
        </div>
      ) : null}
      {[0, 1, 2].map((i) => <Sfx key={i} at={cTres - 4 + i * 5} name="pop" volume={0.35} />)}
      <Sfx at={cComp - 2} name="swipe" volume={0.5} />
      <Sfx at={cAju - 2} name="ding" volume={0.45} />
    </>
  );
}

// 11. resultado: tentativas 3/3 e selo APROVADO girando em "imaginou"
function S11({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cTres = cueOf(scene, fps, 'tres', 0, 0.44);
  const cImag = cueOf(scene, fps, 'imaginou', 0, 3.1);
  const a = inAt(frame, cTres - 6, fps);
  const n = countUp(frame, cTres - 2, cTres + 16, 0, 3);
  const st = spring({ frame: frame - (cImag - 4), fps, config: { damping: 11, mass: 0.8 } });
  return (
    <>
      <div style={{ ...at(160, 205, 400), ...mini(T), padding: '14px 20px', opacity: op(a), transform: `translateY(${(1 - a) * 70 + bob(frame, 0, 3)}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={monoS(T, T.ink)}>TENTATIVAS</span>
          <span style={{ ...big(T, 52, T.accent), fontVariantNumeric: 'tabular-nums' }}>{n}/3</span>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
          {[0, 1, 2].map((k) => (
            <div key={k} style={{ flex: 1, height: 22, borderRadius: 11, border: `4px solid ${T.ink}`, background: k < n ? T.accent : T.paper, transform: `scaleY(${k < n ? 1 + 0.15 * Math.sin(frame / 5 + k) : 1})` }} />
          ))}
        </div>
      </div>
      {frame >= cImag - 4 ? (
        <div style={{ ...at(466, 384, 230), height: 230, opacity: op(st), transform: `rotate(${(1 - st) * -220 - 8}deg) scale(${0.2 + 0.8 * st})` }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `5px dashed ${T.accent}`, transform: `rotate(${frame * 1.5}deg)` }} />
          <div style={{ position: 'absolute', inset: 14, borderRadius: '50%', background: T.accent, border: `4px solid ${T.ink}`, ...centered, flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 4 }}>{[0, 1, 2].map((k) => <Star key={k} s={26} c={T.onAccent} />)}</div>
            <span style={big(T, 30, T.onAccent)}>APROVADO</span>
            <Check s={34} c={T.onAccent} />
          </div>
        </div>
      ) : null}
      {[0, 1, 2].map((k) => <Sfx key={k} at={cTres - 2 + k * 6} name="tick" volume={0.4} />)}
      <Sfx at={cImag - 4} name="impact" volume={0.55} />
      <Sfx at={cImag + 6} name="ding" volume={0.4} />
    </>
  );
}

// 12. estudo: medidor conta até 54,2%, NÃO NOTAM; IA × REAL lado a lado
function S12({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cEst = cueOf(scene, fps, 'estudo', 0, 0.35);
  const c54 = cueOf(scene, fps, '54', 0, 0.79);
  const cNao = cueOf(scene, fps, 'nao', 0, 3.77);
  const cIA = cueOf(scene, fps, 'ia', 0, 4.95);
  const cGrav = cueOf(scene, fps, 'gravacao', 0, 5.63);
  const cReal = cueOf(scene, fps, 'real', 0, 6.09);
  const a = inAt(frame, cEst - 6, fps);
  const v = interpolate(frame, [c54 - 2, c54 + 50], [0, 54.2], { ...cl, easing: Easing.out(Easing.cubic) });
  const L = Math.PI * 72;
  const nao = inAt(frame, cNao - 3, fps);
  const box = inAt(frame, cIA - 6, fps);
  const t1 = inAt(frame, cIA - 4, fps, { damping: 9, mass: 0.6 });
  const t2 = inAt(frame, cGrav - 4, fps, { damping: 9, mass: 0.6 });
  const qm = inAt(frame, cReal - 4, fps, { damping: 7, mass: 0.6 });
  return (
    <>
      <div style={{ ...at(150, 200, 420), ...mini(T), padding: '14px 20px', opacity: op(a), transform: `scale(${0.7 + 0.3 * Math.min(1, a)}) translateY(${bob(frame, 0, 3)}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 16, height: 16, background: T.accent, borderRadius: 4 }} />
          <span style={monoS(T)}>ESTUDO</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 4 }}>
          <svg width={180} height={104} viewBox="0 0 180 104" style={{ flexShrink: 0 }}>
            <path d="M 18 94 A 72 72 0 0 1 162 94" fill="none" stroke={`${T.ink}22`} strokeWidth="16" strokeLinecap="round" />
            <path d="M 18 94 A 72 72 0 0 1 162 94" fill="none" stroke={T.accent} strokeWidth="16" strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - v / 100)} />
            <line x1="90" y1="94" x2="90" y2="38" stroke={T.ink} strokeWidth="6" strokeLinecap="round" transform={`rotate(${v * 1.8 - 90 + Math.sin(frame / 4) * 1.5} 90 94)`} />
            <circle cx="90" cy="94" r="8" fill={T.ink} />
          </svg>
          <div>
            <div style={{ ...big(T, 52), fontVariantNumeric: 'tabular-nums' }}>{v.toFixed(1).replace('.', ',')}%</div>
            <div style={{ ...monoS(T, T.accent), opacity: frame >= cNao - 3 ? op(nao) : 0, transform: `translateX(${(1 - Math.min(1, nao)) * 30}px)` }}>NÃO NOTAM</div>
          </div>
        </div>
      </div>
      {frame >= cIA - 6 ? (
        <div style={{ ...at(24, 440, 250), ...mini(T), padding: '12px 10px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', opacity: op(box), transform: `translateX(${(1 - box) * -260}px) translateY(${bob(frame, 2, 3)}px)` }}>
          {[['IA', t1], ['REAL', t2]].map(([lab, s], i) => (
            <div key={lab} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, order: i === 0 ? 0 : 2, transform: `scale(${s})` }}>
              <Shot T={T} w={86} h={104} light={0.8} frame={frame} />
              <span style={monoS(T, T.ink)}>{lab}</span>
            </div>
          ))}
          <div style={{ order: 1, alignSelf: 'center', marginTop: -30, ...big(T, 48, T.accent), transform: `scale(${frame >= cReal - 4 ? qm : 0}) translateY(${Math.sin(frame / 5) * 4}px)` }}>?</div>
        </div>
      ) : null}
      <Sfx at={cEst - 6} name="pop" volume={0.45} />
      <Sfx at={c54 - 2} name="riser" volume={0.3} />
      <Sfx at={cNao - 3} name="pop" volume={0.5} />
      <Sfx at={cIA - 4} name="tick" volume={0.45} />
      <Sfx at={cReal - 4} name="ding" volume={0.4} />
    </>
  );
}

// 13. o segredo: "Programa" riscado; EMOÇÃO + LUZ lado a lado, sólidos
function S13({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cNao = cueOf(scene, fps, 'nao', 0, 1.07);
  const cProg = cueOf(scene, fps, 'programa', 0, 1.49);
  const cEmo = cueOf(scene, fps, 'emocao', 0, 2.33);
  const cLuz = cueOf(scene, fps, 'luz', 0, 3.19);
  const p = inAt(frame, cNao - 4, fps);
  const strike = interpolate(frame, [cProg, cProg + 8], [0, 1], { ...cl, easing: ease });
  const x = inAt(frame, cProg + 2, fps, { damping: 9, mass: 0.5 });
  const e = inAt(frame, cEmo - 4, fps);
  const plus = inAt(frame, cEmo + 6, fps);
  const l = inAt(frame, cLuz - 4, fps);
  const beat = 1 + 0.14 * Math.abs(Math.sin(frame / 6));
  const rays = 0.4 + 0.6 * Math.abs(Math.sin(frame / 5));
  return (
    <>
      {frame >= cNao - 4 ? (
        <div style={{ ...at(200, 200, 320), ...mini(T), height: 80, padding: '0 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: strike > 0.5 ? T.soft : T.surface,
          opacity: op(p), transform: `translateY(${(1 - p) * 40 + bob(frame, 0, 3)}px)` }}>
          <span style={{ position: 'relative', ...big(T, 38, strike > 0.5 ? T.muted : T.ink), fontWeight: 800 }}>
            Programa
            <span style={{ position: 'absolute', left: -4, top: '52%', height: 6, borderRadius: 3, background: T.accent, width: `calc(${strike * 100}% + ${strike * 8}px)` }} />
          </span>
          <div style={{ width: 46, height: 46, borderRadius: 23, background: T.accent, ...centered, transform: `scale(${frame >= cProg + 2 ? x : 0})` }}><Cross s={26} c={T.onAccent} /></div>
        </div>
      ) : null}
      {frame >= cEmo - 4 ? (
        <div style={{ ...at(60, 330, 200), ...mini(T, 16), height: 50, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          opacity: op(e), transform: `perspective(700px) rotateY(${(1 - Math.min(1, e)) * -90}deg) translateY(${bob(frame, 1, 2)}px)` }}>
          <div style={{ transform: `scale(${beat})`, ...centered, flexShrink: 0 }}><Heart s={26} c={T.accent} /></div>
          <span style={{ ...big(T, 30), fontWeight: 800 }}>EMOÇÃO</span>
        </div>
      ) : null}
      {frame >= cEmo + 6 ? <div style={{ ...at(260, 330, 40), height: 50, ...centered, ...big(T, 40, T.accent), transform: `scale(${plus})` }}>+</div> : null}
      {frame >= cLuz - 4 ? (
        <div style={{ ...at(300, 330, 140), ...mini(T, 16), height: 50, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          opacity: op(l), transform: `perspective(700px) rotateY(${(1 - Math.min(1, l)) * 90}deg) translateY(${bob(frame, 2, 2)}px)` }}>
          <svg width={26} height={30} viewBox="0 0 40 44" style={{ flexShrink: 0 }}>
            {[[20, 1, 20, 6], [4, 8, 8, 11], [36, 8, 32, 11]].map(([x1, y1, x2, y2], k) => <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={T.accent} strokeWidth="3" strokeLinecap="round" opacity={rays} />)}
            <circle cx="20" cy="21" r="10" fill={T.accent} />
            <rect x="15" y="32" width="10" height="8" rx="2" fill={T.ink} />
          </svg>
          <span style={{ ...big(T, 30), fontWeight: 800 }}>LUZ</span>
        </div>
      ) : null}
      <Sfx at={cNao - 4} name="pop" volume={0.45} />
      <Sfx at={cProg} name="glitch" volume={0.35} />
      <Sfx at={cEmo - 4} name="pop" volume={0.5} />
      <Sfx at={cLuz - 4} name="ding" volume={0.45} />
    </>
  );
}

// 14. CTA: cartão do modelo, CINEMA digitado e enviado (à esquerda, longe do balão do clipe), notificação no direct
function S14({ scene, fps, T }) {
  const frame = useCurrentFrame();
  const cMod = cueOf(scene, fps, 'modelo', 0, 0.86);
  const cCom = cueOf(scene, fps, 'comenta', 0, 1.78);
  const cCin = cueOf(scene, fps, 'cinema', 0, 2.2);
  const cDir = cueOf(scene, fps, 'direct', 0, 3.24);
  const m = inAt(frame, cMod - 4, fps);
  const box = inAt(frame, cCom - 4, fps);
  const word = 'CINEMA';
  const typed = Math.floor(interpolate(frame, [cCin - 6, cCin + 12], [0, word.length], cl));
  const press = frame >= cCin + 18 && frame < cCin + 23;
  const sent = frame >= cCin + 22;
  const dm = inAt(frame, cDir - 4, fps, { damping: 12, mass: 0.7 });
  const lines = interpolate(frame, [cMod, cMod + 14], [0, 1], cl);
  return (
    <>
      <div style={{ ...at(mid(380), 200, 380), ...mini(T), padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 16, opacity: op(m),
        transform: `translateY(${(1 - m) * 60 + bob(frame, 0, 3)}px) rotate(${(1 - m) * -6}deg)` }}>
        <div style={{ width: 50, height: 62, borderRadius: 8, border: `4px solid ${T.ink}`, background: T.paper, padding: 6, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 5, flexShrink: 0 }}>
          {[1, 0.7, 0.9, 0.5].map((w, k) => <div key={k} style={{ height: 6, borderRadius: 3, width: `${w * 100 * lines}%`, background: k === 0 ? T.accent : T.ink }} />)}
        </div>
        <div>
          <div style={{ ...big(T, 34), fontWeight: 800 }}>Modelo pronto</div>
          <div style={monoS(T, T.accent)}>4 FRASES</div>
        </div>
      </div>
      {frame >= cCom - 4 ? (
        <div style={{ ...at(30, 336, 396), display: 'flex', alignItems: 'center', gap: 16, opacity: op(box), transform: `translateX(${(1 - box) * -120}px)` }}>
          <div style={{ ...mini(T, 40), width: 300, height: 80, padding: '0 22px', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            {sent
              ? <span style={{ ...big(T, 36, T.muted), fontWeight: 800 }}>Enviado</span>
              : typed === 0
                ? <span style={monoS(T)}>Comentar...</span>
                : <span style={big(T, 40)}>{word.slice(0, typed)}<span style={{ color: T.accent, opacity: Math.floor(frame / 8) % 2 ? 0 : 1 }}>|</span></span>}
          </div>
          <div style={{ width: 80, height: 80, borderRadius: 40, background: T.accent, border: T.dark ? `3px solid ${T.line}` : `4px solid ${T.ink}`, boxSizing: 'border-box', ...centered, flexShrink: 0, transform: `scale(${press ? 0.85 : 1})` }}>
            {sent ? <Check s={40} c={T.onAccent} /> : <Arrow s={40} c={T.onAccent} />}
          </div>
        </div>
      ) : null}
      {frame >= cDir - 4 ? (
        <div style={{ ...at(450, 470, 250), ...mini(T), padding: '12px 16px', opacity: op(dm), transform: `translateX(${(1 - dm) * 300}px) translateY(${bob(frame, 2, 4)}px)` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 18, background: T.accent, ...centered, transform: `scale(${1 + 0.1 * Math.sin(frame / 4)})` }}><Arrow s={22} c={T.onAccent} up /></div>
            <span style={monoS(T, T.accent)}>DIRECT</span>
          </div>
          <div style={{ ...big(T, 32), fontWeight: 800, marginTop: 6 }}>Seu modelo</div>
          <div style={{ ...big(T, 32), fontWeight: 800 }}>chegou</div>
        </div>
      ) : null}
      <Sfx at={cMod - 4} name="pop" volume={0.5} />
      {Array.from({ length: word.length }, (_, k) => <Sfx key={k} at={cCin - 6 + k * 3} name="type" volume={0.35} />)}
      <Sfx at={cCin + 18} name="tick" volume={0.5} />
      <Sfx at={cCin + 22} name="ding" volume={0.4} />
      <Sfx at={cDir - 4} name="pop" volume={0.5} />
    </>
  );
}

export const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14];
