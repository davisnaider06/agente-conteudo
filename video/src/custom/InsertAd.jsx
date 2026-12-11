// Anúncio da INSERT recriado plano a plano a partir da referência video2 (anúncio de app de motion, 15,6s, preto + vermelho).
// Mapa da referência (s): 0-1.0 celular voa girando do fundo | 1.0-1.7 câmera aproxima e o celular deita | 1.7-2.0 voo rente
// ao feed com rastro | 2.0-2.9 câmera desliza baixa sobre a bio | 2.9-3.5 chega no avatar | 3.5-4.25 avatar vira ícone 3D com anéis
// | 4.3-6.45 ícone 3D voa do fundo com letras orbitando, palavra vazada ao fundo | 6.45-8.15 luz de projetor, tipografia 3D digitada
// com tarja preta e palavra vermelha | 8.15-8.6 pílula de luz com texto em chicote | 8.6-9.3 "watch a logo" + letras vermelhas subindo
// | 9.3-9.8 palavra vermelha com brilho no preto | 9.8-11.4 linhas empilhadas amarelo/vermelho/branco | 11.4-11.9 palavra escorrendo
// | 11.9-12.4 frase vermelha | 12.4-13.0 barras cromadas passando | 13.0-15.6 logo com brilho + slogan.
// 3D de verdade (Three.js): celular com corpo metálico, vidro com reflexo de ambiente, traseira com câmeras; ícone com verniz.
import { useEffect, useMemo, useState } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing, random } from 'remotion';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import helvBold from 'three/examples/fonts/helvetiker_bold.typeface.json';
import { useFonts, Sfx } from './lib.jsx';

// Paletas: red = igual à referência; blue = marca cadastrada da Insert (brand.json); orange = site-filmmaker.
const THEMES = {
  red: { acc: '#FF2A1F', a2: '#FFD23F', a3: '#FF8A1F', hot: '#e0160b', mid: '#7a0603', deep: '#1a0101', g1: '#8a0a04', g2: '#3a0402', l1: '#ff3a20', l2: '#ff6a50', em: '#5a0500', av: ['#FFB020', '#C2185B'], bg: '#000' },
  blue: { acc: '#4FC8FF', a2: '#F2F6FB', a3: '#4FC8FF', hot: '#1f8fd6', mid: '#0F1D38', deep: '#030817', g1: '#0f3f73', g2: '#06142b', l1: '#3fb8ff', l2: '#7fd8ff', em: '#05304a', av: ['#9be6ff', '#2a6cff'], bg: '#030817' },
  orange: { acc: '#FF5B1F', a2: '#FFFFFF', a3: '#FF5B1F', hot: '#ff6a2a', mid: '#7a2a06', deep: '#1a0802', g1: '#8a3004', g2: '#3a1402', l1: '#ff6a20', l2: '#ff9a60', em: '#5a1a00', av: ['#FFB020', '#FF5B1F'], bg: '#0F0F0F' },
};
let P = THEMES.red, RED = P.acc, YEL = P.a2, ORG = P.a3;
const INK = '#2B2B2E';
const FONT = 'Archivo';
const cl = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const W = 1080, H = 1920, FPS = 30;
const S = (s) => Math.round(s * FPS);
const easeOut = Easing.bezier(0.16, 1, 0.3, 1), easeIO = Easing.bezier(0.65, 0, 0.35, 1);
const it = (f, a, b, x, y, e = easeIO) => interpolate(f, [a, b], [x, y], { ...cl, easing: e });

/** Desfoque só horizontal/vertical (rastro de movimento). */
function dirBlur(id, x, y = 0) {
  if (x < 0.6 && y < 0.6) return [null, undefined];
  return [<svg key={id} width="0" height="0" style={{ position: 'absolute' }}><filter id={id} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={`${x} ${y}`} /></filter></svg>, `url(#${id})`];
}
const bloom = (c, r = 26) => `0 0 ${r * 0.4}px ${c}, 0 0 ${r}px ${c}cc, 0 0 ${r * 2.4}px ${c}77`;

