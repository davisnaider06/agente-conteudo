// Mascote original "Bolinho": uma gotinha fofa e geométrica, nas cores da marca, desenhada em SVG.
// Estica e encolhe ao andar (squash & stretch), pisca, olha para os lados, fala (boca segue a narração),
// acena, aponta, pula e comemora. Procedural: sem arquivo externo, sem custo, sem personagem de terceiros.

/**
 * @param {object} p
 * @param {number} p.frame      frame global
 * @param {number} p.walk       0..1 intensidade da caminhada (0 parado)
 * @param {number} p.dir        1 olhando p/ direita, -1 p/ esquerda
 * @param {'idle'|'wave'|'point'|'jump'|'cheer'} p.pose
 * @param {number} p.poseT      frames desde o início da pose
 * @param {boolean} p.talking
 * @param {object} p.c          cores (accent = corpo)
 */
export function Mascot({ frame, walk = 0, dir = 1, pose = 'idle', poseT = 0, talking = false, c, size = 200 }) {
  const ph = frame / 4.2;
  const step = Math.abs(Math.sin(ph)) * walk;
  const breathe = Math.sin(frame / 16) * (1 - walk);
  const jumpK = pose === 'jump' || pose === 'cheer' ? Math.max(0, Math.sin(Math.min(poseT, 40) / 40 * Math.PI)) : 0;
  const jump = jumpK * 50;
  // squash & stretch: estica no ar, achata ao tocar o chão
  const sy = 1 + step * 0.06 + breathe * 0.02 + jumpK * 0.1 - (walk && step < 0.15 ? 0.06 : 0);
  const sx = 2 - sy;
  const blink = frame % 110 < 5 ? 0.1 : 1;
  const look = Math.sin(frame / 45) * 4; // olhar passeando
  const mouthOpen = talking ? 4 + Math.abs(Math.sin(frame / 2.4)) * 10 : 0;
  const happy = pose === 'cheer' || pose === 'wave' || pose === 'jump';

  // braços (cotoquinhos): ângulo em graus, 0 = para baixo
  const swing = Math.sin(ph) * 30 * walk;
  let armL = 20 - swing, armR = -20 + swing;
  if (pose === 'wave') armR = -150 - Math.sin(poseT / 3) * 25;
  if (pose === 'point') armR = -110 - Math.sin(poseT / 6) * 5;
  if (pose === 'cheer') { armL = 150 - Math.sin(poseT / 3) * 15; armR = -150 + Math.sin(poseT / 3) * 15; }
  if (pose === 'jump') { armL = 80; armR = -80; }

  const body = c.accent;
  const dark = 'rgba(0,0,0,0.22)';
  const arm = (x, y, a) => (
    <g transform={`rotate(${a} ${x} ${y})`}>
      <rect x={x - 11} y={y} width={22} height={40} rx={11} fill={body} />
      <rect x={x - 11} y={y} width={22} height={40} rx={11} fill={dark} opacity={0.35} />
    </g>
  );
  const foot = (x, a) => (
    <ellipse cx={x} cy={238} rx={20} ry={11} fill={body} transform={`rotate(${a} ${x} 230)`} style={{ filter: 'brightness(0.8)' }} />
  );
  const id = `g${Math.round((c.accent || '').length * 7)}`;

  return (
    <svg width={size} height={size * 1.3} viewBox="0 0 200 260" style={{ overflow: 'visible', transform: `translateY(${-jump}px) scaleX(${dir})` }}>
      <defs>
        <radialGradient id={`${id}b`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <ellipse cx={100} cy={250} rx={58 - jumpK * 20} ry={8} fill="rgba(0,0,0,.35)" transform={`translate(0 ${jump})`} />
      {foot(74, Math.sin(ph) * 18 * walk)}
      {foot(126, -Math.sin(ph) * 18 * walk)}
      <g transform={`translate(100 236) scale(${sx} ${sy}) translate(-100 -236)`}>
        {arm(22, 150, armL)}
        {/* corpo: gotinha arredondada */}
        <path d="M100 62 C 162 62 186 104 186 156 C 186 210 152 236 100 236 C 48 236 14 210 14 156 C 14 104 38 62 100 62 Z" fill={body} />
        <path d="M100 62 C 162 62 186 104 186 156 C 186 210 152 236 100 236 C 48 236 14 210 14 156 C 14 104 38 62 100 62 Z" fill={`url(#${id}b)`} />
        {/* brotinho no topo */}
        <path d={`M100 64 C 98 50 ${100 + Math.sin(frame / 10) * 3} 42 ${104 + Math.sin(frame / 10) * 3} 36`} stroke={body} strokeWidth={6} fill="none" strokeLinecap="round" style={{ filter: 'brightness(0.75)' }} />
        <ellipse cx={116 + Math.sin(frame / 10) * 3} cy={38} rx={13} ry={7} fill="#7BE07F" transform={`rotate(-25 ${116} 38)`} />
        {/* olhos */}
        {[70, 130].map((x, k) => (
          <g key={k}>
            <ellipse cx={x} cy={134} rx={22} ry={25 * blink} fill="#fff" />
            {blink > 0.5 ? <>
              <circle cx={x + look + 2} cy={138} r={happy ? 12 : 13} fill="#1b1b1f" />
              <circle cx={x + look + 7} cy={131} r={4.5} fill="#fff" /><circle cx={x + look - 3} cy={143} r={2} fill="#fff" />
            </> : null}
          </g>
        ))}
        {/* bochechas */}
        <ellipse cx={44} cy={170} rx={13} ry={7} fill="#FF7FA0" opacity={0.55} />
        <ellipse cx={156} cy={170} rx={13} ry={7} fill="#FF7FA0" opacity={0.55} />
        {/* boca */}
        {mouthOpen > 0
          ? <ellipse cx={100} cy={176 + mouthOpen / 3} rx={9} ry={mouthOpen / 1.6} fill="#3a1220" />
          : <path d={happy ? 'M86 172 Q100 188 114 172' : 'M89 175 Q100 183 111 175'} stroke="#3a1220" strokeWidth={4.5} fill={happy ? '#3a1220' : 'none'} strokeLinecap="round" />}
        {arm(178, 150, armR)}
      </g>
    </svg>
  );
}
