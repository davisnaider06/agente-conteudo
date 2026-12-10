// Reels: roteiro (Claude, modelo barato) -> aprovação no Telegram -> render no GitHub Actions -> aprovação -> Instagram.
// O render roda fora do Render grátis (512 MB não aguenta Chromium + vídeo). Ver .github/workflows/render-reel.yml.
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { makeApi, check } from './pipeline.mjs';
import { brandDir } from './paths.mjs';
import { viralBlock } from './viral.mjs';

const MODEL = process.env.REEL_MODEL || 'claude-sonnet-5-5'; // ~US$ 0,03 por roteiro; Haiku sai por menos de 1 centavo mas escreve pior

const Scene = z.object({
  visual: z.enum(['hook', 'stat', 'chat', 'list', 'steps', 'compare', 'cta']),
  tag: z.string().nullable(),
  heading: z.string(),
  highlight: z.string().nullable(),
  items: z.array(z.string()),
  stat: z.string().nullable(),
  narration: z.string(),
  image: z.object({
    source: z.enum(['foto', 'ia']),
    query: z.string(),
    prompt: z.string(),
  }).nullable(),
});
const PALETTES = ['neon_roxo', 'por_do_sol', 'verde_menta', 'vermelho_forte', 'creme_laranja', 'preto_amarelo', 'rosa_choque', 'oceano_profundo', 'terra_quente', 'branco_minimal', 'vinho_dourado', 'lima_eletrico'];
const Look = z.object({
  palette: z.enum(PALETTES),
  background: z.enum(['aurora', 'grade', 'ondas', 'holofote', 'pontos', 'papel', 'raios']),
  font: z.enum(['Syne', 'Bricolage Grotesque', 'Archivo Black', 'Unbounded', 'Fraunces', 'Outfit', 'Space Grotesk', 'Playfair Display']),
  mascot: z.boolean(),
});
const Reel = z.object({
  promise: z.string(),
  hooks: z.array(z.string()),
  title: z.string(),
  look: Look,
  scenes: z.array(Scene),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

// ---------- regras de roteiro comuns (o que separa um reel bom de um fraco) ----------
const COPY = `PÚBLICO: quem assiste NÃO é desenvolvedor. São donos de negócio, criadores, social medias e empresas que querem ver O QUE a IA consegue produzir para eles (vídeos, posts, atendimento, vendas, tempo livre). Fale de RESULTADO que a pessoa entende: views, seguidores, clientes, vendas, horas economizadas, dinheiro. PROIBIDO jargão técnico: repositório, GitHub, código, API, LLM, framework, deploy, prompt engineering, terminal. Se precisar citar ferramenta, cite pelo que ela faz ("o Claude escreveu o roteiro", "a IA editou o vídeo").

COMO ESCREVER UM ROTEIRO FORTE (siga à risca):
1. PROMESSA: antes de tudo, defina em "promise" o que a pessoa ganha se assistir até o fim (algo concreto: uma lista, um atalho, um número, um jeito de economizar).
2. GANCHOS: escreva 3 opções em "hooks" (até 12 palavras cada, falados em 3 segundos) e use a MELHOR como primeira fala. Fórmulas que funcionam:
   - resultado com número e prazo (o MELHOR para esta marca): "O Claude me fez viralizar 3 vídeos em 7 dias", "Postei 30 reels em 30 dias sem gravar nenhum"
   - prova: "Esse vídeo foi feito 100% por IA em 4 minutos"
   - contraste: "Seu concorrente posta todo dia. Você, uma vez por mês."
   - erro: "Pare de pedir post pro ChatGPT assim"
   - segredo: "Ninguém te conta como esses perfis postam todo dia"
   Nunca abra com apresentação, saudação ou "hoje vou falar".
3. ESPECÍFICO SEMPRE: nomes reais (apps, empresas, tipos de negócio), números reais (preço, minutos, estrelas, %), passos que a pessoa consegue fazer hoje. Use os FATOS PESQUISADOS abaixo quando houver. Se não tiver um dado confiável, use exemplo concreto do dia a dia ("o cliente manda áudio às 23h") em vez de inventar estatística.
4. PROIBIDO frase genérica que caberia em qualquer vídeo: "a IA está transformando tudo", "aumente sua produtividade", "isso vai mudar sua vida", "no mundo de hoje", "revolucionar", "alavancar", "jornada", "incrível", "poderoso". Teste: se a frase sair do roteiro e o vídeo não perder informação, corte.
5. FALA CORRIDA, como quem conta para um amigo num áudio (não como quem lê uma lista): uma ideia por frase, 4 a 14 palavras, mas as cenas se ligam com conectivos ("e aí", "só que", "então", "porque", "o resultado?"). Pontuação de fala: vírgula onde se respira, ponto no fim; nada de dois-pontos, reticências, barras ou parênteses. PROIBIDO ler numeração ("Etapa um:", "Passo 2:", "Primeiro:"): o número fica na tela, a fala diz "o primeiro passo é...", "depois...". Verbos no presente, "você".
6. LOOP ABERTO: o gancho promete algo que só se resolve no fim ("e o último é o que mais uso", "o número 1 é de graça").
7. LISTA/RANKING: cada item = NOME + o que faz por você em uma frase + um dado (tempo, dinheiro, resultado). Do menos ao mais impressionante.
8. VIRADA no terço final: o erro que todo mundo comete x o jeito certo, ou o resultado surpreendente com número.
9. PROFUNDIDADE: mostre o COMO (o passo que a pessoa não sabia), não só o "o quê". Raso = "a IA cria vídeos". Bom = "eu mando o tema no Telegram, a IA escreve o roteiro, gera o vídeo e posta às 18h".
10. DESTRINCHAR O TEMA: não fique na superfície. Quebre o tema em 3 a 5 passos/partes numeradas, e cada uma tem: O QUÊ (nome do passo) + COMO (a ação exata) + EXEMPLO concreto (situação real, número, antes x depois). A pessoa tem que sair do vídeo sabendo fazer algo que não sabia.
11. RETENÇÃO A CADA 3 CENAS (re-gancho): a cada 2 ou 3 cenas, uma frase que reabre a curiosidade e dá motivo para continuar: "mas foi o passo 3 que fez explodir", "e aqui todo mundo erra", "só que tem um detalhe", "agora vem a parte que ninguém faz". Nunca deixe 3 cenas seguidas só explicando.
12. TENSÃO: mostre o que a pessoa perde se não fizer (cliente indo pro concorrente, vídeo com 200 views) antes de mostrar a solução.
13. CTA final: "Comenta PALAVRA que eu te mando <algo concreto: a lista com os links, o prompt, o passo a passo>". PALAVRA curta, em caixa alta, ligada ao tema. Nunca "siga para mais dicas".`;

// pesquisa rápida antes do roteiro: fatos concretos (nomes, números, passos) com fonte. Haiku + até 3 buscas, ~US$ 0,03.
const FACTS_MODEL = process.env.FACTS_MODEL || 'claude-haiku-5-5';
async function researchFacts(api, brandJson, theme) {
  if (process.env.REEL_RESEARCH === 'off') return '';
  try {
    const messages = [{ role: 'user', content:
      `Você pesquisa fatos para um roteiro de reel de Instagram desta marca:\n${brandJson}\n\n` +
      (theme ? `TEMA: "${theme}"` : 'Escolha UM tema atual e forte no nicho da marca e diga qual é na primeira linha.') +
      `\n\nO público NÃO é técnico (donos de negócio, criadores, social medias): busque fatos de resultado e casos reais (perfis que cresceram, tempo economizado, como a IA está sendo usada em conteúdo e vendas), nada de repositórios ou código. Pesquise na web (no máximo 3 buscas) e entregue SÓ uma lista de 6 a 12 fatos curtos e verificados, cada um com: nome real (ferramenta, repo, empresa, pessoa), ` +
      `número concreto (preço, estrelas, %, tempo, data) e, quando houver, um passo prático. Termine com 1 linha "ÂNGULO:" sugerindo o gancho mais forte. Nada inventado; pt-BR.` }];
    let msg;
    for (let i = 0; i < 4; i++) {
      msg = await api.create({
        model: FACTS_MODEL, max_tokens: 3000, output_config: { effort: 'low' },
        tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 3 }], messages,
      });
      if (msg.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: msg.content });
    }
    return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim().slice(0, 4000);
  } catch (e) {
    console.error('pesquisa do roteiro falhou:', e.message);
    return '';
  }
}
const factsBlock = (f) => (f ? `\n\nFATOS PESQUISADOS (use os nomes e números daqui):\n${f}` : '');

