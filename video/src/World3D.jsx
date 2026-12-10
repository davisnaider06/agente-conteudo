// Motion 3D de verdade (molde M1 das referências): o boneco laranja de blocos (igual às fotos em
// assets/mascots/3d/default) numa oficina 3D montada em código com Three.js. Nada vem de IA de imagem/vídeo,
// então o boneco é IDÊNTICO em todos os quadros e o custo por vídeo é zero.
// Um único mundo para o vídeo inteiro: a câmera e o boneco andam de um ponto a outro entre as cenas (continuidade).
import { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { interpolate, spring, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const ORANGE = '#FF6A1A';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.inOut(Easing.cubic);

// ---------- texturas desenhadas em canvas (sem arquivos) ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 4;
  return t;
}
const pegboard = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3b2531'; g.fillRect(0, 0, w, h);
  for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) {
    g.fillStyle = '#1c1118'; g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,190,160,0.07)'; g.beginPath(); g.arc(x + 1, y + 1.5, 4.2, 0, Math.PI); g.fill();
  }
}, [3, 2]);
const planks = () => canvasTex(512, 512, (g, w, h) => {
  const cols = ['#7b2d2b', '#83322f', '#742a29', '#8a3733'];
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, i * 64, w, 2); }
  for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(255,200,170,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 120, 1); }
}, [2, 3]);

// ---------- o boneco ----------
function Mascot({ pose, t, blink, point }) {
  const geo = useMemo(() => ({
    body: new RoundedBoxGeometry(1.4, 1.0, 0.95, 3, 0.05),
    arm: new RoundedBoxGeometry(0.26, 0.34, 0.42, 2, 0.03),
    armTip: new RoundedBoxGeometry(0.14, 0.16, 0.3, 2, 0.025),
    leg: new RoundedBoxGeometry(0.17, 0.4, 0.42, 2, 0.025),
  }), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.48, metalness: 0 }), []);
  const eyeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3 }), []);
  // pose: hop (salto), armsUp, tilt (inclinação), lean (para frente), back (recua)
  const hop = pose.hop * Math.max(0, Math.sin(t * 9)) * 0.28 + Math.sin(t * 2.2) * 0.015;
  const armRot = pose.armsUp ? -1.1 - Math.sin(t * 10) * 0.25 : Math.sin(t * 3) * 0.08;
  return (
    <group position={[0, hop, 0]} rotation={[pose.lean, 0, pose.tilt]}>
      <mesh geometry={geo.body} material={mat} position={[0, 0.9, 0]} castShadow receiveShadow />
      {/* olhos: retângulos pretos verticais (piscam) */}
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 1.0, 0.478]} scale={[1, blink ? 0.12 : 1, 1]} material={eyeMat}>
          <boxGeometry args={[0.1, 0.26, 0.02]} />
        </mesh>
      ))}
      {/* braços em degrau dos dois lados */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.78, 0.82, 0]} rotation={[0, 0, point && s === 1 ? 1.25 + Math.sin(t * 8) * 0.08 : s * -armRot]}>
          <mesh geometry={geo.arm} material={mat} castShadow />
          <mesh geometry={geo.armTip} material={mat} position={[s * 0.17, 0.12, 0]} castShadow />
        </group>
      ))}
      {/* 4 pernas quadradas */}
      {[-0.52, -0.3, 0.3, 0.52].map((x) => (
        <mesh key={x} geometry={geo.leg} material={mat} position={[x, 0.2, 0.1]} castShadow />
      ))}
    </group>
  );
}

