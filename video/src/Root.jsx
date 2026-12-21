import { Composition } from 'remotion';
import { Reel } from './Reel.jsx';
import { Story } from './Story.jsx';
import { Mascote } from './Mascote.jsx';
import { CremeFilme } from './custom/CremeFilme.jsx';
import { Auto } from './custom/Auto.jsx';
import { InsertHud } from './custom/InsertHud.jsx';
import { FraseCena } from './custom/FraseCena.jsx';
import { InsertAd, INSERT_AD_SECONDS } from './custom/InsertAd.jsx';
import { InsertPlay, InsertPlayV, INSERT_PLAY_SECONDS } from './custom/InsertPlay.jsx';
import { Virality } from './custom/Virality.jsx';
import { DoisSegundos } from './custom/DoisSegundos.jsx';
import { DoisSegundosEstela } from './custom/estela/DoisSegundosEstela.jsx';
import { TresLinguagens } from './custom/TresLinguagens.jsx';
import { FrameMaster } from './custom/FrameMaster.jsx';
import { CaraDeIA } from './custom/CaraDeIA.jsx';
import { ProdutoCenario } from './custom/ProdutoCenario.jsx';
import { CincoPerguntas } from './custom/CincoPerguntas.jsx';
import { FraseACena } from './custom/FraseACena.jsx';
import { DaIaALocacao } from './custom/DaIaALocacao.jsx';
import { IaReprovada } from './custom/davi/IaReprovada.jsx';
import { NinguemEditou } from './custom/davi/NinguemEditou.jsx';
import { LancamentoZap, LANCAMENTO_SECONDS } from './custom/davi/LancamentoZap.jsx';

export const FPS = 30;
const sample = {
  script: { title: 'Exemplo', scenes: [{ narration: 'Exemplo de cena.', visual: 'hook', heading: 'Exemplo de cena', items: [], stat: null, highlight: 'cena' }] },
  brand: { name: 'OPUS.NEX', handle: '@opusnex.ai', colors: { bg: '#0B0D12', surface: '#181C24', muted: '#8B95A5', light: '#F8FAFC', accent: '#00C2FF' }, fonts: { display: 'Space Grotesk', body: 'DM Sans', mono: 'IBM Plex Mono' }, logo: null },
  audio: [{ audio: null, words: [{ text: 'Exemplo', start: 0, end: 0.5 }, { text: 'de', start: 0.5, end: 0.7 }, { text: 'cena.', start: 0.7, end: 1.2 }], duration: 3 }],
};

const meta = ({ props }) => ({ durationInFrames: Math.max(30, props.audio.reduce((n, a) => n + Math.ceil(a.duration * FPS), 0)) });
const storySample = { script: { title: 'Exemplo', characters: [], shots: [{ line: 'Exemplo', speaker: 'narrador' }] }, brand: sample.brand, audio: sample.audio };

export const Root = () => (
  <>
  {/* composições sob medida (um vídeo, código escrito para ele): 1080x1920, duração = props.total */}
  <Composition id="CremeFilme" component={CremeFilme} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="InsertHud" component={InsertHud} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="FraseCena" component={FraseCena} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="Virality" component={Virality} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="DoisSegundos" component={DoisSegundos} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="DoisSegundosEstela" component={DoisSegundosEstela} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="TresLinguagens" component={TresLinguagens} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="FrameMaster" component={FrameMaster} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="CaraDeIA" component={CaraDeIA} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="ProdutoCenario" component={ProdutoCenario} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="CincoPerguntas" component={CincoPerguntas} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="FraseACena" component={FraseACena} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="DaIaALocacao" component={DaIaALocacao} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="IaReprovada" component={IaReprovada} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="NinguemEditou" component={NinguemEditou} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={{ scenes: [{ narration: 'Exemplo', start: 0, end: 1, words: [{ text: 'Exemplo', start: 0, end: 1 }] }], voice: null, music: null, total: 3 }} calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil((props.total || 3) * FPS) })} />
  <Composition id="InsertAd" component={InsertAd} fps={FPS} width={1080} height={1920} durationInFrames={Math.round(INSERT_AD_SECONDS * FPS)} defaultProps={{ feed: [], music: null }} />
  <Composition id="LancamentoZap" component={LancamentoZap} fps={FPS} width={1920} height={1080} durationInFrames={Math.round(LANCAMENTO_SECONDS * FPS)} defaultProps={{ music: null }} />
  <Composition id="InsertPlay" component={InsertPlay} fps={FPS} width={1920} height={1080} durationInFrames={Math.round(INSERT_PLAY_SECONDS * FPS)} defaultProps={{ music: null }} />
  <Composition id="InsertPlayV" component={InsertPlayV} fps={FPS} width={1080} height={1920} durationInFrames={Math.round(INSERT_PLAY_SECONDS * FPS)} defaultProps={{ music: null }} />
  {/* sob medida automático: motion em 1080x1920; mascote/história no tamanho do molde (720x1280) com a camada escrita por cima */}
  <Composition id="Auto" component={Auto} fps={FPS} width={1080} height={1920} durationInFrames={90} defaultProps={sample}
    calculateMetadata={({ props }) => ({ ...meta({ props }), ...(['mascote', 'historia'].includes(props.script?.kind) ? { width: 720, height: 1280 } : {}) })} />
  <Composition id="Mascote" component={Mascote} fps={FPS} width={720} height={1280} durationInFrames={90} defaultProps={storySample} calculateMetadata={meta} />
  <Composition id="Story" component={Story} fps={FPS} width={720} height={1280} durationInFrames={90} defaultProps={storySample} calculateMetadata={meta} />
  <Composition
    id="Reel"
    component={Reel}
    fps={FPS}
    width={720}
    height={1280}
    durationInFrames={90}
    defaultProps={sample}
    calculateMetadata={({ props }) => ({
      durationInFrames: props.audio.reduce((n, a) => n + Math.ceil(a.duration * FPS), 0),
    })}
  />
  </>
);
