// Motion 3D de verdade (molde M1 das referências): o boneco laranja de blocos (igual às fotos em
// assets/mascots/3d/default) numa oficina 3D montada em código com Three.js. Nada vem de IA de imagem/vídeo,
// então o boneco é IDÊNTICO em todos os quadros e o custo por vídeo é zero.
// Um único mundo para o vídeo inteiro: a câmera e o boneco andam de um ponto a outro entre as cenas (continuidade).
import { useMemo } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { interpolate, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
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
function Mascot({ pose, t, blink }) {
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
        <group key={s} position={[s * 0.78, 0.82, 0]} rotation={[0, 0, s * -armRot]}>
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

function Rig({ starts, moods, frame, fps }) {
  // cena atual e progresso da transição (12 quadros de câmera/caminhada)
  let i = 0; while (i < starts.length - 1 && frame >= starts[i + 1]) i++;
  const local = frame - starts[i];
  const k = i === 0 ? 1 : interpolate(local, [0, 12], [0, 1], { ...clamp, easing: ease });
  const prev = Math.max(0, i - 1);
  const A = SHOTS[prev % SHOTS.length], B = SHOTS[i % SHOTS.length];
  const drift = local / fps;
  const sp = lerp3(SPOTS[prev % SPOTS.length], SPOTS[i % SPOTS.length], k);
  // a câmera acompanha o boneco (ele nunca sai do quadro) e se aproxima devagar dentro da cena
  const cam = lerp3(A.cam, B.cam, k).map((v, d) => v + (d === 0 ? sp[0] + Math.sin(drift * 0.8) * 0.06 : d === 2 ? sp[1] - drift * 0.12 : 0));
  const look = lerp3(A.look, B.look, k).map((v, d) => v + (d === 0 ? sp[0] : d === 2 ? sp[1] : 0));
  const walking = k > 0 && k < 1;
  const t = frame / fps;
  const blink = (frame % 97) < 4;
  const pose = POSES[moods[i]] || POSES.normal;
  const waddle = walking ? Math.sin(t * 22) * 0.08 : 0;
  return (
    <>
      <CameraAt pos={cam} look={look} />
      <group position={[sp[0], 0, sp[1]]} rotation={[0, walking ? (SPOTS[i % SPOTS.length][0] - SPOTS[prev % SPOTS.length][0]) * 0.25 : Math.sin(t * 0.9) * 0.1, waddle]}>
        <Mascot pose={walking ? { ...POSES.normal, hop: 1 } : pose} t={t} blink={blink} />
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

export function World3D({ starts, moods }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  return (
    <ThreeCanvas width={width} height={height} shadows camera={{ fov: 38, near: 0.1, far: 60, position: [0, 1.4, 5.2] }} gl={{ antialias: true, preserveDrawingBuffer: true }} style={{ position: 'absolute', inset: 0 }}
      onCreated={({ gl }) => { gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.type = THREE.PCFSoftShadowMap; }}>
      <color attach="background" args={['#1a0f16']} />
      <fog attach="fog" args={['#24121b', 9, 22]} />
      <ambientLight intensity={0.9} color="#ffd9c8" />
      <hemisphereLight args={['#c9a2ff', '#5a1e1a', 0.45]} />
      {/* luz principal quente da luminária */}
      <spotLight position={[-2.4, 3.2, -1.6]} angle={0.75} penumbra={0.7} intensity={40} color="#ffcf8f" castShadow shadow-mapSize={[1024, 1024]} />
      {/* luz de frente suave e contraluz roxa (separa o boneco do fundo) */}
      <directionalLight position={[2, 4, 5]} intensity={2.2} color="#fff1e6" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      <directionalLight position={[-3, 3, -4]} intensity={2.2} color="#a678ff" />
      <Workshop />
      <Rig starts={starts} moods={moods} frame={frame} fps={fps} />
    </ThreeCanvas>
  );
}
