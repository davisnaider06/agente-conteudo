// (raiz do repo: o bot no Render não tem a pasta video/ na imagem; o Actions importa daqui com ../../falcost.mjs)
// Custo e duração dos clipes do fal: fonte única para o bot (estimativa mostrada com o roteiro) e para o Actions (teto antes de gastar).
// Preços fal 12/2026: Veo 3.1 Lite 720p US$ 0,05/s com som e 0,03/s sem; nano-banana (e edit) US$ 0,04/imagem. Veo aceita 4, 6 ou 8 s.
export const PRICE = { audioSec: 0.05, muteSec: 0.03, img: 0.04 };
const nWords = (t) => String(t || '').split(/\s+/).filter(Boolean).length;

/** História: clipe pedido ao Veo para a fala (o personagem fala ~2,8 palavras/s; até 8 palavras cabem em 4 s). */
export function clipSeconds(line, minSec = 0) {
  const n = nWords(line);
  const need = Math.max(minSec, n ? n / 2.8 + 0.9 : 0);
  return need <= 4 ? 4 : need <= 6 ? 6 : 8;
}
/** Mascote: o clipe sem som é esticado/acelerado até a cena (playbackRate 0,8 a 2): 4 s cobrem cenas de até 5 s. */
export function mascotClipSeconds(narration) {
  return nWords(narration) / 2.5 <= 5 ? 4 : 6;
}
/** Segundos que o corte da história ocupa no vídeo final (o clipe é cortado no fim da fala real). */
export function storyShotSecs(sh) {
  if (sh.type === 'cartela') return 2.4;
  const n = nWords(sh.line);
  return n ? Math.min(clipSeconds(sh.line), Math.max(1.8, n / 2.8 + 0.8)) : 2;
}
/** Estimativa do fal por vídeo. História: 1 imagem por personagem + 1 por corte (menos cartela), clipe com som na fala e sem som em reação/detalhe. */
export function falEstimate(kind, script) {
  const shots = script.shots || [];
  if (kind === 'historia') {
    let imgs = (script.characters || []).length, audio = 0, mute = 0;
    for (const sh of shots) {
      if (sh.type === 'cartela') continue;
      imgs++;
      const d = sh.dur || clipSeconds(sh.line || '');
      if (sh.line || !sh.type) audio += d; else mute += d;
    }
    return { usd: imgs * PRICE.img + audio * PRICE.audioSec + mute * PRICE.muteSec, imgs, audio, mute };
  }
  const mute = shots.reduce((a, sh) => a + (sh.dur || mascotClipSeconds(sh.narration)), 0);
  return { usd: shots.length * PRICE.img + mute * PRICE.muteSec, imgs: shots.length, audio: 0, mute };
}