// segunda passada: editor de retenção. Reescreve as cenas fracas mantendo o formato (≈ US$ 0,04).
const narrWords = (x) => (x.scenes || x.shots || []).reduce((n, s) => n + String(s.narration || '').split(/\s+/).filter(Boolean).length, 0);
async function retentionPass(api, schema, r0, label, maxWords) {
  // trava de duração: vídeo longo demais perde retenção (o motion de 10/12 saiu com 88 s)
  const trim = async (x) => {
    if (narrWords(x) <= maxWords) return x;
    try {
      const m = await api.parse({ model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(schema) },
        messages: [{ role: 'user', content: `Este roteiro de reel tem ${narrWords(x)} palavras de narração e o MÁXIMO é ${maxWords}. Corte para ${Math.round(maxWords * 0.9)} palavras ou menos: remova cenas redundantes e frases que não acrescentam, mantenha o gancho, a virada e o CTA. Mesmo formato JSON.\n\n${JSON.stringify(x)}` }] });
      check(m, `${label} (corte)`);
      return m.parsed_output && narrWords(m.parsed_output) < narrWords(x) ? m.parsed_output : x;
    } catch (e) { console.error('corte falhou:', e.message); return x; }
  };
  const r = r0;
  if (process.env.REEL_EDITOR === 'off') return trim(r);
  try {
    const msg = await api.parse({
      model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(schema) },
      messages: [{ role: 'user', content:
        `Você é o EDITOR DE RETENÇÃO de reels. Um sócio assistiu a versão anterior e disse: "não prendeu, o conteúdo ficou raso e a imagem não tinha nexo com a fala".\n\n${COPY}\n\n` +
        `Avalie este roteiro cena por cena como um espectador impaciente que rola o feed: em que cena ele sairia? Depois REESCREVA o roteiro inteiro corrigindo:\n` +
        `- gancho: a 1ª fala tem número/resultado e promessa clara em até 12 palavras? Se não, troque pelo melhor dos hooks ou um melhor.\n` +
        `- profundidade: cada passo tem o COMO e um EXEMPLO concreto? Troque frases vagas por específicas.\n` +
        `- re-gancho a cada 2 ou 3 cenas; corte qualquer frase que não acrescente informação.\n` +
        `- leia a narração em voz alta do começo ao fim: tem que soar como alguém contando, com conectivos entre as cenas e pontuação natural; nada de "Etapa um:" nem frase de lista.\n` +
        `- imagem: o prompt de imagem de cada cena mostra literalmente o que a fala daquela cena diz? Se não, reescreva o prompt.\n` +
        `- elementos na tela (heading/items/overlay) batem com a fala da cena.\n` +
        `Mantenha o mesmo formato JSON, o mesmo tema e todos os campos que já estão bons. LIMITE DURO: no máximo ${maxWords} palavras de narração no total (hoje: ${narrWords(r)}). Profundidade vem de ser específico, não de falar mais.\n\nROTEIRO:\n${JSON.stringify(r)}` }],
    });
    check(msg, `${label} (editor)`);
    return trim(msg.parsed_output || r);
  } catch (e) {
    console.error('editor de retenção falhou:', e.message);
    return trim(r);
  }
}