// ---------- a oficina ----------
function Workshop() {
  const tex = useMemo(() => ({ peg: pegboard(), floor: planks() }), []);
  const cyl = ['#7b4bd6', '#efe7d6', '#2fbf5b', '#d8333a', '#1fb5a5', '#7b4bd6'];
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial map={tex.floor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 4, -3]} receiveShadow>
        <planeGeometry args={[30, 10]} />
        <meshStandardMaterial map={tex.peg} roughness={0.9} />
      </mesh>
      {/* prateleira com potes coloridos */}
      <mesh position={[1.2, 2.25, -2.75]} castShadow receiveShadow><boxGeometry args={[5, 0.08, 0.5]} /><meshStandardMaterial color="#2a1a22" /></mesh>
      {cyl.map((c, k) => (
        <mesh key={k} position={[-0.6 + k * 0.62, 2.55, -2.72]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.52, 24]} /><meshStandardMaterial color={c} roughness={0.5} /></mesh>
      ))}
      {/* chaves de fenda penduradas */}
      {['#d8333a', '#2fbf5b', '#f2c230', '#d8333a', '#efe7d6'].map((c, k) => (
        <group key={k} position={[-2.8 + k * 0.32, 1.9, -2.9]}>
          <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.06, 0.06, 0.32, 12]} /><meshStandardMaterial color={c} /></mesh>
          <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.015, 0.015, 0.4, 8]} /><meshStandardMaterial color="#bbb" metalness={0.8} roughness={0.3} /></mesh>
        </group>
      ))}
      {/* luminária vermelha (fonte de luz quente) */}
      <group position={[-2.6, 3.4, -2.2]} rotation={[0, 0, -0.6]}>
        <mesh><coneGeometry args={[0.42, 0.5, 32, 1, true]} /><meshStandardMaterial color="#d8333a" side={THREE.DoubleSide} roughness={0.4} /></mesh>
        <mesh position={[0, -0.2, 0]}><sphereGeometry args={[0.14, 16, 16]} /><meshStandardMaterial color="#fff3c4" emissive="#ffd38a" emissiveIntensity={3} /></mesh>
      </group>
      {/* argola amarela na parede */}
      <mesh position={[2.9, 3.5, -2.85]}><torusGeometry args={[0.32, 0.12, 16, 32]} /><meshStandardMaterial color="#f2b51c" roughness={0.35} /></mesh>
      {/* coisas espalhadas no chão */}
      {[[-1.8, 0.9, 0.3], [1.6, 1.4, -0.4], [-0.9, 2.2, 1.1], [2.3, 0.4, 0.9], [0.6, 2.6, -1.2]].map(([x, z, r], k) => (
        <mesh key={k} position={[x, 0.03, z]} rotation={[0, r, 0]} castShadow><cylinderGeometry args={[0.09, 0.09, 0.06, 6]} /><meshStandardMaterial color="#9aa0aa" metalness={0.7} roughness={0.35} /></mesh>
      ))}
      <mesh position={[2.1, 0.03, 1.8]} rotation={[0, 0.5, 0]} castShadow><boxGeometry args={[1.1, 0.05, 0.12]} /><meshStandardMaterial color="#f2c230" /></mesh>
      <mesh position={[-2.2, 0.03, 2.0]} rotation={[0, -0.3, 0]} castShadow><boxGeometry args={[1.3, 0.05, 0.14]} /><meshStandardMaterial color="#efe7d6" /></mesh>
    </group>
  );
}


