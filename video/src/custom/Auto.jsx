// Vídeo sob medida automático: as cenas vêm de ./auto/Gen.jsx (escrito pelo Claude no GitHub Actions para cada vídeo).
// Motion: moldura fixa da lib (Shell). Mascote/história: vídeo aprovado embaixo, intacto, e as cenas por cima (OverlayShell).
import * as G from './auto/Gen.jsx';
import { Shell, OverlayShell, THEMES } from './lib.jsx';
import { Mascote } from '../Mascote.jsx';
import { Story } from '../Story.jsx';

export const Auto = (props) => {
  const kind = props.script?.kind;
  if (kind === 'mascote' || kind === 'historia') {
    // os overlays prontos do molde saem: quem escolhe o que entra em cada fala é a composição escrita
    const script = kind === 'mascote' ? { ...props.script, shots: props.script.shots.map((sh) => ({ ...sh, overlay: null })) } : props.script;
    return <OverlayShell {...props} script={script} G={G} Base={kind === 'mascote' ? Mascote : Story} />;
  }
  return <Shell {...props} G={G} style={props.brand?.style === 'tech' ? 'tech' : THEMES[props.script?.theme] ? props.script.theme : 'creme'} />;
};