// ================= tela do celular: perfil da Insert desenhado em canvas =================
const SW = 1080, SH = 2340; // pixels da textura da tela
const SCR_W = 0.74, SCR_H = 1.6; // tamanho da tela em unidades 3D
const scr = (px, py) => [(px / SW - 0.5) * SCR_W, (0.5 - py / SH) * SCR_H];
const AV = { x: 170, y: 420, r: 118 };

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function playMark(g, cx, cy, s, color = '#fff') {
  g.fillStyle = color; g.beginPath(); g.moveTo(cx - s * 0.32, cy - s * 0.42); g.lineTo(cx + s * 0.46, cy); g.lineTo(cx - s * 0.32, cy + s * 0.42); g.closePath(); g.fill();
}
/** Pôster procedural de filme (provisório até chegarem as imagens reais da Insert). */
function posterTile(g, x, y, w, h, k) {
  const pal = [['#1b0a06', '#ff5a1f', '#ffd39a'], ['#04070f', '#2a6cff', '#bfe0ff'], ['#0d0606', '#ff2a1f', '#ffb3a8'], ['#060a06', '#27c47a', '#d6ffe6'], ['#100812', '#b04dff', '#f0d6ff'], ['#0a0806', '#ffb020', '#fff0c8'], ['#05080c', '#19d3f0', '#d8fbff'], ['#120606', '#ff6a1a', '#ffe0c8'], ['#08060f', '#ff3d7f', '#ffd0e0']][k % 9];
  const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, pal[0]); gr.addColorStop(0.62, pal[1]); gr.addColorStop(1, pal[0]);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  const sun = g.createRadialGradient(x + w * 0.5, y + h * 0.58, 4, x + w * 0.5, y + h * 0.58, w * 0.55); sun.addColorStop(0, pal[2]); sun.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sun; g.fillRect(x, y, w, h);
  g.fillStyle = pal[0]; g.beginPath(); g.moveTo(x, y + h * 0.72);
  for (let i = 0; i <= 8; i++) g.lineTo(x + (w * i) / 8, y + h * (0.62 + ((i * 37 + k * 13) % 9) / 60));
  g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
  // silhueta
  const sx = x + w * (0.3 + (k % 3) * 0.2), sy = y + h * 0.7;
  g.fillStyle = '#000'; g.beginPath(); g.arc(sx, sy - h * 0.2, w * 0.045, 0, 7); g.fill(); g.fillRect(sx - w * 0.05, sy - h * 0.16, w * 0.1, h * 0.17);
  const titles = ['O CAFÉ', 'SEU ZÉ', 'HIPER-REAL', 'ANIMAÇÃO 3D', 'A COSTUREIRA', 'BASTIDOR', 'FILME IA', 'O PITCH', 'SÉRIE 2D'];
  g.fillStyle = '#fff'; g.font = `900 ${w * 0.13}px ${FONT}`; g.textAlign = 'left'; g.fillText(titles[k % 9], x + w * 0.08, y + h * 0.2);
  g.font = `600 ${w * 0.065}px ${FONT}`; g.globalAlpha = 0.8; g.fillText('INSERT · FILME COM IA', x + w * 0.08, y + h * 0.27); g.globalAlpha = 1;
  // ícone de reels
  g.strokeStyle = '#fff'; g.lineWidth = 5; rr(g, x + w - 70, y + 24, 44, 44, 10); g.stroke(); playMark(g, x + w - 48, y + 46, 22);
}
function drawProfile(g, imgs) {
  g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH);
  g.fillStyle = '#fff'; g.font = `700 44px ${FONT}`; g.textAlign = 'left'; g.fillText('9:41', 90, 92);
  g.fillStyle = '#000'; rr(g, SW / 2 - 175, 34, 350, 92, 46); g.fillStyle = '#0b0b0b'; g.fill();
  g.fillStyle = '#fff'; rr(g, SW - 200, 62, 80, 38, 10); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillRect(SW - 194, 68, 58, 26);
  // cabeçalho
  g.font = `800 62px ${FONT}`; g.fillText('insertmedia', 130, 250);
  g.beginPath(); g.moveTo(80, 228); g.lineTo(58, 250); g.lineTo(80, 272); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke();
  g.fillStyle = RED; g.beginPath(); g.arc(640, 230, 26, 0, 7); g.fill();
  [[880, 'bell'], [980, 'menu']].forEach(([x]) => { g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 30, 212 + i * 20); g.lineTo(x + 30, 212 + i * 20); g.stroke(); } });
  // avatar: anel + ícone vermelho
  const ag = g.createLinearGradient(AV.x - AV.r, AV.y - AV.r, AV.x + AV.r, AV.y + AV.r); ag.addColorStop(0, P.av[0]); ag.addColorStop(0.5, RED); ag.addColorStop(1, P.av[1]);
  g.lineWidth = 12; g.strokeStyle = ag; g.beginPath(); g.arc(AV.x, AV.y, AV.r + 14, 0, 7); g.stroke();
  g.fillStyle = RED; g.beginPath(); g.arc(AV.x, AV.y, AV.r, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.arc(AV.x, AV.y, 62, 0, 7); g.stroke(); playMark(g, AV.x + 5, AV.y, 70, '#fff');
  // estatísticas sem números inventados: rótulos
  [['Filmes', 380], ['3D · 2D', 610], ['IA', 840]].forEach(([t, x]) => { g.fillStyle = '#fff'; g.font = `800 50px ${FONT}`; g.textAlign = 'center'; g.fillText(t, x, 410); g.font = `500 34px ${FONT}`; g.fillStyle = '#bbb'; g.fillText(t === 'IA' ? 'generativa' : t === 'Filmes' ? 'publicitários' : 'animação', x, 462); });
  g.textAlign = 'left';
  g.fillStyle = '#fff'; g.font = `800 44px ${FONT}`; g.fillText('INSERT', 60, 620);
  g.fillStyle = '#aaa'; g.font = `500 38px ${FONT}`; g.fillText('Produtora audiovisual', 60, 676);
  g.fillStyle = '#fff'; g.font = `600 40px ${FONT}`; g.fillText('Dê Play na sua imaginação.', 60, 732);
  g.font = `500 38px ${FONT}`; g.fillText('Filmes com IA generativa · Brasil e EUA', 60, 784);
  g.fillStyle = '#9ec5ff'; g.fillText('🔗 insertmedia.com.br', 60, 836);
  // painel profissional
  g.fillStyle = '#1c1c1e'; rr(g, 50, 880, SW - 100, 130, 24); g.fill();
  g.fillStyle = '#fff'; g.font = `700 40px ${FONT}`; g.fillText('Painel profissional', 90, 935); g.fillStyle = '#999'; g.font = `500 32px ${FONT}`; g.fillText('Bastidores dos filmes desta semana', 90, 980);
  [['Seguir', 50, RED], ['Mensagem', 390, '#26262a'], ['Orçamento', 730, '#26262a']].forEach(([t, x, c]) => { g.fillStyle = c; rr(g, x, 1040, 300, 90, 20); g.fill(); g.fillStyle = '#fff'; g.font = `700 38px ${FONT}`; g.textAlign = 'center'; g.fillText(t, x + 150, 1098); g.textAlign = 'left'; });
  // destaques
  ['Filmes', '3D', '2D', 'Bastidor', 'Clientes'].forEach((t, i) => {
    const x = 120 + i * 205, y = 1250;
    g.strokeStyle = '#3a3a3e'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 72, 0, 7); g.stroke();
    const hg = g.createRadialGradient(x, y, 5, x, y, 64); hg.addColorStop(0, ['#ff5a1f', '#2a6cff', '#b04dff', '#ffb020', '#ff2a1f'][i]); hg.addColorStop(1, '#111');
    g.fillStyle = hg; g.beginPath(); g.arc(x, y, 62, 0, 7); g.fill(); playMark(g, x + 3, y, 36);
    g.fillStyle = '#fff'; g.font = `500 32px ${FONT}`; g.textAlign = 'center'; g.fillText(t, x, y + 122); g.textAlign = 'left';
  });
  // abas
  g.fillStyle = '#fff'; g.fillRect(0, 1452, SW / 3, 5);
  // grade 3x3
  const gw = (SW - 8) / 3, gh = gw * 1.33, gy = 1470;
  for (let k = 0; k < 9; k++) {
    const x = (k % 3) * (gw + 4), y = gy + Math.floor(k / 3) * (gh + 4);
    if (y > SH) break;
    const im = imgs[k];
    if (im) { const s = Math.max(gw / im.width, gh / im.height); const iw = im.width * s, ih = im.height * s; g.save(); g.beginPath(); g.rect(x, y, gw, gh); g.clip(); g.drawImage(im, x + (gw - iw) / 2, y + (gh - ih) / 2, iw, ih); g.restore(); }
    else posterTile(g, x, y, gw, gh, k);
  }
  // barra inferior
  g.fillStyle = 'rgba(0,0,0,0.92)'; g.fillRect(0, SH - 170, SW, 170);
  [0, 1, 2, 3, 4].forEach((i) => { g.strokeStyle = '#fff'; g.lineWidth = 6; rr(g, 110 + i * 205 - 30, SH - 120, 60, 60, 14); g.stroke(); });
}
function useScreenTexture(feed) {
  const [tex, setTex] = useState(null);
  const [h] = useState(() => delayRender('tela'));
  useEffect(() => {
    (async () => {
      try { await document.fonts.load(`800 60px "${FONT}"`); await document.fonts.load(`500 30px "${FONT}"`); } catch (e) { /* segue */ }
      const imgs = await Promise.all((feed || []).map((f) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = staticFile(f); })));
      const c = document.createElement('canvas'); c.width = SW; c.height = SH;
      drawProfile(c.getContext('2d'), imgs);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      setTex(t); continueRender(h);
    })();
  }, []);
  return tex;
}

function roundedShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
/** ShapeGeometry com UV 0..1 (para a textura da tela cobrir certinho). */
function shapeGeoUV(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

function Env() {
  const { gl, scene } = useThree();
  useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  }, [gl, scene]);
  return null;
}

function Phone({ tex }) {
  const geo = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(roundedShape(0.8, 1.66, 0.13), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 6, curveSegments: 24 });
    body.translate(0, 0, -0.035);
    return { body, glass: shapeGeoUV(0.79, 1.65, 0.125), screen: shapeGeoUV(SCR_W, SCR_H, 0.1), back: new THREE.ShapeGeometry(roundedShape(0.79, 1.65, 0.125), 24), bump: new RoundedBoxGeometry(0.34, 0.34, 0.03, 4, 0.07) };
  }, []);
  return (
    <group>
      <mesh geometry={geo.body}><meshPhysicalMaterial color="#3a3a40" metalness={1} roughness={0.22} envMapIntensity={1.3} /></mesh>
      <mesh geometry={geo.glass} position={[0, 0, 0.05]}><meshPhysicalMaterial color="#020202" roughness={0.05} metalness={0} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={1.2} /></mesh>
      <mesh geometry={geo.screen} position={[0, 0, 0.051]}>{tex ? <meshBasicMaterial map={tex} toneMapped={false} /> : <meshBasicMaterial color="#000" />}</mesh>
      {/* vidro por cima da tela: só o reflexo */}
      <mesh geometry={geo.glass} position={[0, 0, 0.0525]}><meshPhysicalMaterial color="#ffffff" transparent opacity={0.06} roughness={0} metalness={0} clearcoat={1} envMapIntensity={2.5} /></mesh>
      {/* traseira branca com módulo de câmera */}
      <mesh geometry={geo.back} position={[0, 0, -0.05]} rotation={[0, Math.PI, 0]}><meshPhysicalMaterial color="#ececef" roughness={0.35} clearcoat={0.6} envMapIntensity={1} /></mesh>
      <mesh geometry={geo.bump} position={[0.19, 0.6, -0.066]}><meshPhysicalMaterial color="#dcdce0" roughness={0.25} clearcoat={1} /></mesh>
      {[[0.12, 0.67], [0.12, 0.53], [0.26, 0.6]].map(([x, y], i) => (
        <group key={i} position={[x, y, -0.085]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh><cylinderGeometry args={[0.055, 0.055, 0.03, 32]} /><meshPhysicalMaterial color="#9a9aa2" metalness={1} roughness={0.2} /></mesh>
          <mesh position={[0, -0.016, 0]}><cylinderGeometry args={[0.038, 0.038, 0.004, 32]} /><meshPhysicalMaterial color="#05060a" roughness={0.02} clearcoat={1} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Ícone do app (cubo arredondado vermelho com o "play" branco na frente). */
function useIconTex() {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 34; g.beginPath(); g.arc(256, 256, 150, 0, 7); g.stroke(); playMark(g, 270, 256, 170, '#fff');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
}
function Icon({ size = 1, tex }) {
  const geo = useMemo(() => new RoundedBoxGeometry(size, size, size * 0.34, 6, size * 0.2), [size]);
  return (
    <group>
      <mesh geometry={geo}><meshPhysicalMaterial color={RED} roughness={0.28} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={1.1} emissive={P.em} emissiveIntensity={0.6} /></mesh>
      <mesh position={[0, 0, size * 0.171]}><planeGeometry args={[size * 0.92, size * 0.92]} /><meshBasicMaterial map={tex} transparent toneMapped={false} /></mesh>
    </group>
  );
}

// ---------- câmera dos planos 1 a 6 ----------
const PH_END = { x: -0.06, y: -0.22, z: 0.03 }; // pose do celular depois do voo
function phonePose(t) {
  // fluidez: chega devagar até 1.3s (cubic out, não para de repente) e segue com uma deriva que nunca zera
  const k = interpolate(t, [0, 1.3], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
  const d = Math.max(0, t - 0.6);
  return {
    pos: [interpolate(k, [0, 1], [-1.2, 0]), interpolate(k, [0, 1], [0.6, 0]) + Math.sin(t * 1.7) * 0.03, interpolate(k, [0, 1], [-38, 0])],
    rot: [interpolate(k, [0, 1], [1.1, PH_END.x]) + d * 0.08, interpolate(k, [0, 1], [PH_END.y + Math.PI * 5, PH_END.y]) + Math.sin(d * 1.4) * 0.12, interpolate(k, [0, 1], [0.9, PH_END.z]) - d * 0.05],
  };
}
const KF = [ // tempo, posição e alvo da câmera no espaço do celular
  [1.0, null, null],
  [1.4, [0.1, -1.15, 2.7], [0, -0.15, 0]],
  [1.72, [0.03, -0.92, 0.72], [0, -0.38, 0.05]],
  [1.98, [0.0, -0.3, 0.26], [0.02, 0.15, 0.05]],
  [2.25, [0.08, 0.02, 0.27], [-0.04, 0.38, 0.05]],
  [2.9, [0.22, 0.12, 0.26], [-0.12, 0.4, 0.05]],
  [3.45, [0.04, 0.27, 0.36], [-0.25, 0.54, 0.05]],
  [4.25, [0.02, 0.18, 0.66], [-0.25, 0.6, 0.18]],
];
/** Tempo -> posição na curva (0..1) por Hermite monótono: velocidade contínua, a câmera nunca para entre keyframes. */
const camU = (() => {
  const T = KF.map((k) => k[0]), n = T.length, U = T.map((_, i) => i / (n - 1));
  const dl = T.slice(0, -1).map((_, i) => (U[i + 1] - U[i]) / (T[i + 1] - T[i]));
  const m = T.map((_, i) => (i === 0 ? dl[0] * 0.6 : i === n - 1 ? dl[n - 2] * 0.35 : (dl[i - 1] * dl[i] <= 0 ? 0 : (2 * dl[i - 1] * dl[i]) / (dl[i - 1] + dl[i]))));
  return (t) => {
    if (t <= T[0]) return 0; if (t >= T[n - 1]) return 1;
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], x = (t - T[i]) / h, x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * U[i] + (x3 - 2 * x2 + x) * h * m[i] + (-2 * x3 + 3 * x2) * U[i + 1] + (x3 - x2) * h * m[i + 1];
  };
})();
function CamRig({ t }) {
  const { camera } = useThree();
  const { pos, rot } = phonePose(t);
  const M = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1));
  if (t <= 1.0) { camera.position.set(0, 0, 7.2); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); return null; }
  const inv = M.clone().invert();
  const p0 = new THREE.Vector3(0, 0, 7.2).applyMatrix4(inv), l0 = new THREE.Vector3(0, 0, 0).applyMatrix4(inv);
  const pts = KF.map((k, i) => (i === 0 ? p0 : new THREE.Vector3(...k[1]))), lks = KF.map((k, i) => (i === 0 ? l0 : new THREE.Vector3(...k[2])));
  const cp = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), cl2 = new THREE.CatmullRomCurve3(lks, false, 'centripetal');
  const u = camU(t);
  camera.position.copy(cp.getPoint(u).applyMatrix4(M));
  camera.up.set(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
  camera.lookAt(cl2.getPoint(u).applyMatrix4(M));
  camera.updateProjectionMatrix();
  return null;
}

/** Posts do feed descolam da tela e sobem em 3D; a câmera atravessa eles. */
function PopTiles({ tex, t }) {
  const tiles = useMemo(() => {
    if (!tex) return [];
    const gw = (SW - 8) / 3, gh = gw * 1.33, gy = 1470;
    return [0, 1, 2, 3, 4].map((k) => {
      const x = (k % 3) * (gw + 4), y = gy + Math.floor(k / 3) * (gh + 4);
      const m = tex.clone(); m.repeat.set(gw / SW, gh / SH); m.offset.set(x / SW, 1 - (y + gh) / SH); m.needsUpdate = true;
      const [cx, cy] = scr(x + gw / 2, y + gh / 2);
      return { m, cx, cy, w: (gw / SW) * SCR_W, h: (gh / SH) * SCR_H, k };
    });
  }, [tex]);
  return tiles.map(({ m, cx, cy, w, h, k }) => {
    const a = 1.25 + [0, 0.08, 0.04, 0.12, 0.16][k];
    const p = interpolate(t, [a, a + 0.55], [0, 1], { ...cl, easing: Easing.out(Easing.cubic) });
    const drift = Math.max(0, t - a - 0.55);
    const fade = interpolate(t, [2.3, 2.6], [1, 0], cl);
    if (p <= 0 || fade <= 0) return null;
    const sx = [-1, 0, 1][k % 3];
    return (
      <mesh key={k} position={[cx + sx * p * 0.05, cy + p * 0.04, 0.056 + p * (0.16 + (k % 3) * 0.05) + drift * 0.08]} rotation={[-0.55 * p, sx * 0.35 * p, sx * 0.12 * p]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={m} toneMapped={false} transparent opacity={fade} side={THREE.DoubleSide} />
      </mesh>
    );
  });
}
function PhoneShot({ feed }) {
  const f = useCurrentFrame();
  const t = f / FPS;
  const tex = useScreenTexture(feed);
  const iconTex = useIconTex();
  const { pos, rot } = phonePose(t);
  const [ax, ay] = scr(AV.x, AV.y);
  const pop = it(f, S(3.5), S(4.05), 0, 1, easeOut);
  // velocidade da câmera -> rastro
  const blurY = interpolate(t, [1.7, 1.85, 2.0, 2.15], [0, 18, 14, 0], cl);
  const blurX = interpolate(t, [2.25, 2.5, 2.8, 2.95, 3.1, 3.3], [0, 7, 4, 0, 6, 0], cl);
  const [defs, flt] = dirBlur('phoneblur', blurX, blurY);
  return (
    <AbsoluteFill>
      {defs}
      <div style={{ position: 'absolute', left: W / 2 - 800, top: H / 2 - 900, width: 1600, height: 1600, borderRadius: '50%', background: `radial-gradient(circle, ${P.g1} 0%, ${P.g2} 32%, transparent 66%)`, opacity: it(f, 0, 12, 0.3, 1) }} />
      <AbsoluteFill style={{ filter: flt }}>
        <ThreeCanvas width={W} height={H} camera={{ fov: 34, near: 0.01, far: 100, position: [0, 0, 7.2] }} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}
          onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; gl.setClearColor(0x000000, 0); }}>
          <Env />
          <CamRig t={t} />
          <ambientLight intensity={0.25} />
          <directionalLight position={[2, 3, 4]} intensity={1.4} />
          <pointLight position={[-2.5, 1.5, -2]} intensity={40} color={RED} distance={12} />
          <pointLight position={[2.5, -1, 1.5]} intensity={18} color={P.l2} distance={10} />
          <group position={pos} rotation={rot}>
            <Phone tex={tex} />
            <PopTiles tex={tex} t={t} />
            {/* plano 6: o avatar vira ícone 3D com anéis */}
            {pop > 0 ? (
              <group position={[ax, ay, 0.055]}>
                {[0, 1, 2, 3].map((k) => (
                  <mesh key={k} position={[0, 0, 0.008 + k * 0.018 * pop]}>
                    <torusGeometry args={[0.105 + k * 0.012, 0.006, 12, 64]} />
                    <meshBasicMaterial color={RED} transparent opacity={(0.9 - k * 0.15) * pop} toneMapped={false} />
                  </mesh>
                ))}
                <mesh position={[0, 0, 0.003]}><circleGeometry args={[0.2 * pop + 0.001, 48]} /><meshBasicMaterial color={RED} transparent opacity={0.25 * pop} toneMapped={false} /></mesh>
                <group position={[0, 0, 0.02 + pop * 0.085]} rotation={[0.25 * (1 - pop), -0.6 * (1 - pop), 0]} scale={0.001 + pop}>
                  <Icon size={0.13} tex={iconTex} />
                </group>
              </group>
            ) : null}
          </group>
        </ThreeCanvas>
      </AbsoluteFill>
      {/* profundidade de campo: bordas de cima e de baixo borradas quando a câmera está rente */}
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: it(f, S(1.6), S(1.8), 0, 1), backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)',
        maskImage: 'linear-gradient(180deg, #000 0%, transparent 28%, transparent 62%, #000 100%)', WebkitMaskImage: 'linear-gradient(180deg, #000 0%, transparent 28%, transparent 62%, #000 100%)' }} />
      {pop > 0 ? <div style={{ position: 'absolute', left: W / 2 - 500, top: 480, width: 1000, height: 1000, borderRadius: '50%', background: `radial-gradient(circle, ${RED}66 0%, transparent 60%)`, opacity: pop * 0.8, mixBlendMode: 'screen' }} /> : null}
    </AbsoluteFill>
  );
}