// ---------- objetos 3D que entram na palavra (como na referência: contador, celular, pilha de camadas) ----------
const FONT = '"Archivo Black", "Arial Black", sans-serif';
function useTex(w, h, key, draw) {
  // textura redesenhada só quando "key" muda (ex.: o número do contador)
  const t = useMemo(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; return x; }, [w, h]);
  const g = t.image.getContext('2d'); draw(g, w, h); t.needsUpdate = true; void key;
  return t;
}
function Counter3D({ value, label, local, fps }) {
  const digits = (String(value).replace(/\D/g, '').slice(0, 8) || '0');
  const target = Number(digits);
  const p = interpolate(local, [3, 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const shown = String(Math.round(target * p)).padStart(Math.max(6, digits.length), '0');
  const face = useTex(512, 256, shown, (g, w, h) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
    const n = shown.length, cw = (w - 40) / n;
    for (let k = 0; k < n; k++) {
      g.fillStyle = '#f4f1ea'; g.fillRect(20 + k * cw + 4, 22, cw - 8, 150);
      g.fillStyle = '#111'; g.font = `bold 118px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shown[k], 20 + k * cw + cw / 2, 100);
    }
    g.fillStyle = '#fff'; g.font = `bold 40px ${FONT}`; g.fillText(`▶ ${(label || 'VIEWS').toUpperCase()}`, w / 2, 215);
  });
  return (
    <group>
      <mesh castShadow><boxGeometry args={[2.0, 1.15, 0.6]} /><meshStandardMaterial color="#6d3fd0" roughness={0.5} /></mesh>
      <mesh position={[0, 0.02, 0.305]}><planeGeometry args={[1.8, 0.9]} /><meshStandardMaterial map={face} roughness={0.6} /></mesh>
    </group>
  );
}
function Phone3D({ value }) {
  const screen = useTex(360, 640, value, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff3d7f'); gr.addColorStop(0.55, '#ff7a3d'); gr.addColorStop(1, '#ffd23f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let k = 0; k < 5; k++) { g.save(); g.translate(0, 120 + k * 110); g.rotate(-0.35); g.fillRect(-100, 0, 700, 28); g.restore(); }
    g.fillStyle = '#111'; g.beginPath(); g.arc(w / 2, h / 2, 70, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 22, h / 2 - 36); g.lineTo(w / 2 + 38, h / 2); g.lineTo(w / 2 - 22, h / 2 + 36); g.fill();
    if (value) { g.fillStyle = '#111'; g.beginPath(); g.roundRect(30, 40, 230, 80, 40); g.fill(); g.fillStyle = '#fff'; g.font = `bold 52px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`🔥 ${value}`, 50, 82); }
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(40, h - 110, 200, 18); g.fillRect(40, h - 80, 140, 14);
  });
  const geo = useMemo(() => new RoundedBoxGeometry(1.5, 2.7, 0.14, 3, 0.12), []);
  return (
    <group>
      <mesh geometry={geo} castShadow><meshStandardMaterial color="#121212" roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.075]}><planeGeometry args={[1.34, 2.5]} /><meshStandardMaterial map={screen} emissive="#ffffff" emissiveMap={screen} emissiveIntensity={0.35} roughness={0.4} /></mesh>
    </group>
  );
}
const SLAB = ['#5b3fd6', '#2d55d8', '#e0b52a', '#1d1d24'];
function Slab({ label, color, k }) {
  const tex = useTex(512, 128, label, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.fillRect(24, 22, Math.min(w - 48, 60 + label.length * 34), 84);
    g.fillStyle = '#111'; g.font = `bold 58px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label.toUpperCase(), 44, 66);
  });
  return (
    <group rotation={[0.08, k % 2 ? 0.05 : -0.05, 0]}>
      <mesh castShadow><boxGeometry args={[2.2, 0.16, 1.0]} /><meshStandardMaterial color={color} roughness={0.5} /></mesh>
      <mesh position={[0, 0, 0.505]}><planeGeometry args={[2.2, 0.55]} /><meshStandardMaterial map={tex} /></mesh>
    </group>
  );
}
function Layers3D({ items, local, len, fps }) {
  const list = items.slice(0, 4);
  return (
    <group>
      {list.map((l, k) => {
        const at = Math.round((k / Math.max(list.length, 1)) * len * 0.7);
        const s = spring({ frame: local - at, fps, config: { damping: 11, mass: 0.6 } });
        if (local < at) return null;
        return <group key={k} position={[0, -k * 0.62 + (1 - s) * 2.5, 0]}><Slab label={l} color={SLAB[k % SLAB.length]} k={k} /></group>;
      })}
    </group>
  );
}

// placa grande com a palavra (coringa: toda frase ganha um objeto)
function fitText(g, txt, maxW, start, min = 28) { let fs = start; g.font = `bold ${fs}px ${FONT}`; while (fs > min && g.measureText(txt).width > maxW) { fs -= 4; g.font = `bold ${fs}px ${FONT}`; } return fs; }
function Placa3D({ value }) {
  const txt = String(value || '').toUpperCase().slice(0, 22);
  const tex = useTex(768, 256, txt, (g, w, h) => {
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#111'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, txt, w - 80, 120); g.fillText(txt, w / 2, h / 2 + 4);
  });
  return (
    <group>
      <mesh castShadow><boxGeometry args={[2.4, 0.8, 0.12]} /><meshStandardMaterial color="#e3b812" /></mesh>
      <mesh position={[0, 0, 0.065]}><planeGeometry args={[2.4, 0.8]} /><meshStandardMaterial map={tex} roughness={0.55} /></mesh>
      {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.75, 0]}><cylinderGeometry args={[0.012, 0.012, 0.7, 6]} /><meshStandardMaterial color="#222" /></mesh>)}
    </group>
  );
}
function Selo3D({ value, local }) {
  const txt = String(value || 'OK').toUpperCase().slice(0, 12);
  const tex = useTex(512, 512, txt, (g, w, h) => {
    g.fillStyle = '#21b65a'; g.beginPath(); g.arc(w / 2, h / 2, 250, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, h / 2, 215, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 38; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 200); g.lineTo(235, 260); g.lineTo(345, 150); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, txt, 340, 84); g.fillText(txt, w / 2, 350);
  });
  const stamp = interpolate(local, [0, 6, 10], [1.6, 0.92, 1], clamp);
  return (
    <group scale={stamp} rotation={[0, 0, -0.18]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.0, 1.0, 0.12, 48]} /><meshStandardMaterial color="#1a9a4b" /></mesh>
      <mesh position={[0, 0, 0.065]}><circleGeometry args={[1.0, 48]} /><meshStandardMaterial map={tex} roughness={0.5} /></mesh>
    </group>
  );
}
function Checklist3D({ items, local, len }) {
  const list = items.slice(0, 4);
  const tex = useTex(512, 640, `${list.join('|')}#${Math.floor(local / 3)}`, (g, w, h) => {
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8333a'; g.fillRect(0, 0, w, 26);
    list.forEach((it, k) => {
      const y = 90 + k * 140, on = local >= Math.round(((k + 0.5) / list.length) * len * 0.75);
      g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(36, y, 80, 80);
      if (on) { g.strokeStyle = '#21b65a'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, y + 40); g.lineTo(72, y + 64); g.lineTo(112, y + 12); g.stroke(); }
      g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'middle'; fitText(g, it.toUpperCase(), 340, 58); g.fillText(it.toUpperCase(), 140, y + 42);
    });
  });
  return (
    <group>
      <mesh castShadow><boxGeometry args={[1.9, 2.4, 0.1]} /><meshStandardMaterial color="#5a3b24" /></mesh>
      <mesh position={[0, 0, 0.055]}><planeGeometry args={[1.75, 2.2]} /><meshStandardMaterial map={tex} roughness={0.7} /></mesh>
    </group>
  );
}
function Medidor3D({ value, label, local }) {
  const v = Math.max(0, Math.min(100, Number(String(value).replace(/[^\d.]/g, '')) || 50)) / 100;
  const f = interpolate(local, [4, 34], [0.02, v], { ...clamp, easing: Easing.out(Easing.cubic) });
  const tex = useTex(512, 128, label || '', (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = String(label || 'NÍVEL').toUpperCase(); fitText(g, t, w - 40, 70); g.fillText(t, w / 2, h / 2 + 2); });
  const col = v < 0.35 ? '#2cff8f' : v > 0.7 ? '#ff4b3e' : '#ffd21f';
  return (
    <group>
      <mesh><cylinderGeometry args={[0.42, 0.42, 2.2, 32, 1, true]} /><meshStandardMaterial color="#9fe9ff" transparent opacity={0.25} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -1.1 + f * 1.1, 0]}><cylinderGeometry args={[0.36, 0.36, Math.max(0.02, f * 2.2), 32]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.6} /></mesh>
      <mesh position={[0, -1.18, 0]}><cylinderGeometry args={[0.5, 0.5, 0.14, 32]} /><meshStandardMaterial color="#222" /></mesh>
      <mesh position={[0, 1.18, 0]}><cylinderGeometry args={[0.5, 0.5, 0.14, 32]} /><meshStandardMaterial color="#222" /></mesh>
      <mesh position={[0, 1.45, 0]}><planeGeometry args={[1.4, 0.36]} /><meshStandardMaterial map={tex} /></mesh>
    </group>
  );
}

