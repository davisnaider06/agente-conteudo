// Mascote original (robozinho) desenhado em SVG, nas cores da marca. Anda, pisca, fala (boca segue a narração),
// acena, aponta e pula. Tudo procedural: sem arquivo externo, sem custo, sem direito de imagem de terceiros.

/**
 * @param {object} p
 * @param {number} p.frame      frame global
 * @param {number} p.walk       0..1 intensidade da caminhada (0 parado)
 * @param {number} p.dir        1 olhando p/ direita, -1 p/ esquerda
 * @param {'idle'|'wave'|'point'|'jump'|'cheer'} p.pose
 * @param {number} p.poseT      frames desde o início da pose
 * @param {boolean} p.talking
 * @param {object} p.c          cores da marca
 */
export function Mascot({ frame, walk = 0, dir = 1, pose = 'idle', poseT = 0, talking = false, c, size = 200 }) {
  const ph = frame / 4.2;
  const swing = Math.sin(ph) * 28 * walk;
  const bob = Math.abs(Math.sin(ph)) * 7 * walk + Math.sin(frame / 18) * 2 * (1 - walk);
  const jump = pose === 'jump' || pose === 'cheer' ? Math.max(0, Math.sin(Math.min(poseT, 40) / 40 * Math.PI)) * 46 : 0;
  const blink = frame % 96 < 4 ? 0.15 : 1;
  const mouth = talking ? 3 + Math.abs(Math.sin(frame / 2.3)) * 9 : 3;

  // braços: ângulo em graus (0 = para baixo)
  let armL = -swing * 0.9, armR = swing * 0.9;
  if (pose === 'wave') armR = -150 - Math.sin(poseT / 3) * 22;
  if (pose === 'point') armR = -125 - Math.sin(poseT / 6) * 4;
  if (pose === 'cheer') { armL = 155 - Math.sin(poseT / 3) * 12; armR = -155 + Math.sin(poseT / 3) * 12; }
  if (pose === 'jump') { armL = 70; armR = -70; }

  const leg = (x, a) => (
    <g transform={`rotate(${a} ${x} 196)`}>
      <rect x={x - 9} y={196} width={18} height={44} rx={9} fill={c.light} />
      <rect x={x - 14} y={232} width={28} height={14} rx={7} fill={c.light} />
    </g>
  );
  const arm = (x, a) => (
    <g transform={`rotate(${a} ${x} 132)`}>
      <rect x={x - 8} y={128} width={16} height={56} rx={8} fill={c.light} />
      <circle cx={x} cy={186} r={12} fill={c.accent} />
    </g>
  );

  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 200 260" style={{ overflow: 'visible', transform: `translateY(${-bob - jump}px) scaleX(${dir})` }}>
      <ellipse cx={100} cy={252} rx={52 - jump * 0.4} ry={7} fill="rgba(0,0,0,.35)" transform={`translate(0 ${bob + jump})`} />
      {leg(80, swing)}
      {leg(120, -swing)}
      {arm(46, armL)}
      {/* corpo */}
      <rect x={50} y={110} width={100} height={96} rx={30} fill={c.accent} />
      <rect x={70} y={150} width={60} height={8} rx={4} fill={c.bg} opacity={0.35} />
      {/* cabeça */}
      <line x1={100} y1={22} x2={100} y2={44} stroke={c.light} strokeWidth={6} strokeLinecap="round" />
      <circle cx={100} cy={18} r={9} fill={c.accent} style={{ filter: `drop-shadow(0 0 ${6 + Math.sin(frame / 5) * 4}px ${c.accent})` }} />
      <rect x={34} y={40} width={132} height={84} rx={32} fill={c.light} />
      <rect x={46} y={52} width={108} height={60} rx={22} fill={c.bg} />
      <ellipse cx={80} cy={78} rx={9} ry={11 * blink} fill={c.accent} />
      <ellipse cx={120} cy={78} rx={9} ry={11 * blink} fill={c.accent} />
      <rect x={88} y={96 - mouth / 2} width={24} height={mouth} rx={mouth / 2} fill={c.accent} />
      {arm(154, armR)}
    </svg>
  );
}