// ---------- plano 7: ícone 3D voando com letras orbitando ----------
function OrbitLetters({ t, show }) {
  const geos = useMemo(() => {
    const font = new FontLoader().parse(helvBold);
    return 'INSERT'.split('').map((ch) => { const g = new TextGeometry(ch, { font, size: 0.2, depth: 0.04, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3 }); g.center(); return g; });
  }, []);
  return (
    <group rotation={[0.35, 0, -0.18]}>
      {geos.map((g, i) => {
        const a = t * 2.2 + (i / 6) * Math.PI * 0.9;
        return (
          <mesh key={i} geometry={g} position={[Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95]} rotation={[0, -a + Math.PI / 2, 0]} scale={show}>
            <meshPhysicalMaterial color="#fff" emissive={RED} emissiveIntensity={0.9} roughness={0.3} clearcoat={1} />
          </mesh>
        );
      })}
    </group>
  );
}
function IconShot() {
  const f = useCurrentFrame(); // relativo a 4.3s
  const t = f / FPS;
  const tex = useIconTex();
  const inK = it(f, 0, S(0.95), 0, 1, easeOut);
  const outK = it(f, S(1.75), S(2.15), 0, 1, Easing.in(Easing.cubic));
  const z = interpolate(inK, [0, 1], [-30, 0]) - outK * 30;
  const ry = interpolate(inK, [0, 1], [Math.PI * 4, -0.35]) + Math.sin(t * 2) * 0.25 + outK * 4;
  const rx = interpolate(inK, [0, 1], [1.4, 0.2]) + outK * 1.5;
  const show = it(f, S(0.35), S(0.8), 0, 1, easeOut) * (1 - outK);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${P.hot} 0%, ${P.mid} 30%, ${P.deep} 62%, ${P.bg} 85%)`, opacity: it(f, 0, 4, 0.4, 1) }} />
      {/* palavra vazada repetida em diagonal (o "MOVE" da referência) */}
      <AbsoluteFill style={{ transform: 'rotate(-58deg) scale(1.9)', opacity: 0.22 }}>
        {Array.from({ length: 9 }, (_, r) => (
          <div key={r} style={{ position: 'absolute', left: -700 + ((r * 190 + f * (r % 2 ? 4 : -4)) % 380), top: -320 + r * 250, whiteSpace: 'nowrap', fontFamily: FONT, fontWeight: 900, fontSize: 230,
            color: 'transparent', WebkitTextStroke: '3px #000', letterSpacing: 6 }}>PLAY PLAY PLAY PLAY</div>
        ))}
      </AbsoluteFill>
      <ThreeCanvas width={W} height={H} camera={{ fov: 30, near: 0.1, far: 100, position: [0, 0, 6] }} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15; gl.setClearColor(0x000000, 0); }}>
        <Env />
        <ambientLight intensity={0.3} />
        <directionalLight position={[2, 3, 5]} intensity={1.6} />
        <pointLight position={[0, 0, -2]} intensity={50} color={P.l1} distance={10} />
        <group position={[0, 0, z]} rotation={[rx, ry, 0.1]}>
          <Icon size={0.62} tex={tex} />
          <OrbitLetters t={t} show={show + 0.0001} />
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
}

// ---------- planos 8 a 10: luz de projetor, tipografia 3D digitada ----------
function Typed({ text, f, at, cps = 14, style }) {
  const n = Math.max(0, Math.min(text.length, Math.floor((f - at) * (cps / FPS)) + 1));
  if (f < at) return null;
  return (
    <span style={{ display: 'inline-block', ...style }}>
      {text.split('').map((ch, i) => {
        const a = interpolate(f - at - i * (FPS / cps), [0, 3], [0, 1], cl);
        return <span key={i} style={{ display: 'inline-block', opacity: i < n ? 1 : 0, transform: `translateY(${(1 - a) * 18}px) scale(${0.8 + a * 0.2})` }}>{ch === ' ' ? ' ' : ch}</span>;
      })}
    </span>
  );
}
function Projector({ children, shape = 1 }) {
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div style={{ position: 'absolute', left: W / 2 - 900 * shape, top: H / 2 - 1150, width: 1800 * shape, height: 2300, borderRadius: '50%',
        background: 'radial-gradient(ellipse, #FFFFFF 0%, #F1F1F1 30%, #CFCFD2 52%, #6E6E73 70%, #000 82%)' }} />
      {children}
    </AbsoluteFill>
  );
}
function TypeShot() {
  const f = useCurrentFrame(); // relativo a 6.45s
  const g = (s) => S(s - 6.45);
  // câmera: sobe e vai para a esquerda conforme as palavras entram
  const sm = { extrapolateLeft: 'extend', extrapolateRight: 'extend' };
  const camX = interpolate(f, [0, g(7.2), g(7.6), g(8.15)], [150, 60, -230, -600], sm);
  const camY = interpolate(f, [0, g(7.2), g(7.6), g(8.15)], [260, 50, -200, -440], sm);
  const rot = interpolate(f, [0, g(8.15)], [-18, -6]);
  const push = 1 + f * 0.0045;
  const box = it(f, g(7.0), g(7.15), 0, 1, easeOut);
  const red = it(f, g(7.3), g(7.42), 0, 1, easeOut);
  const big = { fontFamily: FONT, fontWeight: 800, fontSize: 230, letterSpacing: -9, color: INK, lineHeight: 0.92, whiteSpace: 'nowrap' };
  return (
    <Projector>
      <AbsoluteFill style={{ perspective: 1400 }}>
        <div style={{ position: 'absolute', left: 140, top: 640, transform: `translate(${camX}px, ${camY}px) scale(${push}) rotateX(18deg) rotateY(${14 - f * 0.08}deg) rotateZ(${rot}deg)`, transformOrigin: '20% 50%' }}>
          <div style={big}><Typed text="dê" f={f} at={g(6.5)} cps={9} /></div>
          <div style={{ ...big, marginLeft: 130, marginTop: 6 }}>
            <span style={{ position: 'relative', display: 'inline-block', padding: '0 34px 10px', fontSize: 180 }}>
              <span style={{ position: 'absolute', inset: 0, background: '#0B0B0C', transform: `scaleX(${box})`, transformOrigin: 'left', boxShadow: '0 20px 40px #0006' }} />
              <span style={{ position: 'relative', color: '#fff', opacity: box }}>play</span>
            </span>
          </div>
          <div style={{ ...big, marginTop: 10, display: 'flex', gap: 34, alignItems: 'baseline' }}>
            <span style={{ color: RED, opacity: red, transform: `translateX(${(1 - red) * 220}px)`, filter: red < 0.95 ? `blur(${(1 - red) * 12}px)` : undefined, display: 'inline-block' }}>na ideia</span>
            <Typed text="zero" f={f} at={g(7.6)} cps={16} style={{ color: '#111' }} />
          </div>
          <div style={{ ...big, marginLeft: 640, marginTop: 4 }}><Typed text="set," f={f} at={g(7.82)} cps={16} style={{ color: '#111' }} /></div>
        </div>
      </AbsoluteFill>
    </Projector>
  );
}
/** Plano 9: luz vira uma pílula e o texto passa em chicote. */
function PillShot() {
  const f = useCurrentFrame(); // relativo a 8.15
  const x = interpolate(f, [0, S(0.45)], [420, -1500], { ...cl, easing: Easing.inOut(Easing.quad) });
  const [defs, flt] = dirBlur('pill', interpolate(f, [0, 4, S(0.35), S(0.45)], [6, 22, 22, 8], cl), 0);
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      {defs}
      <div style={{ position: 'absolute', left: -260, right: -260, top: 700, height: 420, borderRadius: 210, background: 'radial-gradient(ellipse, #fff 0%, #e8e8ea 45%, #9a9aa0 80%, #3a3a3e 100%)', filter: 'blur(3px)' }} />
      <div style={{ position: 'absolute', left: x, top: 760, whiteSpace: 'nowrap', fontFamily: FONT, fontWeight: 800, fontSize: 280, letterSpacing: -6, color: INK, filter: flt }}>zero espera. zero espera.</div>
    </AbsoluteFill>
  );
}
/** Plano 10: "veja uma ideia" + letras vermelhas subindo do pé da tela. */
function WatchShot() {
  const f = useCurrentFrame(); // relativo a 8.6
  const rise = it(f, S(0.42), S(0.7), 0, 1, Easing.in(Easing.quad));
  const tilt = interpolate(f, [0, S(0.7)], [-10, -4]);
  const [defs, flt] = dirBlur('watch', 0, rise * 26);
  const big = { fontFamily: FONT, fontWeight: 800, fontSize: 215, letterSpacing: -8, color: INK, lineHeight: 0.95 };
  return (
    <Projector shape={interpolate(f, [0, 6], [0.7, 1], cl)}>
      {defs}
      <AbsoluteFill style={{ perspective: 1400 }}>
        <div style={{ position: 'absolute', left: 120, top: 660 - rise * 300, transform: `translateX(${-f * 3}px) scale(${1 + f * 0.005}) rotateY(${16 - f * 0.15}deg) rotateZ(${tilt}deg)`, filter: rise > 0.1 ? flt : undefined }}>
          <div style={big}><Typed text="veja" f={f} at={1} cps={24} /></div>
          <div style={{ ...big, marginLeft: 70 }}><Typed text="uma ideia" f={f} at={5} cps={30} /></div>
          <div style={{ ...big, color: RED, marginTop: 300, opacity: it(f, S(0.3), S(0.4), 0, 1) }}>vi</div>
        </div>
      </AbsoluteFill>
    </Projector>
  );
}

// ---------- planos 11 a 15: preto com brilho ----------
function GlowWord({ text, f, at, size = 150, color = RED, grad = false, style }) {
  const a = it(f, at, at + 5, 0, 1, easeOut);
  if (f < at) return null;
  const [defs, flt] = dirBlur(`gw${text}${at}`, (1 - a) * 30, 0);
  const g = grad ? { background: `linear-gradient(180deg, ${YEL}, ${ORG})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: `${flt || ''} drop-shadow(0 0 14px ${ORG}) drop-shadow(0 0 34px ${ORG}aa)` }
    : { color, textShadow: bloom(color, size * 0.2), filter: flt };
  return <span style={{ display: 'inline-block', fontFamily: FONT, fontWeight: 900, fontSize: size, letterSpacing: -size * 0.03, opacity: a, transform: `translateX(${(1 - a) * 80}px)`, whiteSpace: 'nowrap', ...g, ...style }}>{defs}{text}</span>;
}
function AliveShot() {
  const f = useCurrentFrame(); // relativo a 9.3
  const out = it(f, S(0.32), S(0.5), 0, 1);
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, textAlign: 'center', transform: `rotate(-4deg) scale(${1 + f * 0.004})`, opacity: 1 - out, filter: out > 0 ? `blur(${out * 12}px)` : undefined }}>
        <GlowWord text="filme" f={f} at={0} size={250} />
      </div>
    </AbsoluteFill>
  );
}
function LinesShot() {
  const f = useCurrentFrame(); // relativo a 9.8
  const g = (s) => S(s - 9.8);
  const sm = { extrapolateLeft: 'clamp', extrapolateRight: 'extend' };
  const camY = interpolate(f, [0, g(10.9), g(11.4)], [60, -60, -300], sm);
  const camX = interpolate(f, [0, g(10.9), g(11.4)], [60, -30, -140], sm);
  const push = 1 + f * 0.004;
  const out = it(f, g(11.25), g(11.4), 0, 1);
  const letters = 'CINEMA'.split('');
  return (
    <AbsoluteFill style={{ background: P.bg, perspective: 1200 }}>
      <div style={{ position: 'absolute', left: 50, top: 640, width: 1500, whiteSpace: 'nowrap', transform: `translate(${camX}px, ${camY}px) scale(${push}) rotateX(14deg) rotateY(${-12 + f * 0.12}deg) rotateZ(${-5 + f * 0.04}deg)`, transformOrigin: '30% 40%', opacity: 1 - out * 0.3 }}>
        <div><GlowWord text="Uma" f={f} at={0} size={178} grad /><span style={{ display: 'inline-block', width: 40 }} /><GlowWord text="frase" f={f} at={g(10.0)} size={178} grad /></div>
        <div style={{ marginLeft: 90, marginTop: -14 }}><GlowWord text="vira cena" f={f} at={g(10.15)} size={140} color={RED} /></div>
        <div style={{ marginLeft: 330, marginTop: -6 }}><GlowWord text="com IA" f={f} at={g(10.9)} size={120} color="#fff" style={{ textShadow: '0 0 18px #fff8, 0 0 40px #fff3' }} /></div>
      </div>
      {/* plano 13: CINEMA escorrendo, letra a letra */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1400 + camY * 0.5, display: 'flex', justifyContent: 'center', gap: 4 }}>
        {letters.map((ch, i) => {
          const at = g(11.45) + [0, 6, 3, 9, 1, 7][i];
          const a = it(f, at, at + 3, 0, 1);
          const drip = it(f, at + 2, at + 20, 0, 1, Easing.out(Easing.quad));
          return (
            <span key={i} style={{ position: 'relative', display: 'inline-block', fontFamily: FONT, fontWeight: 900, fontSize: 200, color: RED, opacity: a, textShadow: bloom(RED, 30) }}>
              {ch}
              {[18, 52, 78].map((x, k) => (
                <span key={k} style={{ position: 'absolute', left: `${x}%`, top: '80%', width: 13, height: drip * (40 + random(`d${i}${k}`) * 120), background: RED, borderRadius: '0 0 10px 10px', boxShadow: bloom(RED, 8), opacity: a }}>
                  <span style={{ position: 'absolute', left: -5, bottom: -11, width: 23, height: 23, borderRadius: '50%', background: RED }} />
                </span>
              ))}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}
function MarcaShot() {
  const f = useCurrentFrame(); // relativo a 11.9
  const g = (s) => S(s - 11.9);
  const bars = interpolate(f, [g(12.35), g(13.05)], [-300, 2200], { ...cl, easing: Easing.inOut(Easing.quad) });
  const out = it(f, g(12.95), g(13.15), 0, 1);
  const words = ['pra', 'sua', 'marca'];
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 860, textAlign: 'center', whiteSpace: 'nowrap', opacity: 1 - out, filter: out > 0 ? `blur(${out * 14}px)` : undefined, transform: `translateX(${50 - f * 1.4}px) scale(${1 + f * 0.005}) rotate(${-3 + f * 0.05}deg)` }}>
        {words.map((w, i) => <span key={i} style={{ marginRight: 22, whiteSpace: 'nowrap' }}><GlowWord text={w} f={f} at={[0, 4, 9][i]} size={146} /></span>)}
      </div>
      {/* barras cromadas curvas passando na frente */}
      {f >= g(12.35) ? Array.from({ length: 8 }, (_, k) => {
        const x = bars - k * 190;
        return (
          <div key={k} style={{ position: 'absolute', left: x, top: -80, width: 105, height: H + 160, borderRadius: 52, transform: `perspective(900px) rotateY(${(x - W / 2) / 30}deg)`,
            background: 'linear-gradient(90deg, #05070c 0%, #1e2636 22%, #6b7a96 44%, #c9d3e6 50%, #6b7a96 56%, #1e2636 78%, #05070c 100%)', boxShadow: '0 0 30px #000, inset 0 0 12px #000' }} />
        );
      }) : null}
    </AbsoluteFill>
  );
}
function LogoShot() {
  const f = useCurrentFrame(); // relativo a 13.0
  const a = it(f, 0, S(0.35), 0, 1, easeOut);
  const tag = it(f, S(0.4), S(0.75), 0, 1, easeOut);
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 830, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34, opacity: a, filter: a < 0.98 ? `blur(${(1 - a) * 26}px)` : undefined, transform: `scale(${1.08 - a * 0.08 + f * 0.0007})` }}>
        <div style={{ width: 150, height: 150, borderRadius: 40, background: RED, boxShadow: bloom(RED, 40), display: 'grid', placeItems: 'center' }}>
          <svg width="110" height="110" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="#fff" strokeWidth="2" /><path d="M9.6 7.6l6.4 4.4-6.4 4.4z" fill="#fff" /></svg>
        </div>
        <Img src={staticFile('logo.png')} style={{ width: 640, filter: 'drop-shadow(0 0 16px #ffffff66) drop-shadow(0 0 40px ${RED}55)' }} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1030, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 44, color: '#fff', opacity: tag, transform: `translateY(${(1 - tag) * 16}px)` }}>Dê Play na sua imaginação.</div>
    </AbsoluteFill>
  );
}