export const PROPS_3D = ['contador', 'celular', 'camadas', 'ranking', 'placa', 'selo', 'checklist', 'medidor'];
function Prop({ p, frame, fps, sp }) {
  if (!p || !PROPS_3D.includes(p.type) || frame < p.at || frame >= p.end) return null;
  const local = frame - p.at;
  const s = spring({ frame: local, fps, config: { damping: 12, mass: 0.7 } });
  const bob = Math.sin(local / 14) * 0.04;
  // fica ATRÁS e acima do boneco (como na referência), um pouco para o lado
  if (p.type === 'ranking') return <group position={[sp[0] + 0.2, 2.55 + bob, sp[1] - 1.6]} scale={0.72}><Rank3D value={p.value} name={p.items?.[0]} local={local} fps={fps} /></group>;
  if (['placa', 'selo', 'checklist', 'medidor'].includes(p.type)) {
    const at = p.type === 'placa' ? [sp[0] + 0.1, 2.75 + bob, sp[1] - 1.1] : [sp[0] + 0.85, (p.type === 'selo' ? 2.15 : 1.35) + bob, sp[1] - 0.8];
    return (
      <group position={at} scale={0.2 + s * 0.8} rotation={[0, -0.18 + (1 - s) * -0.5, 0]}>
        {p.type === 'placa' ? <Placa3D value={p.value} /> : null}
        {p.type === 'selo' ? <Selo3D value={p.value} local={local} /> : null}
        {p.type === 'checklist' ? <Checklist3D items={p.items || []} local={local} len={p.end - p.at} /> : null}
        {p.type === 'medidor' ? <Medidor3D value={p.value} label={p.items?.[0]} local={local} /> : null}
      </group>
    );
  }
  const pos = p.type === 'celular' ? [sp[0] + 0.95, 1.5 + bob, sp[1] - 0.9] : p.type === 'contador' ? [sp[0] + 0.2, 2.45 + bob, sp[1] - 1.2] : [sp[0] + 0.3, 2.55 + bob, sp[1] - 1.6];
  return (
    <group position={pos} scale={0.2 + s * 0.8} rotation={[0, (1 - s) * -0.6 - 0.12, (1 - s) * 0.2]}>
      {p.type === 'contador' ? <Counter3D value={p.value} label={p.items?.[0]} local={local} fps={fps} /> : null}
      {p.type === 'celular' ? <Phone3D value={p.value} /> : null}
      {p.type === 'camadas' ? <Layers3D items={p.items || []} local={local} len={p.end - p.at} fps={fps} /> : null}
    </group>
  );
}