const GUIDE = `Você escreve roteiros de REELS (vídeo vertical de 40 a 60 segundos) em pt-BR.
O vídeo é motion graphics de interface (cards, chat, listas, números) com narração em voz sintética e legenda palavra por palavra.

ESTRUTURA: 8 a 10 cenas curtas (ritmo rápido, a tela muda a cada 2 a 4 segundos). Cada cena tem uma narração de 8 a 14 palavras (o total do vídeo deve somar 95 a 120 palavras, NUNCA mais de 125: vídeo de 40 a 50 s).
NADA de lista genérica de dicas: o vídeo conta UM resultado concreto (quem, quanto, em quanto tempo) e destrincha como chegou nele. Varie a sequência de telas entre vídeos (não repita sempre gancho, número, chat, checklist na mesma ordem); escolha a ordem que conta melhor essa história.
1ª cena: visual "hook", gancho forte nos 3 primeiros segundos (número, contraste ou promessa concreta). heading de no máximo 8 palavras.
Meio: alterne visuais. Use pelo menos 3 tipos diferentes entre "stat", "chat", "list", "steps", "compare".
Última cena: visual "cta", pergunta ou ação específica ("Comente AGENTE"), nunca "siga para mais dicas".

VISUAIS (o que aparece na tela, a narração é falada por cima):
- hook: heading grande na tela. items = [].
- stat: stat = o número curto que conta na tela ("73%", "10h", "R$ 2 mil"). heading = o que o número significa (até 8 palavras). items = [fonte curta] ou [].
- chat: conversa num app de mensagem. heading = nome do contato (ex.: "Agente de vendas"). items = 2 a 4 mensagens curtas alternando cliente/agente, começando pelo cliente, até 10 palavras cada.
- list: checklist. heading até 6 palavras. items = 3 a 5 itens de até 5 palavras.
- steps: passo a passo numerado. heading até 6 palavras. items = 3 a 4 passos de até 5 palavras.
- compare: antes x depois. heading até 7 palavras. items = número PAR: primeira metade "antes", segunda metade "depois", até 5 palavras cada.
- cta: heading = pergunta/convite (até 9 palavras). items = [texto do botão, ex.: "Comente AGENTE"].
tag: rótulo curto em caixa alta opcional (ex.: "O PROBLEMA"), ou null. highlight: 1 a 2 palavras do heading para destacar na cor da marca, ou null. stat é null fora de "stat".

NARRAÇÃO: frases curtas, faladas, naturais. Escreva números por extenso quando ficarem melhores na fala ("dez horas"). Sem emoji, sem hashtags, sem siglas difíceis de ler em voz alta.

{{COPY}}

IMAGENS (fundo da cena, com zoom lento):
- Coloque image em 3 a 4 cenas (sempre na 1ª; nunca em "chat"). Nas outras, image = null.
- source "foto": cena genérica do mundo real (pessoa no celular, loja, escritório, cidade, comida). Vem de banco de fotos.
- source "ia": cena criativa ou específica que banco de fotos não tem (metáfora visual, objeto estilizado, cenário 3D).
- query: 2 a 4 palavras EM INGLÊS para buscar a foto (ex.: "woman phone store"). Sempre preencha, mesmo em "ia" (é o plano B).
- prompt: descrição EM INGLÊS de 15 a 30 palavras para gerar a imagem: assunto, ambiente, luz, estilo ("cinematic photo", "3D render"). Vertical, sem texto, sem logos, sem pessoas famosas, sem marcas. Sempre preencha.
- A imagem mostra EXATAMENTE a situação da fala daquela cena (quem vê sem som entende). Nada genérico ou decorativo sem relação com a frase.

VISUAL (look): o visual é FIXO (creme aprovado, aplicado no render). Preencha look sempre com palette "creme_laranja", background "pontos", font "Outfit", mascot true. Não gaste texto escolhendo cor.

LEGENDA (caption): 3 a 5 linhas que reforçam o gancho e repetem o CTA. hashtags: 5 a 8.`;

