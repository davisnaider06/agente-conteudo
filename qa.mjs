// Revisão de qualidade do reel pronto ("olho de artista"): o render manda uma folha de 12 quadros,
// o Claude (visão) dá nota por critério e aponta defeitos. Só o admin recebe; o cliente nunca vê.
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { makeApi, check } from './pipeline.mjs';

const MODEL = process.env.QA_MODEL || 'claude-sonnet-5-5';

const QA = z.object({
  hierarquia: z.number(), timing: z.number(), composicao: z.number(), legibilidade: z.number(), coerencia: z.number(),
  defeitos: z.array(z.string()),
  melhorar: z.string(),
});

/** sheet: JPEG base64 (4x3 quadros em ordem). script: roteiro do reel. */
export async function critiqueReel({ clientId, sheet, script, kind }) {
  const api = makeApi(clientId);
  const fala = (script.shots || script.scenes || []).map((s, i) => `${i + 1}. ${s.line || s.narration || s.text || ''}`).join('\n');
  const msg = await api.parse({
    model: MODEL, max_tokens: 3000, output_config: { effort: 'low', format: zodOutputFormat(QA) },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: sheet } },
      { type: 'text', text:
        `Você é diretor de arte revisando um reel vertical (${kind || 'motion'}) antes de ir pro cliente. Acima: 12 quadros em ordem (esquerda->direita, cima->baixo).\n` +
        `Narração por cena:\n${fala}\n\n` +
        `Dê nota 0 a 10 (pt-BR, seja duro):\n- hierarquia: o olho sabe pra onde olhar em cada quadro?\n- timing: variedade de enquadramento e ritmo visível entre quadros.\n` +
        `- composicao: regra dos terços, profundidade, luz separando o assunto do fundo.\n- legibilidade: legenda/texto lê fácil e fica FORA da área da interface do Instagram (quinto de baixo e faixa da direita).\n` +
        `- coerencia: a imagem mostra o que a fala diz.\n- defeitos: lista curta de defeitos concretos (personagem/mascote deformado ou virando outro bicho, rosto estranho, mão errada, texto ilegível ou cortado, quadro deitado ou com faixa borrada). Vazio se não houver.\n` +
        `- melhorar: 1 a 2 frases com a mudança que mais subiria a qualidade.` },
    ] }],
  });
  check(msg, 'revisão do reel');
  const q = msg.parsed_output;
  if (!q) throw new Error('revisão do reel: saída não validou no schema');
  const media = (q.hierarquia + q.timing + q.composicao + q.legibilidade + q.coerencia) / 5;
  const text = `🎬 Revisão (só admin): ${media.toFixed(1)}/10\n` +
    `hierarquia ${q.hierarquia} · timing ${q.timing} · composição ${q.composicao} · legibilidade ${q.legibilidade} · imagem×fala ${q.coerencia}\n` +
    (q.defeitos.length ? `⚠️ ${q.defeitos.join(' | ')}\n` : '') + `➡️ ${q.melhorar}`;
  return { q, media, text, costUsd: Number(api.ctx.spent.toFixed(4)) };
}