// ---------- montagem ----------
/** Transição em chicote: o plano sai deslizando com rastro e o próximo entra na mesma direção, sem corte seco. */
const WHIP_DIR = [[0, -1], [-1, 0], [0, -1], [-1, 0], [0, -1], [-1, 0], [0, -1], [-1, 0], [0, 0]]; // direção da saída de cada plano
function Whip({ i, dur, children }) {
  const f = useCurrentFrame();
  const N = 4;
  const [ix, iy] = i > 0 ? WHIP_DIR[i - 1] : [0, 0];
  const [ox, oy] = WHIP_DIR[i];
  const inK = i > 0 ? interpolate(f, [0, N], [1, 0], { ...cl, easing: Easing.out(Easing.cubic) }) : 0;
  const outK = i < SHOTS.length - 1 ? interpolate(f, [dur - N, dur], [0, 1], { ...cl, easing: Easing.in(Easing.cubic) }) : 0;
  const dx = (-ix * inK + ox * outK) * 260, dy = (-iy * inK + oy * outK) * 360;
  const bx = Math.abs(ix * inK + ox * outK) * 34, by = Math.abs(iy * inK + oy * outK) * 34;
  const [defs, flt] = dirBlur(`whip${i}`, bx, by);
  return (
    <AbsoluteFill style={{ transform: dx || dy ? `translate(${-dx}px, ${-dy}px) scale(${1 + (inK + outK) * 0.06})` : undefined, filter: flt }}>
      {defs}{children}
    </AbsoluteFill>
  );
}
const SHOTS = [
  [0, 4.3, PhoneShot], [4.3, 6.45, IconShot], [6.45, 8.15, TypeShot], [8.15, 8.6, PillShot], [8.6, 9.3, WatchShot],
  [9.3, 9.8, AliveShot], [9.8, 11.9, LinesShot], [11.9, 13.0, MarcaShot], [13.0, 15.6, LogoShot],
];
export const INSERT_AD_SECONDS = 15.6;