// ---------- fliperama neon (molde ranking, ref. DfxCR6wBHIP) ----------
const NEON = ['#19e6ff', '#ff2fa8', '#ffd21f', '#7b4bff', '#2cff8f'];
const hazard = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#1b1d22'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a2d33'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 2);
}, [8, 8]);
const tiles = (seed) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#0c0f16'; g.fillRect(0, 0, w, h);
  const c = NEON[seed % NEON.length];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.fillStyle = (x * 7 + y * 3 + seed) % 5 ? c : '#ffffff'; g.globalAlpha = 0.5 + ((x + y + seed) % 3) * 0.2; g.fillRect(18 + x * 38, 18 + y * 38, 30, 30); }
  g.globalAlpha = 1;
});
function Arcade() {
  const tex = useMemo(() => ({ floor: hazard(), t: [0, 1, 2, 3, 4, 5].map(tiles) }), []);
  const cells = [];
  for (let r = 0; r < 3; r++) for (let c = -2; c <= 2; c++) cells.push([c, r]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial map={tex.floor} roughness={0.6} metalness={0.2} /></mesh>
      {/* faixa amarela e preta na frente da parede */}
      {Array.from({ length: 16 }, (_, k) => (
        <mesh key={k} position={[-6 + k * 0.8, 0.02, -1.9]} rotation={[-Math.PI / 2, 0, 0.6]}><planeGeometry args={[0.35, 0.9]} /><meshStandardMaterial color={k % 2 ? '#111' : '#ffd21f'} /></mesh>
      ))}
      {/* parede de caixas com moldura neon */}
      {cells.map(([c, r], k) => (
        <group key={k} position={[c * 1.9, 0.95 + r * 1.9, -3]}>
          <mesh receiveShadow><boxGeometry args={[1.8, 1.8, 0.6]} /><meshStandardMaterial color="#141823" roughness={0.7} /></mesh>
          <mesh position={[0, 0, 0.31]}><planeGeometry args={[1.45, 1.45]} /><meshStandardMaterial map={tex.t[k % 6]} emissive="#ffffff" emissiveMap={tex.t[k % 6]} emissiveIntensity={0.6} /></mesh>
          {[[0, 0.86, 1.8, 0.07], [0, -0.86, 1.8, 0.07], [0.86, 0, 0.07, 1.8], [-0.86, 0, 0.07, 1.8]].map(([x, y, w, h], j) => (
            <mesh key={j} position={[x, y, 0.32]}><planeGeometry args={[w, h]} /><meshStandardMaterial color={NEON[(k + 1) % NEON.length]} emissive={NEON[(k + 1) % NEON.length]} emissiveIntensity={2.2} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
function Rank3D({ value, name, local, fps }) {
  const s = spring({ frame: local, fps, config: { damping: 10, mass: 0.6 } });
  const disc = useTex(512, 512, value, (g, w, h) => {
    g.fillStyle = '#0d0f14'; g.beginPath(); g.arc(w / 2, h / 2, 250, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#19e6ff'; g.lineWidth = 26; g.beginPath(); g.arc(w / 2, h / 2, 215, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff'; g.font = `bold 300px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(value || '1').slice(0, 2), w / 2, h / 2 + 14);
  });
  const plate = useTex(512, 128, name || '', (g, w, h) => {
    g.fillStyle = '#ffd21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = String(name || '').toUpperCase().slice(0, 18); let fs = 64; g.font = `bold ${fs}px ${FONT}`;
    while (fs > 24 && g.measureText(txt).width > w - 40) { fs -= 4; g.font = `bold ${fs}px ${FONT}`; } // cabe na plaquinha
    g.fillText(txt, w / 2, h / 2 + 2);
  });
  return (
    <group rotation={[0, (1 - s) * Math.PI * 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.0, 1.0, 0.18, 48]} /><meshStandardMaterial color="#0d0f14" /></mesh>
      <mesh position={[0, 0, 0.095]} ><circleGeometry args={[0.98, 48]} /><meshStandardMaterial map={disc} emissive="#ffffff" emissiveMap={disc} emissiveIntensity={0.5} /></mesh>
      {name ? <mesh position={[0, -1.3, 0.1]}><planeGeometry args={[2.6, 0.65]} /><meshStandardMaterial map={plate} /></mesh> : null}
    </group>
  );
}

// ---------- enquadramentos (variam por cena, como na referência) ----------
const SHOTS = [ // enquadramento vertical: o boneco ocupa ~40-55% da largura, como na referência
  { cam: [0, 2.0, 8.6], look: [0, 0.8, 0] },     // médio de frente
  { cam: [-2.6, 1.0, 6.4], look: [0.1, 0.85, 0] },  // baixo, de lado
  { cam: [0, 1.6, 5.4], look: [0, 0.75, 0] },     // mais perto
  { cam: [2.8, 3.6, 9.4], look: [0, 0.6, 0] },    // aberto de cima
  { cam: [2.2, 1.3, 6.2], look: [-0.2, 0.8, 0] }, // 3/4 do outro lado
]
// onde o boneco fica em cada cena (ele anda até lá no começo da cena)
const SPOTS = [[0, 0], [-0.9, 0.2], [0.8, -0.1], [0, 0.4], [-0.4, -0.2]];
const POSES = {
  normal: { hop: 0.2, armsUp: false, tilt: 0, lean: 0 },
  feliz: { hop: 1, armsUp: true, tilt: 0, lean: 0 },
  triste: { hop: 0, armsUp: false, tilt: 0.12, lean: 0.18 },
  focado: { hop: 0.1, armsUp: false, tilt: 0, lean: 0.22 },
  surpreso: { hop: 0.6, armsUp: true, tilt: -0.06, lean: -0.15 },
};

const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function Rig({ starts, moods, props, frame, fps }) {
  // cena atual e progresso da transição (12 quadros de câmera/caminhada)
  let i = 0; while (i < starts.length - 1 && frame >= starts[i + 1]) i++;
  const local = frame - starts[i];
  const k = i === 0 ? 1 : interpolate(local, [0, 12], [0, 1], { ...clamp, easing: ease });
  const prev = Math.max(0, i - 1);
  // cena com objeto 3D usa um enquadramento aberto (o objeto e o boneco cabem juntos)
  const shotOf = (j) => (PROPS_3D.includes(props?.[j]?.type) ? SHOTS[j % 2 ? 3 : 0] : SHOTS[j % SHOTS.length]);
  const A = shotOf(prev), B = shotOf(i);
  const drift = local / fps;
  const sp = lerp3(SPOTS[prev % SPOTS.length], SPOTS[i % SPOTS.length], k);
  // a câmera acompanha o boneco (ele nunca sai do quadro) e se aproxima devagar dentro da cena
  // objeto ao lado do boneco: a câmera desliza para enquadrar os dois
  const side = (j) => (['selo', 'checklist', 'medidor', 'celular'].includes(props?.[j]?.type) ? 0.45 : 0);
  const sx = side(prev) + (side(i) - side(prev)) * k;
  const cam = lerp3(A.cam, B.cam, k).map((v, d) => v + (d === 0 ? sp[0] + sx + Math.sin(drift * 0.8) * 0.06 : d === 2 ? sp[1] - drift * 0.12 : 0));
  const look = lerp3(A.look, B.look, k).map((v, d) => v + (d === 0 ? sp[0] + sx : d === 2 ? sp[1] : 0));
  const walking = k > 0 && k < 1;
  const t = frame / fps;
  const blink = (frame % 97) < 4;
  const pose = POSES[moods[i]] || POSES.normal;
  const pr = props?.[i];
  const hasProp = pr && PROPS_3D.includes(pr.type) && frame >= pr.at;
  const turn = hasProp ? interpolate(frame - pr.at, [0, 8, 34, 46], [0, 0.55, 0.55, 0.15], { ...clamp, easing: ease }) : 0; // olha para o objeto e volta para a câmera
  const point = hasProp && frame - pr.at < 40;
  const waddle = walking ? Math.sin(t * 22) * 0.08 : 0;
  return (
    <>
      <CameraAt pos={cam} look={look} />
      <Prop p={props?.[i]} frame={frame} fps={fps} sp={SPOTS[i % SPOTS.length]} />
      <group position={[sp[0], 0, sp[1]]} rotation={[0, walking ? (SPOTS[i % SPOTS.length][0] - SPOTS[prev % SPOTS.length][0]) * 0.25 : Math.sin(t * 0.9) * 0.1 + turn, waddle]}>
        <Mascot pose={walking ? { ...POSES.normal, hop: 1 } : pose} t={t} blink={blink} point={point} />
      </group>
    </>
  );
}

// câmera posicionada a cada quadro (o Remotion renderiza quadro a quadro, então isso é determinístico)
function CameraAt({ pos, look }) {
  const { camera } = useThree();
  camera.position.set(...pos);
  camera.lookAt(...look);
  camera.updateProjectionMatrix();
  return null;
}

export function World3D({ starts, moods, props, look }) {
  const arcade = look === 'arcade';
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows camera={{ fov: 38, near: 0.1, far: 60, position: [0, 1.4, 5.2] }} gl={{ antialias: true, preserveDrawingBuffer: true }} style={{ position: 'absolute', inset: 0 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.type = THREE.PCFSoftShadowMap; }}>
      <color attach="background" args={[arcade ? '#06080d' : '#1a0f16']} />
      <fog attach="fog" args={[arcade ? '#0a0d16' : '#24121b', 9, 22]} />
      <ambientLight intensity={0.9} color="#ffd9c8" />
      <hemisphereLight args={['#c9a2ff', '#5a1e1a', 0.45]} />
      {/* luz principal quente da luminária */}
      <spotLight position={[-2.4, 3.2, -1.6]} angle={0.75} penumbra={0.7} intensity={40} color="#ffcf8f" castShadow shadow-mapSize={[1024, 1024]} />
      {/* luz de frente suave e contraluz roxa (separa o boneco do fundo) */}
      <directionalLight position={[2, 4, 5]} intensity={2.2} color="#fff1e6" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <directionalLight position={[-3, 3, -4]} intensity={2.2} color="#a678ff" />
      {arcade ? <Arcade /> : <Workshop />}
      {arcade ? <><pointLight position={[-2, 3, 1]} intensity={18} color="#ff2fa8" /><pointLight position={[2.5, 2.5, 1]} intensity={18} color="#19e6ff" /></> : null}
      <Rig starts={starts} moods={moods} props={props} frame={frame} fps={fps} />
    </ThreeCanvas>
  );
}