export async function generateReelScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const facts = previous ? (previous.facts || '') : await researchFacts(api, brandJson, theme);
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Reel) },
    messages: [{ role: 'user', content:
      `${GUIDE.replace('{{COPY}}', COPY)}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, scenes: previous.scenes, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') + factsBlock(facts) + viralBlock(clientId) }],
  });
  check(msg, 'roteiro do reel');
  if (!msg.parsed_output) throw new Error('roteiro do reel: saída não validou no schema');
  const r = previous ? msg.parsed_output : await retentionPass(api, Reel, msg.parsed_output, 'roteiro do reel', 125);
  const id = `${brand}-reel-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, facts, id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "história 3D": curta de animação estilo Pixar (referência: vídeos da Insert) ----------
const Character = z.object({
  name: z.string(),
  look: z.string(),
  voice: z.enum(['homem_jovem', 'homem_adulto', 'homem_idoso', 'mulher_jovem', 'mulher_adulta', 'mulher_idosa', 'crianca']),
});
const Shot = z.object({
  speaker: z.string(),
  line: z.string(),
  characters: z.array(z.string()),
  image_prompt: z.string(),
  animate: z.boolean(),
  motion: z.string(),
});
const Story = z.object({
  logline: z.string(),
  arc: z.string(),
  title: z.string(),
  characters: z.array(Character),
  shots: z.array(Shot),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const STORY_GUIDE = `Você escreve roteiros de REELS de HISTÓRIA ANIMADA (estilo curta de animação 3D tipo Pixar), vídeo vertical de 60 a 80 segundos, em pt-BR.
É UM VÍDEO DE ANIMAÇÃO DE VERDADE (todos os cortes animados por IA a partir de uma imagem), não slides.
Formato que viraliza: mini-história com personagens, conflito emocional e virada no fim (ex.: jovem desacreditado pela família que dá a volta por cima; gentileza com um estranho que volta multiplicada; "anos depois..."). A mensagem final conecta com o posicionamento da marca, sem parecer anúncio.

É UMA HISTÓRIA DE VERDADE, CONTÍNUA (o erro mais grave é virar lista ou aula):
- logline (antes de tudo): 1 frase "QUEM quer O QUÊ, mas O QUE IMPEDE; no fim, O QUE MUDA".
- arc: a sequência de causa e efeito em 1 parágrafo: cada cena acontece POR CAUSA da anterior ("então...", "mas...", "por isso..."). Nunca "e depois, outra coisa".
- UM protagonista do começo ao fim, com um objetivo concreto. Os outros personagens existem para atrapalhar ou ajudar ESSE objetivo.
- Os personagens FALAM ENTRE SI dentro da cena (diálogo), nunca para a câmera explicando. PROIBIDO: dicas numeradas, "primeiro/segundo/terceiro", "passo 1, 2, 3", "um/dois/três/quatro", lista de benefícios, falas de palestra ou de propaganda.
- Se o TEMA pedido for uma dica, lista ou tutorial, transforme em UMA situação vivida pelo protagonista (ele erra, sofre a consequência, descobre a saída e colhe o resultado). A lição aparece na ação, não em explicação.
- Continuidade: o mesmo lugar ou uma progressão lógica de lugares; objetos e roupas que aparecem continuam iguais; o tempo anda para frente ("no dia seguinte", "meses depois" só pela narração).
- Quem não leu o roteiro e assistir só as cenas em ordem tem que entender a história.

PERSONAGENS: 1 a 3. name curto. look EM INGLÊS, bem específico e fixo (idade, cabelo, rosto, roupa, um detalhe marcante), pois será repetido em todas as cenas para manter o personagem igual. voice: o tipo de voz.

CENAS (shots): CADA CENA VIRA UM CLIPE DE VÍDEO ANIMADO COM SOM (4 a 8 segundos), gerado por IA a partir de uma imagem. O personagem FALA a line dentro do clipe, com a boca sincronizada, e o clipe tem som ambiente. Pense como diretor de animação.
- QUANTIDADE: {{SHOTS}}
- speaker: o name do personagem que fala a line no clipe, ou "narrador" para narração em off (use pouco: no máximo 1 ou 2 cenas, ex.: "Anos depois...").
- line: a fala, natural, coloquial, em português do Brasil, de 8 a 18 palavras (o clipe dura no máximo 8 segundos). Pode ter gíria leve. Sem emoji.
- characters: names dos personagens que aparecem na imagem (quem fala tem que aparecer, de preferência de frente para a câmera).
- image_prompt EM INGLÊS (25 a 50 palavras): o PRIMEIRO QUADRO do clipe: enquadramento (close-up, medium shot, over the shoulder, wide shot), pose, a EMOÇÃO EXATA do rosto nesse momento (furious, crying, shocked jaw drop, smug smirk, terrified, laughing) diferente em cada cena, cenário, luz cinematográfica. NÃO descreva a aparência dos personagens (ela é adicionada automaticamente). Quem fala aparece com o rosto visível. Sem texto escrito na imagem, sem marcas reais, sem pessoas famosas.
- animate: true em TODAS as cenas.
- motion EM INGLÊS (15 a 30 palavras): a atuação (como a expressão MUDA durante o clipe, ex.: "his smile fades into shock") e a câmera durante o clipe (ex.: "he slams the table and leans forward angrily, camera slowly pushes in"). UMA ação principal por clipe, com antecipação antes do gesto forte. Varie a câmera entre cenas (push in lento, rack focus, low angle, over the shoulder); câmera nunca parada. Não repita a fala aqui.
1ª cena: gancho forte que prende em 2 segundos (fala ou ação impactante). Última cena: fechamento com a lição/virada e convite sutil (ex.: "Comenta EU se você já passou por isso").

LEGENDA (caption): 3 a 5 linhas que reforçam a emoção da história e o CTA. hashtags: 5 a 8.`;

export async function generateStoryScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, short = false }) {
  const guide = STORY_GUIDE.replace('{{SHOTS}}', short
    ? 'VERSÃO CURTA DE TESTE: exatamente 3 cenas (vídeo de 15 a 20 segundos), mini-história completa com gancho, conflito e virada.'
    : '10 a 12 cenas (vídeo de 60 a 80 segundos, NUNCA menos de 60). História com começo, meio e fim de verdade: apresentação do personagem e do problema (2 cenas), o conflito crescendo (3 a 4 cenas), o ponto mais baixo (1 a 2 cenas), a virada (2 cenas) e o desfecho com a lição (1 a 2 cenas). A maioria das falas com 12 a 18 palavras (clipes de 6 a 8 segundos).');
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Story) },
    messages: [{ role: 'user', content:
      `${guide}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, characters: previous.characters, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UMA história forte que conecte com o público da marca.') }],
  });
  check(msg, 'roteiro da história');
  if (!msg.parsed_output) throw new Error('roteiro da história: saída não validou no schema');
  let r = msg.parsed_output;
  // duração mínima de verdade (60 s): mede pelo tamanho das falas (mesma conta do render) e, se faltar, pede para alongar a HISTÓRIA
  // (antes o render esticava os clipes para 8 s e o Veo enchia o silêncio: fala fora de sincronia)
  const secs = (x) => x.shots.slice(0, short ? 4 : 13).reduce((a, sh) => { const n = sh.line.split(/\s+/).filter(Boolean).length / 2.6 + 1.4; return a + (n <= 4 ? 4 : n <= 6 ? 6 : 8); }, 0);
  if (!short && secs(r) < 60) {
    const m2 = await api.parse({
      model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Story) },
      messages: [{ role: 'user', content: `${guide}\n\nMARCA:\n${brandJson}\n\nROTEIRO ATUAL:\n${JSON.stringify(r)}\n\nEle dá só ${secs(r)} segundos e o mínimo é 60. Reescreva a MESMA história mais longa: mais cenas (até 12) e falas de 14 a 18 palavras, aprofundando o conflito e a virada, sem enrolar e sem virar lista.` }],
    });
    check(m2, 'roteiro da história (alongar)');
    if (m2.parsed_output && secs(m2.parsed_output) > secs(r)) r = m2.parsed_output;
  }
  // custo: no máximo 6 clipes no teste curto e 14 no completo
  const cap = short ? 4 : 13;
  r.shots = r.shots.slice(0, cap); r.shots.forEach((sh) => { sh.animate = true; });
  const id = `${brand}-hist-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, kind: 'historia', short, scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "mascote 3D": mascote de massinha da marca + narração + título no topo + widgets ----------
const Overlay = z.object({
  type: z.enum(['nenhum', 'contador', 'barras', 'camadas', 'celular', 'cta', 'estrelas', 'repo', 'mais', 'grafico', 'bonecos', 'notificacao', 'conversa', 'recibo']),
  cue: z.string(),
  value: z.string(),
  items: z.array(z.string()),
});
const MShot = z.object({
  title: z.string(),
  narration: z.string(),
  image_prompt: z.string(),
  motion: z.string(),
  mood: z.enum(['normal', 'triste', 'feliz', 'focado', 'surpreso']),
  overlay: Overlay,
});
const MascotReel = z.object({
  promise: z.string(),
  hooks: z.array(z.string()),
  title: z.string(),
  mascot: z.string(),
  set: z.string(),
  look: z.enum(['oficina', 'arcade']),
  palette: z.enum(PALETTES),
  shots: z.array(MShot),
  cta_word: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

const MASCOT_GUIDE = `Você escreve roteiros de REELS no formato "mascote 3D" (vídeo vertical de 25 a 40 segundos, pt-BR): um mascote de brinquedo 3D (bloco laranja impresso em 3D) vive uma mini-história que explica UMA ideia, com narração em primeira pessoa ("eu"), título fixo numa etiqueta no topo e legenda palavra por palavra.

ESTRUTURA: o mascote conta, em primeira pessoa, UMA virada que ele viveu, como um amigo contando um resultado (nunca lista genérica de dicas):
1) GANCHO DE RESULTADO (cenas 1-2): o resultado concreto com número e prazo, ou o antes x depois chocante ("Eu fechei 4 clientes com UM vídeo de 30 segundos").
2) O PROBLEMA que ele tinha (cenas 3-4): a dor concreta e reconhecível do público da marca (hora, valor, situação real).
3) A VIRADA (cenas 5-8): o que ele fez de diferente, destrinchado em 2 ou 3 movimentos concretos com exemplo (o quê + como). Re-gancho no meio ("e foi aqui que mudou tudo").
4) A PROVA (cenas 9-10): o resultado de novo, maior e com número.
5) CTA (última): "Comenta PALAVRA que eu te mando X".
Cada cena continua a frase da anterior: lida em sequência, a narração inteira é UMA história com começo, meio e fim.
CONTINUIDADE VISUAL (o vídeo é UM plano contínuo, não cenas avulsas: cada clipe termina exatamente no quadro da cena seguinte): o mascote PERCORRE o mesmo cenário (da mesa para a prateleira, da prateleira para a parede...), os objetos que aparecem FICAM no cenário nas cenas seguintes (o celular da cena 2 continua na mesa na cena 5), e cada cena começa onde a anterior deixou o mascote. No image_prompt diga onde o mascote está no cenário e o que já está ali das cenas anteriores.
Total: 11 a 12 cenas CURTAS (cortes rápidos de 2 a 3 segundos), 65 a 85 palavras de narração no total, vídeo de 25 a 32 segundos.

{{COPY}}

CAMPOS DE CADA CENA:
- title: etiqueta do topo, 2 a 4 palavras (ex.: "VIRALIZEI EM 1 SEMANA", "5 · claude-code-setup"). No look "arcade" escreva em minúsculas e marque UMA palavra com asteriscos para destacar em itálico colorido (ex.: "os 5 *plugins*", "corta a *enrolação*"); no "oficina" use CAIXA ALTA sem asteriscos.
- narration: 5 a 9 palavras, fala corrida em primeira pessoa que CONTINUA a frase da cena anterior, com informação concreta (nome, número ou passo).
- image_prompt EM INGLÊS (20 a 40 palavras): a TRADUÇÃO VISUAL LITERAL da narração DESTA cena, SIMPLES de entender em 1 segundo: o mascote + UM objeto grande que É a palavra principal da fala (se fala de "4 clientes", 4 bonequinhos-cliente de brinquedo na frente dele; se fala de "vídeo de 30 segundos", um celular gigante com um relógio marcando 30). Se a ideia for abstrata, coloque a palavra-chave escrita num objeto 3D (placa, etiqueta, tela) dentro da cena. Quem assistir sem som precisa entender o que está sendo dito. Ex.: narração "postei 30 vídeos em 30 dias" -> "the mascot pinning 30 tiny glowing phone screens onto a giant wall calendar"; narração "o Claude escreveu o roteiro" -> "the mascot reading a long paper script that prints out of a friendly orange computer". Proibido objeto aleatório ou decorativo que não tenha a ver com a frase. SEMPRE dentro do MESMO cenário (set), mudando só o ENQUADRAMENTO e os objetos: varie entre wide shot, close-up of the mascot's face, low angle, over-the-shoulder, top-down. O mascote ("the mascot") fazendo algo concreto com OBJETOS 3D GRANDES de brinquedo que mostram a ideia (giant smartphone with play button, filing cabinet drawers, shelves with colorful cards, big yellow labels, gauges, gears, numbered arcade tiles). Pode ter texto CURTO dentro do mundo 3D quando ajudar (no máximo 2 palavras em CAIXA ALTA entre aspas, ex.: big yellow drawer label reading "HOOKS"). NÃO descreva a aparência do mascote. Sem marcas reais.
- ENQUADRAMENTO (como nas referências que o cliente aprovou): o mascote é GRANDE na tela, ocupando 40% a 60% da altura do quadro, perto da câmera. Use medium shot e close-up em quase todas as cenas; no máximo 2 wide shots no vídeo inteiro. Sempre exatamente UM mascote na imagem (nunca duplicado, nunca vários; a exceção é o overlay "bonecos"). No máximo 1 ou 2 objetos grandes e simples por cena, perto do mascote; nada de palco enorme vazio nem objetos minúsculos. Comece o image_prompt pelo enquadramento (ex.: "Medium close-up, the mascot fills the lower half of the frame, ...").
- motion EM INGLÊS (10 a 25 palavras): o que o mascote faz no clipe com o objeto da cena (empurra, aponta, pula em cima, carrega) e um movimento de câmera (push in, orbit, dolly). Ele é um brinquedo RÍGIDO: anda, pula, gira e mexe os bracinhos, sem dobrar nem esticar o corpo. Alterne a câmera entre cenas.
- mood: emoção do mascote (triste na parte de "antes").
- overlay: elemento gráfico por cima do vídeo:
  - contador: value = número final (ex.: "2400000"), items = [rótulo curto, ex.: "VIEWS"]
  - barras: items = rótulos (ex.: ["SEG","TER","QUA","QUI","SEX","SÁB","DOM"]), value = ""
  - camadas: items = 3 a 4 palavras empilhadas (ex.: ["GANCHO","RITMO","CORES","CORTES"])
  - celular: value = texto curto na tela do celular (ex.: "MEU TEXTO")
  - cta: value = a PALAVRA do CTA, items = [@ da marca]
  - mais: explosão de ícones "+" e emojis subindo, value = texto curto do ganho (ex.: "+10h/semana"), items = 3 a 5 emojis
  - grafico: gráfico de linha subindo, value = variação (ex.: "+340%"), items = [rótulo]
  - bonecos: vários mascotes pequenos trabalhando juntos (time), value = "", items = 2 a 4 tarefas (ex.: ["PESQUISA","ESCREVE","TESTA"])
  - notificacao: notificações caindo na tela, value = nome do app/remetente, items = 2 a 4 textos curtos de notificação (ex.: ["Pix recebido: R$ 1.250", "3 novos pedidos"])
  - conversa: conversa de mensagens, value = nome do contato, items = 2 a 5 mensagens alternando (a 1ª é do outro, a 2ª é "eu"), até 10 palavras cada
  - recibo: recibo/fatura imprimindo, value = total (ex.: "R$ 0,00"), items = 3 a 6 linhas "item|valor" (ex.: ["Netflix|R$ 55","Spotify|R$ 23"])
  - nenhum: value "" e items []
  cue: UMA palavra exata da narração da cena em que o elemento deve aparecer (ex.: o número ou o nome falado); "" para aparecer no começo.
  Use overlay em 3 a 5 cenas no máximo (só onde um número, uma tela ou uma lista ajuda a entender), as outras com "nenhum": a cena 3D é a estrela, tela poluída de caixinhas deixa o vídeo amador. O último é sempre cta.

MASCOTE (mascot): o boneco é FIXO (um bonequinho laranja de blocos impresso em 3D, olhinhos pretos, bracinhos e quatro perninhas quadradas); nos image_prompt chame só de "the mascot" e não descreva a aparência.
{{MASCOT}}
set EM INGLÊS (20 a 35 palavras): UM cenário 3D de brinquedo para o vídeo inteiro (como um set de filmagem), com luz e cores marcantes. Ex. oficina: "cozy toy workshop with pegboard full of tools, warm desk lamps, colorful paint cans on shelves, wooden floor, purple night window". Ex. arcade: "retro arcade room with glowing numbered tiles on the walls, neon cyan and magenta trim, dark teal panels, grid floor".
look: "oficina" (luz quente, etiqueta branca, legenda uma palavra por vez) ou "arcade" (neon, etiqueta de papel com fita, legenda em recortes de revista). Use "oficina" (o que o cliente aprovou); "arcade" só para ranking de ferramentas. O set é um CANTO aconchegante e próximo (bancada, parede com prateleiras, mesa), não um estúdio grande.
palette: paleta do vídeo (mesmas opções: neon_roxo, por_do_sol, verde_menta, vermelho_forte, creme_laranja, preto_amarelo, rosa_choque, oceano_profundo, terra_quente, branco_minimal, vinho_dourado, lima_eletrico).
cta_word: a palavra do CTA em caixa alta.
LEGENDA (caption): 3 a 5 linhas com o gancho e o CTA. hashtags: 5 a 8.`;

export async function generateMascotScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, mascot = null }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const facts = previous ? (previous.facts || '') : await researchFacts(api, brandJson, theme);
  const guide = MASCOT_GUIDE.replace('{{COPY}}', COPY).replace('{{MASCOT}}', mascot ? `ESTE É O MASCOTE FIXO DA MARCA, repita exatamente esta descrição em "mascot": ${mascot}` : 'Em "mascot" escreva apenas: orange blocky 3D-printed toy mascot.');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(MascotReel) },
    messages: [{ role: 'user', content:
      `${guide}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') + factsBlock(facts) + viralBlock(clientId) }],
  });
  check(msg, 'roteiro do mascote');
  if (!msg.parsed_output) throw new Error('roteiro do mascote: saída não validou no schema');
  const r = previous ? msg.parsed_output : await retentionPass(api, MascotReel, msg.parsed_output, 'roteiro do mascote', 85);
  if (mascot) r.mascot = mascot;
  r.shots = r.shots.slice(0, 12);
  const id = `${brand}-masc-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, facts, kind: 'mascote', scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

function mascotText(r) {
  const nw = r.shots.reduce((k, s) => k + s.narration.split(/\s+/).length, 0);
  const lines = r.shots.map((s, i) => `${i + 1}. [${s.title}] ${s.narration}${s.overlay?.type && s.overlay.type !== 'nenhum' ? ` (${s.overlay.type}${s.overlay.value ? ': ' + s.overlay.value : ''})` : ''}`);
  return `🎬 Reel mascote 3D: ${r.title}\n(~${Math.round(nw / 2.6)}s, ${r.shots.length} cenas animadas, custo ~US$ ${(r.shots.length * 0.17 + 0.1).toFixed(2)})\nMascote: ${r.mascot}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

function storyText(r) {
  const nw = r.shots.reduce((k, s) => k + s.line.split(/\s+/).length, 0);
  const cast = r.characters.map((c) => `${c.name} (${c.voice.replace('_', ' ')})`).join(', ');
  const lines = r.shots.map((s, i) => `${i + 1}. ${s.animate ? '🎞 ' : ''}${s.speaker === 'narrador' ? 'Narrador' : s.speaker}: ${s.line}`);
  return `🎬 História animada: ${r.title}\n(~${Math.round(nw / 2.7)}s, ${r.shots.length} cortes animados, custo ~US$ ${(r.shots.length * 0.38 + 0.1).toFixed(2)})\nPersonagens: ${cast}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

const VIS = { hook: 'abertura', stat: 'número', chat: 'chat', list: 'checklist', steps: 'passo a passo', compare: 'antes x depois', cta: 'chamada final' };
const words = (r) => r.scenes.reduce((n, s) => n + s.narration.split(/\s+/).length, 0);

/** Texto do roteiro para aprovação no Telegram (sem Markdown, para não quebrar com caracteres especiais). */
export function scriptText(r) {
  if (r.kind === 'historia') return storyText(r);
  if (r.kind === 'mascote') return mascotText(r);
  const secs = Math.round(words(r) / 2.6);
  const lines = r.scenes.map((s, i) => {
    const tela = [s.stat, s.heading, ...(s.items || [])].filter(Boolean).join(' | ');
    const img = s.image ? `\n   Imagem (${s.image.source === 'ia' ? 'IA' : 'foto'}): ${s.image.source === 'ia' ? s.image.prompt : s.image.query}` : '';
    return `${i + 1}. [${VIS[s.visual] || s.visual}] ${s.narration}\n   Tela: ${tela}${img}`;
  });
  return `🎬 Roteiro do reel: ${r.title}\n(~${secs}s, ${r.scenes.length} cenas)\n\n${lines.join('\n\n')}\n\nLegenda:\n${r.captionFull}`;
}

/** Dados da marca que o render precisa (logo embutido como data URL). */
export function brandForVideo(brand) {
  const dir = brandDir(brand);
  const b = JSON.parse(fs.readFileSync(path.join(dir, 'brand.json'), 'utf8'));
  const colors = { bg: '#0B0D12', surface: '#181C24', muted: '#8B95A5', light: '#F8FAFC', accent: '#00C2FF', ...(b.colors || {}) };
  const fonts = { display: 'Space Grotesk', body: 'DM Sans', mono: 'IBM Plex Mono', ...(b.fonts || {}) };
  const lf = b.logo?.white && path.join(dir, b.logo.white);
  const logo = lf && fs.existsSync(lf) ? `data:image/png;base64,${fs.readFileSync(lf).toString('base64')}` : null;
  return { name: b.name || brand, handle: b.handle || '', colors, fonts, logo };
}

export const newJobToken = () => crypto.randomBytes(18).toString('base64url');

/** Dispara o workflow do GitHub Actions que renderiza o reel. */
export async function dispatchRender(jobUrl) {
  const { GH_TOKEN, GH_REPO = 'davisnaider06/agente-conteudo', GH_REF = 'main' } = process.env;
  if (!GH_TOKEN) throw new Error('falta GH_TOKEN no servidor (token do GitHub com permissão de Actions)');
  // o GitHub às vezes devolve 500 passageiro no dispatch: tenta de novo (5 s, 20 s, 60 s) antes de desistir
  let res;
  for (const wait of [0, 5000, 20000, 60000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    res = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/render-reel.yml/dispatches`, {
      method: 'POST',
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: GH_REF, inputs: { job_url: jobUrl } }),
    }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok || (res.status && res.status < 500 && res.status !== 429)) break;
    console.error('dispatch do render falhou, tentando de novo:', res.status);
  }
  if (!res.ok) throw new Error(`GitHub Actions recusou (${res.status}): ${(await res.text()).slice(0, 200)}`);
}