export const InsertAd = ({ feed = [], music, palette = 'red' }) => {
  P = THEMES[palette] || THEMES.red; RED = P.acc; YEL = P.a2; ORG = P.a3;
  useFonts();
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  // flash branco nos cortes para luz (como na referência)
  const flash = interpolate(frame, [S(6.45), S(6.5), S(6.62)], [0, 0.9, 0], cl) + interpolate(frame, [S(4.3), S(4.33), S(4.42)], [0, 0.22, 0], cl);
  return (
    <AbsoluteFill style={{ background: P.bg }}>
      {SHOTS.map(([a, b, C], i) => (
        <Sequence key={i} from={S(a)} durationInFrames={S(b) - S(a)}>
          <Whip i={i} dur={S(b) - S(a)}><C feed={feed} /></Whip>
        </Sequence>
      ))}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 48%, transparent 58%, #000000aa 100%)', pointerEvents: 'none' }} />
      <AbsoluteFill style={{ opacity: 0.06, backgroundImage: 'radial-gradient(#fff 0.8px, transparent 1.2px)', backgroundSize: '5px 5px', backgroundPosition: `${(frame * 7) % 5}px ${(frame * 3) % 5}px`, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: '#fff', opacity: flash, pointerEvents: 'none' }} />
      {/* desenho de som: um efeito por movimento/corte, no tempo da referência */}
      <Sfx at={S(0.05)} name="whoosh" volume={0.7} />
      <Sfx at={S(0.85)} name="impact" volume={0.5} />
      <Sfx at={S(1.6)} name="whoosh" volume={0.55} />
      <Sfx at={S(2.25)} name="swipe" volume={0.45} />
      <Sfx at={S(2.9)} name="swipe" volume={0.45} />
      <Sfx at={S(3.45)} name="riser" volume={0.45} />
      <Sfx at={S(3.95)} name="pop" volume={0.5} />
      <Sfx at={S(4.28)} name="impact" volume={0.7} />
      <Sfx at={S(4.4)} name="whoosh" volume={0.5} />
      <Sfx at={S(6.05)} name="whoosh" volume={0.5} />
      <Sfx at={S(6.43)} name="impact" volume={0.6} />
      {[6.5, 6.62, 6.74].map((s) => <Sfx key={s} at={S(s)} name="type" volume={0.5} />)}
      <Sfx at={S(7.0)} name="tick" volume={0.6} />
      <Sfx at={S(7.28)} name="swipe" volume={0.5} />
      {[7.6, 7.68, 7.76, 7.84, 7.92].map((s) => <Sfx key={s} at={S(s)} name="type" volume={0.4} />)}
      <Sfx at={S(8.12)} name="whoosh" volume={0.65} />
      {[8.66, 8.74, 8.82, 8.9].map((s) => <Sfx key={s} at={S(s)} name="type" volume={0.4} />)}
      <Sfx at={S(9.0)} name="whoosh" volume={0.5} />
      <Sfx at={S(9.28)} name="impact" volume={0.6} />
      <Sfx at={S(9.75)} name="glitch" volume={0.4} />
      <Sfx at={S(10.0)} name="pop" volume={0.45} />
      <Sfx at={S(10.15)} name="swipe" volume={0.45} />
      <Sfx at={S(10.9)} name="pop" volume={0.45} />
      <Sfx at={S(11.4)} name="glitch" volume={0.5} />
      <Sfx at={S(11.88)} name="impact" volume={0.55} />
      <Sfx at={S(12.3)} name="riser" volume={0.4} />
      <Sfx at={S(12.4)} name="whoosh" volume={0.6} />
      <Sfx at={S(12.98)} name="impact" volume={0.75} />
      <Sfx at={S(13.35)} name="ding" volume={0.45} />
      {music ? <Audio src={staticFile(music)} volume={(f) => interpolate(f, [0, 6, durationInFrames - 25, durationInFrames], [0, 0.55, 0.55, 0], cl)} /> : null}
    </AbsoluteFill>
  );
};
