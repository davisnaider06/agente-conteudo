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
import { storyShotSecs, falEstimate } from './falcost.mjs';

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
13. CTA final: "Comenta PALAVRA que eu te mando <algo concreto: a lista com os links, o prompt, o passo a passo>". PALAVRA curta, em caixa alta, ligada ao tema. Nunca "siga para mais dicas".

JEITO DE ESCREVER APROVADO PELO CLIENTE (siga sempre):
- Abra com uma PERGUNTA ou SITUAÇÃO que o público reconhece, nunca com afirmação seca ("Já imaginou mandar um áudio de WhatsApp e receber de volta um filme da sua marca?", "Você sabia que dá pra transformar um áudio num filme animado sem gravar uma cena sequer?").
- Fala de gente, não slogan: nada de frase de efeito tipo "Não foi mágica: tem método". Prefira "Parece mágica, mas tem um método por trás."
- Reconheça a objeção ANTES de rebater: "Se você pensou 'ah, mas IA deixa tudo com cara de robô'... eu entendo a desconfiança. Por isso cada vídeo passa por diretor, roteirista e edição de cinema."
- Dor concreta do que o cliente EVITA: "sem set de filmagem, sem equipe, sem dor de cabeça".
- Detalhes humanos e específicos: "do jeito que vier, às vezes até meio bagunçada, com 42 segundos de áudio"; "o episódio dois já sai bem mais rápido, e com o mesmo jeitinho".
- Antes do CTA, o desejo do público: "Sabe aquele vídeo que você vê por aí e pensa 'queria ter um desses'? Dá pra ter o seu." CTA: "Quer ver como fica? Comenta FILME que eu te mando exemplos no direct."`;

// pesquisa rápida antes do roteiro: fatos concretos (nomes, números, passos) com fonte. Haiku + até 3 buscas, ~US$ 0,03.
const FACTS_MODEL = process.env.FACTS_MODEL || 'claude-haiku-5-5';
async function researchFacts(api, brandJson, theme) {
  if (process.env.REEL_RESEARCH === 'off') return '';
  try {
    const messages = [{ role: 'user', content:
      `Você pesquisa fatos para um roteiro de reel de Instagram desta marca:\n${brandJson}\n\n` +
      (theme ? `TEMA: "${theme}"` : 'Escolha UM tema atual e forte no nicho da marca e diga qual é na primeira linha.') +
      `\n\nO público NÃO é técnico (donos de negócio, criadores, social medias): busque fatos de resultado e casos reais (perfis que cresceram, tempo economizado, como a IA está sendo usada em conteúdo e vendas), nada de repositórios ou código. Pesquise na web (no máximo 3 buscas) e entregue SÓ uma lista de 6 a 12 fatos curtos e verificados, cada um com: nome real (ferramenta, repo, empresa, pessoa), ` +
      `número concreto (preço, estrelas, %, tempo, data) e, quando houver, um passo prático. PRIORIZE casos e números do BRASIL, com valores em R$ (o público é brasileiro); caso estrangeiro só se for muito famoso, e converta o valor para R$. Termine com 1 linha "ÂNGULO:" sugerindo o gancho mais forte. Nada inventado; pt-BR.` }];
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
  const minWords = Math.round(maxWords * 0.87); // padrão 57 a 63 s (~2,45 palavras/s na voz + 1 s de CTA)
  const trim = async (x) => {
    if (narrWords(x) < minWords) {
      try {
        const m = await api.parse({ model: MODEL, max_tokens: 16000, output_config: { effort: 'medium', format: zodOutputFormat(schema) },
          messages: [{ role: 'user', content: `Este roteiro de reel tem ${narrWords(x)} palavras de narração e o vídeo precisa ter 1 minuto: entre ${minWords} e ${maxWords} palavras. Alongue até ~${Math.round((minWords + maxWords) / 2)} palavras com conteúdo de verdade (destrinche o como, um exemplo concreto, um re-gancho), sem enrolação, mantendo gancho, virada e CTA e as frases boas. Pode acrescentar cenas. Mesmo formato JSON.\n\n${JSON.stringify(x)}` }] });
        check(m, `${label} (alongar)`);
        return m.parsed_output && narrWords(m.parsed_output) > narrWords(x) ? m.parsed_output : x;
      } catch (e) { console.error('alongar falhou:', e.message); return x; }
    }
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

const GUIDE = `Você escreve roteiros de REELS (vídeo vertical de 57 a 63 segundos, padrão fixo de 1 minuto) em pt-BR.
O vídeo é motion graphics de interface (cards, chat, listas, números) com narração em voz sintética e legenda palavra por palavra.

ESTRUTURA: 12 a 14 cenas curtas (ritmo rápido, a tela muda a cada 3 a 5 segundos). Cada cena tem uma narração de 8 a 14 palavras (o total do vídeo deve somar 135 a 150 palavras: vídeo de 57 a 63 s; nunca menos de 130 nem mais de 155).
NADA de lista genérica de dicas: o vídeo conta UM resultado concreto (quem, quanto, em quanto tempo) e destrincha como chegou nele. Varie a sequência de telas entre vídeos (não repita sempre gancho, número, chat, checklist na mesma ordem); escolha a ordem que conta melhor essa história.

COPIE UM DESTES MOLDES das referências virais quase frase por frase (mesma ordem de ideias, mesmo tamanho de frase, mesmos conectivos), trocando só o assunto pelo da marca:
MOLDE "novidade com prova" (ref. DfXS1yMOFEj, 37 s): 1) "Agora o Claude consegue prever se o seu vídeo vai viralizar ou não antes mesmo de você publicar." 2) "O nome desse recurso é Virality Predictor." 3) "Ele fica dentro do Higgsfield e se conecta diretamente com o Claude." 4) "Você sobe um vídeo e ele prevê, de segundo a segundo, como o cérebro humano vai reagir." 5) "E pra você que acha que é bobeira, esse recurso foi treinado com mais de mil horas de exames cerebrais." 6) "Pra testar, eu subi 5 vídeos meus e ele me deu uma nota de 0 a 100 do quão viral era cada um." 7) "Além disso, ele gera um gráfico prevendo a retenção, mostrando exatamente em qual ponto as pessoas perdem o interesse." 8) "E se você quer testar, é só comentar a palavra VIRAL que eu te envio o link na DM."
MOLDE "resultado em 1ª pessoa" (ref. DfR1NJ2pBKp, 29 s): 1) "O Claude me fez viralizar em uma semana!" 2) "Isso porque eu ensinei ele a fazer engenharia reversa de vídeo viral." 3) "Eu mando o vídeo que bombou e ele desmonta tudo: o gancho, o ritmo, as cores e os cortes." 4) "Aí ele monta um vídeo novo nesse estilo, com o meu texto e a minha marca." 5) "E olha isso! O estilo fica salvo, então o próximo vídeo já sai pronto." 6) "Ou seja, eu parei de ficar olhando o viral dos outros e comecei a postar o meu." 7) "Comenta VIRAL e me segue que eu te mando a skill."
Regras dos moldes: UMA linha de raciocínio do começo ao fim (cada frase responde à anterior: "isso porque", "aí", "e olha isso", "ou seja"); quebra de objeção com um número ou nome REAL (do cadastro da marca ou da pesquisa; nunca inventado); prova pessoal concreta; o que aparece na tela em cada cena é a TRADUÇÃO LITERAL da frase falada (quem só vê a tela, sem som, entende a frase). Fatos e valores do Brasil, em R$.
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


// roteiro pronto (aprovado pelo cliente/admin): a IA só preenche o visual; a fala de cada cena fica EXATAMENTE a dada
function fixedBlock(fixed) {
  return `\n\nROTEIRO PRONTO, APROVADO PELO CLIENTE. Gere EXATAMENTE ${fixed.length} cenas, na mesma ordem. A narração de cada cena é o texto abaixo, PALAVRA POR PALAVRA (não reescreva, não corte, não junte). O visual de cada cena segue a descrição dada (traduza para os campos de tela/objeto/imagem):\n` +
    fixed.map((f, i) => `${i + 1}. FALA: "${f.text}"${f.visual ? `\n   VISUAL: ${f.visual}` : ''}`).join('\n');
}
function applyFixed(list, fixed, key = 'narration') {
  if (!fixed?.length) return list;
  const out = fixed.map((f, i) => ({ ...(list[Math.min(i, list.length - 1)] || {}), [key]: f.text }));
  return out;
}

export async function generateReelScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, fixed = null }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  fixed = fixed || previous?.fixed || null;
  const facts = previous || fixed ? (previous?.facts || '') : await researchFacts(api, brandJson, theme);
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(Reel) },
    messages: [{ role: 'user', content:
      `${GUIDE.replace('{{COPY}}', COPY)}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, scenes: previous.scenes, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') + (fixed ? fixedBlock(fixed) : factsBlock(facts) + viralBlock(clientId)) }],
  });
  check(msg, 'roteiro do reel');
  if (!msg.parsed_output) throw new Error('roteiro do reel: saída não validou no schema');
  const r = previous || fixed ? msg.parsed_output : await retentionPass(api, Reel, msg.parsed_output, 'roteiro do reel', 155);
  if (fixed) { r.scenes = applyFixed(r.scenes, fixed); r.scenes[r.scenes.length - 1].visual = 'cta'; }
  const id = `${brand}-reel-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, facts, fixed, id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "história 3D": curta de animação estilo Pixar (referência: vídeos da Insert) ----------
const Character = z.object({
  name: z.string(),
  look: z.string(),
  voice: z.enum(['homem_jovem', 'homem_adulto', 'homem_idoso', 'mulher_jovem', 'mulher_adulta', 'mulher_idosa', 'crianca']),
  voice_en: z.string(),
});
const Shot = z.object({
  type: z.enum(['fala', 'reacao', 'detalhe', 'cartela']),
  speaker: z.string(),
  line: z.string(),
  characters: z.array(z.string()),
  image_prompt: z.string(),
  animate: z.boolean(),
  motion: z.string(),
  light: z.enum(['normal', 'quente', 'frio', 'vermelho', 'verde']),
  on_screen: z.string(),
});
const Story = z.object({
  molde: z.enum(['volta_por_cima', 'gentileza_volta', 'anos_depois']),
  logline: z.string(),
  arc: z.string(),
  callback: z.string(),
  title: z.string(),
  characters: z.array(Character),
  shots: z.array(Shot),
  caption: z.string(),
  hashtags: z.array(z.string()),
});

// Moldes copiados das referências (DfWYqKQNO43, DgAIpdDur7B, Deu0_T2BFZS): fala por fala, só trocando a situação pela marca.
// Valem para TODOS os clientes. Ficha completa: Doc "Moldes das referências" (claude.ai/artifact/G8qfFXNfXHndQNhTCsghCA).
const STORY_MOLDES = {
  volta_por_cima: `MOLDE "VOLTA POR CIMA" (ref. 78 s, 28 cortes, 37 falas de ~5 palavras). Protagonista desacreditado por alguém próximo, um mentor ajuda, prova com número, quem duvidou se rende.
 1. Choque (0-2 s): protagonista descobre a perda. Ex. ref.: "E meu computador?" (mesa vazia)
 2. O culpado (2-5 s): "Eu vendi." / "Você fez o quê?" (pai com o dinheiro na mão; close do protagonista)
 3. A FRASE DE QUEM DUVIDA (5-14 s): "Deixa esses gráficos. Isso não te dá futuro." / "Esse computador era tudo pra mim!" / "Um dia você me agradece." (closes alternados; quem duvida sai)
 4. Mentor por chamada de vídeo (14-27 s): "Por que essa cara?" / protagonista repete a frase de quem duvida / "E você acredita?" / "Então abre a porta." (protagonista no chão com o celular; mentor na tela do celular)
 5. A ajuda chega (27-36 s): entrega, reação de euforia, a ferramenta montada.
 6. Ponto mais baixo (36-50 s): primeira tentativa dá errado, NÚMERO NEGATIVO na tela, luz vermelha, "E se eu perder tudo?" / "Confia em mim."
 7. Virada (50-56 s): NÚMERO POSITIVO grande na tela, luz verde, grito de vitória, "Eu disse!"
 8. Quem duvidou volta (56-68 s): "Que gritos são esses?" / o protagonista DEVOLVE A FRASE ("com esses gráficos que não tinham futuro") / quem duvidou pede para aprender, olhos brilhando.
 9. CTA do personagem (68-78 s): o mentor de corpo inteiro aponta para a câmera e oferece o produto da marca ("Quer um vídeo assim pra contar a sua história? Comenta VÍDEO que a gente faz").`,
  gentileza_volta: `MOLDE "GENTILEZA VOLTA" (ref. 25 s, 14 cortes, 12 falas de ~5 palavras). Alguém abre mão do que conquistou para ajudar um estranho; o estranho era a pessoa certa.
 1. Conquista (0-2 s): "Consegui!" (protagonista com o último item na mão)
 2. Esbarrão (2-4 s): "Senhor, me desculpa!" (o item cai)
 3. A dor do estranho (4-10 s): "Esgotou antes de eu entrar." / "Meu neto tá no hospital." / "Ele espera isso há anos." (close chorando; detalhe do objeto)
 4. Dilema (10-13 s): o protagonista olha o celular (mensagem que mostra o quanto ele queria aquilo) e hesita, sem fala.
 5. Gesto (13-15 s): "Fica pra ele." / "Deus te abençoe, filho."
 6. Revelação (15-20 s): alguém importante aparece: "Aquele era o meu pai." / "E o neto no hospital é o meu filho."
 7. Recompensa (20-25 s): "Gente como você é rara." / "Quer conhecer ele?" / fala final emocionante de quem foi ajudado.`,
  anos_depois: `MOLDE "ANOS DEPOIS" (ref. 69 s, 36 cortes). Os amigos zoam o protagonista que fica trabalhando; anos depois ele volta por cima e devolve a frase.
 1. Convite (0-5 s): "Bora que hoje tem festa." / "Hoje não dá, tenho que terminar uma coisa."
 2. A FRASE DE QUEM DUVIDA (5-25 s): cada amigo em close zoando ("Vai vender o quê, pastel?" / "Isso não é futuro." / "Depois não chora, empresário."), um mostra no celular o que ele está perdendo; saem rindo.
 3. Esforço (25-41 s): protagonista sozinho de madrugada, cansaço, insiste, clica em publicar, notificações de venda/resultado, sorriso. Ele fala sozinho, baixinho ("Só mais um vídeo hoje.", "Vai, publica logo isso."); no máximo 2 cortes SEM fala (detalhe das notificações).
 4. Cartela "ANOS DEPOIS" (41-44 s): tela preta (type "cartela", on_screen "ANOS DEPOIS").
 5. Inversão (44-57 s): os amigos sem dinheiro ("Dá pra rachar em três?"), o protagonista chega por cima, alguém pede ajuda, e ele DEVOLVE A FRASE ("Isso aí não é futuro não, mano.").
 6. Fecho: ele sorri de óculos escuros; a marca entra no CTA da legenda.`,
};

const STORY_GUIDE = `Você escreve roteiros de REELS de HISTÓRIA ANIMADA no estilo curta da Pixar, vídeo vertical em pt-BR.
Você NÃO inventa estrutura: copia o MOLDE abaixo beat por beat (mesma ordem, mesmo ritmo, mesmo tipo de fala, mesmos tipos de plano), trocando só a situação, os personagens, os objetos e o CTA para o universo da marca.

{{MOLDE}}

REGRAS DAS REFERÊNCIAS (iguais nos 3 vídeos virais):
- NENHUM narrador. É 100% diálogo entre os personagens, que falam ENTRE SI, nunca para a câmera (só o CTA final pode olhar para a câmera).
- Falas CURTAS e cheias: 5 a 8 palavras (média 7), que podem ser duas frases curtas do MESMO personagem ("Eu vendi. Isso não te dá futuro."). Coloquial do Brasil. Nunca discurso, nunca lista, nunca "primeiro/segundo". Motivo: cada fala vira um clipe de 4 s pago inteiro; fala de 2 ou 3 palavras desperdiça metade do clipe.
- Um corte a cada 3 a 4 segundos. Cada fala é um corte de QUEM FALA (close, ou over the shoulder com quem ouve reagindo no fundo). A reação de quem ouve vai no motion do próprio corte de fala ("while Ana speaks, Joao's face drops behind her"). Cortes só de REAÇÃO ou DETALHE (sem fala): no MÁXIMO 2 no vídeo todo, só onde o molde pede silêncio.
- callback: a frase de quem duvida (ou a frase-chave) aparece no começo e VOLTA no fim virada contra quem disse. Escreva essa frase em "callback" e use-a 2 vezes nas falas.
- Números e textos que aparecem numa tela (views, saldo, notificação) vão em on_screen (ex.: "-1.800", "+400 mil views", "Pedido #312") e NÃO no image_prompt. A tela na imagem fica sem texto legível.
- Luz conta a emoção: light "vermelho" no ponto mais baixo, "verde" na virada, "frio" na tristeza, "quente" no aconchego.
- Mentor ou amigo distante aparece numa chamada de vídeo (o rosto dentro da tela do celular, celular apoiado ou na mão do protagonista).
- Quem não leu o roteiro e assistir só as cenas tem que entender a história.

PERSONAGENS: 2 a 4. name curto (nome brasileiro). look EM INGLÊS, bem específico e fixo (idade, pele, cabelo, rosto, roupa, um detalhe marcante). voice: tipo de voz. voice_en EM INGLÊS: a mesma descrição de voz que vai em todos os clipes (ex.: "deep raspy voice of a 60-year-old Brazilian man, slow and stern").

CENAS (shots): {{SHOTS}}
- type: "fala" (alguém fala), "reacao" (rosto reagindo, sem fala), "detalhe" (objeto/tela/mão, sem fala) ou "cartela" (tela preta com texto, ex.: "ANOS DEPOIS").
- speaker e line: em "fala", o name de quem fala e a fala (5 a 8 palavras). Nos outros tipos, speaker "" e line "".
- characters: names que aparecem na imagem (quem fala aparece de frente, rosto visível).
- image_prompt EM INGLÊS (20 a 45 palavras): o PRIMEIRO QUADRO: enquadramento (extreme close-up, close-up, medium shot, over the shoulder, wide shot, insert shot of...), pose, EMOÇÃO EXATA do rosto (shocked jaw drop, furious frown, teary eyes, smug smirk, eyes sparkling), cenário e luz. NÃO descreva a aparência dos personagens (é adicionada automaticamente). Sem texto escrito, sem marcas reais. Em "cartela": "".
- animate: true (false só em "cartela").
- motion EM INGLÊS (10 a 25 palavras): a atuação durante o clipe e a câmera (push in, handheld, rack focus, low angle). Uma ação.
- light e on_screen conforme as regras ("" quando não tem texto).
- Última cena: o CTA do molde, adaptado ao produto da marca (ex.: produtora de vídeo: "Quer um vídeo assim pra contar a sua história? Comenta VÍDEO que a gente faz."). A palavra do comentário em MAIÚSCULAS.

LEGENDA (caption): 3 a 5 linhas que reforçam a emoção da história e o CTA. hashtags: 5 a 8.`;

// duração estimada de cada corte: falcost.mjs (mesma regra do render: o clipe é cortado no fim da fala)
export { storyShotSecs };
const storySecs = (x) => Math.round(x.shots.reduce((a, sh) => a + storyShotSecs(sh), 0));

export async function generateStoryScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, short = false, molde = '' }) {
  const moldes = molde && STORY_MOLDES[molde] ? STORY_MOLDES[molde]
    : `ESCOLHA o molde que melhor conta o tema (campo molde) e siga SÓ ele:\n\n${Object.values(STORY_MOLDES).join('\n\n')}`;
  const guide = STORY_GUIDE.replace('{{MOLDE}}', moldes).replace('{{SHOTS}}', short
    ? 'VERSÃO CURTA DE TESTE: 6 cortes (15 a 20 s) com os beats principais do molde.'
    : 'PADRÃO FIXO: o vídeo tem entre 57 e 63 segundos, qualquer molde. Isso dá 15 a 17 cortes. Os tempos do molde são da referência: comprima (junte falas seguidas do mesmo personagem num corte só) ou, no molde curto, estique com mais troca de falas nos beats do meio, sem perder nenhum beat nem o callback. Conte: cada fala dura (palavras / 2,8 + 0,8) s, reação e detalhe 2 s, cartela 2,4 s; some antes de responder.');
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  const ask = async (content) => {
    const m = await api.parse({ model: MODEL, max_tokens: 20000, output_config: { effort: 'high', format: zodOutputFormat(Story) }, messages: [{ role: 'user', content }] });
    check(m, 'roteiro da história');
    if (!m.parsed_output) throw new Error('roteiro da história: saída não validou no schema');
    return m.parsed_output;
  };
  let r = await ask(`${guide}\n\nMARCA:\n${brandJson}\n\n` +
    (previous
      ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ molde: previous.molde, title: previous.title, characters: previous.characters, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
      : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UMA história forte que conecte com o público da marca.'));
  // padrão de 1 minuto (57 a 63 s) em todos os moldes; fora disso, pede a MESMA história ajustada (nunca esticar clipe:
  // o Veo enche o silêncio e a fala sai fora de sincronia). No render, a sobra do clipe já pago completa até 57 s.
  const [lo, hi] = short ? [0, 99] : [57, 63];
  for (let k = 0; k < 2 && (storySecs(r) < lo || storySecs(r) > hi); k++) {
    try {
      const t = storySecs(r);
      const r2 = await ask(`${guide}\n\nMARCA:\n${brandJson}\n\nROTEIRO ATUAL:\n${JSON.stringify(r)}\n\nEle dá ${t} segundos e o padrão é entre ${lo} e ${hi}. ${t < lo ? 'Reescreva a MESMA história com mais troca de falas nos beats do meio (falas de 5 a 8 palavras), sem enrolar.' : 'Reescreva a MESMA história mais enxuta: junte falas seguidas do mesmo personagem, corte reações/detalhes e falas que não mudam a história; mantenha todos os beats e o callback.'}`);
      if (Math.abs(storySecs(r2) - 60) < Math.abs(t - 60)) r = r2;
    } catch (e) { console.error('ajustar duração da história:', e.message); break; }
  }
  const cap = short ? 8 : 20; // custo: ~US$ 0,24 por corte de fala (clipe 4 s com som + imagem)
  r.shots = r.shots.slice(0, cap);
  r.shots.forEach((sh) => { sh.animate = sh.type !== 'cartela'; if (sh.type !== 'fala') { sh.speaker = ''; sh.line = ''; } });
  const id = `${brand}-hist-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, kind: 'historia', short, scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, seconds: storySecs(r), costUsd: Number(api.ctx.spent.toFixed(4)) };
}

// ---------- tipo "mascote 3D": mascote de massinha da marca + narração + título no topo + widgets ----------
const Overlay = z.object({
  type: z.enum(['nenhum', 'contador', 'barras', 'camadas', 'celular', 'cta', 'estrelas', 'repo', 'mais', 'grafico', 'bonecos', 'notificacao', 'conversa', 'recibo', 'ranking', 'placa', 'selo', 'checklist', 'medidor']),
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

const MASCOT_GUIDE = `Você escreve roteiros de REELS no formato "mascote 3D" (vídeo vertical de 57 a 63 segundos, padrão fixo de 1 minuto, pt-BR): um mascote de brinquedo 3D (bloco laranja impresso em 3D) vive uma mini-história que explica UMA ideia, com narração em primeira pessoa ("eu"), título fixo numa etiqueta no topo e legenda palavra por palavra.

Você NÃO inventa estrutura: copia UM dos 2 MOLDES das referências virais fala por fala, trocando só o assunto pelo da marca.

MOLDE "resultado" (ref. DfR1NJ2pBKp, 29 s, ~75 palavras, look "oficina"). Texto original para copiar o RITMO:
 1. [VIRALIZEI EM 1 SEMANA] "O Claude me fez viralizar em uma semana!" (contador subindo)
 2. [ENGENHARIA REVERSA] "Isso porque eu ensinei ele a fazer engenharia reversa de vídeo viral."
 3. [DESMONTA TUDO] "Eu mando o vídeo que bombou e ele desmonta tudo: o gancho, o ritmo, as cores e os cortes." (celular; depois camadas GANCHO/RITMO/CORES/CORTES, uma por palavra)
 4. [VÍDEO NOVO] "Aí ele monta um vídeo novo nesse estilo, com o meu texto e a minha marca." (celular)
 5. [ESTILO SALVO] "E olha isso! O estilo fica salvo, então o próximo vídeo já sai pronto."
 6. [AGORA É O SEU] "Ou seja, eu parei de ficar olhando o viral dos outros e comecei a postar o meu." (contador)
 7. [COMENTA VIRAL + SEGUE] "Comenta VIRAL e me segue que eu te mando a skill." (cta)
 Cada beat vira 2 a 3 cenas (a mesma etiqueta repete nas cenas do mesmo beat): o problema e a prova ganham detalhe concreto (o quê, como, um exemplo). 14 a 16 cenas, 8 a 11 palavras cada, 135 a 150 palavras no total (1 minuto).

MOLDE "ranking" (ref. DfxCR6wBHIP, 45 s, ~115 palavras, look "arcade"). Texto original:
 1. [os 5 *plugins*] "Esses são os cinco plugins que você precisa instalar no Claude Code."
 2. Para cada item, do 5º ao 1º, 3 cenas na MESMA fórmula: [5 · *nome*] "Em quinto, NOME. É oficial." (overlay ranking: value "5", items [NOME, prova social curta]) -> [frase do benefício com *palavra*] "Ele lê o seu projeto e recomenda os hooks, as skills e os MCPs certos." -> benefício concreto em 1 frase.
 3. A prova social cresce até o 1º ("mais de 100 mil", "mais de 300 mil") e o 1º tem o benefício mais forte ("Ele vira um time de devs").
 4. [comenta *ARSENAL*] "Curte esse vídeo e comenta ARSENAL que eu te mando os 5 com o comando no direct." (cta)
 15 a 17 cenas, 135 a 150 palavras no total (1 minuto). Prova social só com fato verdadeiro da marca ou do item (nunca invente número; sem fato, use "é o mais usado", "é oficial").

Escolha o molde pelo tema: ranking quando o tema é lista de ferramentas/estilos/opções; resultado para todo o resto.
Cada cena continua a frase da anterior: lida em sequência, a narração é UMA fala corrida.

{{COPY}}

CAMPOS DE CADA CENA:
- title: etiqueta do topo, 2 a 4 palavras (ex.: "VIRALIZEI EM 1 SEMANA", "5 · claude-code-setup"). No look "arcade" escreva em minúsculas e marque UMA palavra com asteriscos para destacar em itálico colorido (ex.: "os 5 *plugins*", "corta a *enrolação*"); no "oficina" use CAIXA ALTA sem asteriscos.
- narration: 5 a 9 palavras, fala corrida em primeira pessoa que CONTINUA a frase da cena anterior, com informação concreta (nome, número ou passo).
- image_prompt EM INGLÊS (20 a 40 palavras): a TRADUÇÃO VISUAL LITERAL da narração DESTA cena, SIMPLES de entender em 1 segundo: o mascote + UM objeto grande que É a palavra principal da fala (se fala de "4 clientes", 4 bonequinhos-cliente de brinquedo na frente dele; se fala de "vídeo de 30 segundos", um celular gigante com um relógio marcando 30). Se a ideia for abstrata, mostre um objeto concreto que a represente (claquete, celular, pilha de blocos, estante). PROIBIDO texto, letras, números ou placas escritas na imagem: a IA de imagem escreve errado (saiu "METODOLOGÁ"); toda palavra e número entra por cima do vídeo, escrito certo pela camada de texto. Quem assistir sem som precisa entender o que está sendo dito. Ex.: narração "postei 30 vídeos em 30 dias" -> "the mascot pinning 30 tiny glowing phone screens onto a giant wall calendar"; narração "o Claude escreveu o roteiro" -> "the mascot reading a long paper script that prints out of a friendly orange computer". Proibido objeto aleatório ou decorativo que não tenha a ver com a frase. SEMPRE dentro do MESMO cenário (set), mudando só o ENQUADRAMENTO e os objetos: varie entre wide shot, close-up of the mascot's face, low angle, over-the-shoulder, top-down. O mascote ("the mascot") fazendo algo concreto com OBJETOS 3D GRANDES de brinquedo que mostram a ideia (giant smartphone with play button, filing cabinet drawers, shelves with colorful cards, big yellow labels, gauges, gears, numbered arcade tiles). Pode ter texto CURTO dentro do mundo 3D quando ajudar (no máximo 2 palavras em CAIXA ALTA entre aspas, ex.: big yellow drawer label reading "HOOKS"). NÃO descreva a aparência do mascote. Sem marcas reais.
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
  - placa: placa 3D grande com a palavra-chave da fala, value = 1 a 2 palavras em CAIXA ALTA (ex.: "ROTEIRO", "30 SEGUNDOS"), items = []. É o coringa: use quando nenhum outro objeto ilustra a frase.
  - selo: selo redondo carimbado, value = 1 palavra curta (ex.: "OFICIAL", "GRÁTIS", "APROVADO")
  - checklist: quadro com itens sendo marcados, items = 2 a 4 itens curtos (ex.: ["ROTEIRO","VOZ","EDIÇÃO"])
  - medidor: medidor que enche ou esvazia, value = número de 0 a 100 (ex.: "15"), items = [rótulo curto, ex.: "CUSTO"]
  - ranking: a posição do item no molde ranking: value = "5" (ou 4, 3, 2, 1), items = [nome do item, prova social curta ou ""]
  - nenhum: value "" e items []
  cue: UMA palavra exata da narração da cena em que o elemento deve aparecer (ex.: o número ou o nome falado); "" para aparecer no começo.
  Como nas referências, TODA cena tem UM objeto que ilustra a frase (nunca o mascote sozinho parado): escolha o overlay que MOSTRA a palavra principal da narração e varie os tipos entre cenas (placa é o coringa). O cue é a palavra em que o objeto entra. "nenhum" só em no máximo 1 cena. O último é sempre cta.

MASCOTE (mascot): o boneco é FIXO (um bonequinho laranja de blocos impresso em 3D, olhinhos pretos, bracinhos e quatro perninhas quadradas); nos image_prompt chame só de "the mascot" e não descreva a aparência.
{{MASCOT}}
set EM INGLÊS (20 a 35 palavras): UM cenário 3D de brinquedo para o vídeo inteiro (como um set de filmagem), com luz e cores marcantes. Ex. oficina: "cozy toy workshop with pegboard full of tools, warm desk lamps, colorful paint cans on shelves, wooden floor, purple night window". Ex. arcade: "retro arcade room with glowing numbered tiles on the walls, neon cyan and magenta trim, dark teal panels, grid floor".
look: "oficina" (luz quente, etiqueta branca, legenda uma palavra por vez) ou "arcade" (neon, etiqueta de papel com fita, legenda em recortes de revista). Use "oficina" (o que o cliente aprovou); "arcade" só para ranking de ferramentas. O set é um CANTO aconchegante e próximo (bancada, parede com prateleiras, mesa), não um estúdio grande.
palette: paleta do vídeo (mesmas opções: neon_roxo, por_do_sol, verde_menta, vermelho_forte, creme_laranja, preto_amarelo, rosa_choque, oceano_profundo, terra_quente, branco_minimal, vinho_dourado, lima_eletrico).
cta_word: a palavra do CTA em caixa alta.
LEGENDA (caption): 3 a 5 linhas com o gancho e o CTA. hashtags: 5 a 8.`;

export async function generateMascotScript({ brand, clientId = brand, theme = '', feedback, previous, onBudgetAlert, mascot = null, fixed = null }) {
  const api = makeApi(clientId, onBudgetAlert);
  const brandJson = fs.readFileSync(path.join(brandDir(brand), 'brand.json'), 'utf8');
  fixed = fixed || previous?.fixed || null;
  const facts = previous || fixed ? (previous?.facts || '') : await researchFacts(api, brandJson, theme);
  const guide = MASCOT_GUIDE.replace('{{COPY}}', COPY).replace('{{MASCOT}}', mascot ? `ESTE É O MASCOTE FIXO DA MARCA, repita exatamente esta descrição em "mascot": ${mascot}` : 'Em "mascot" escreva apenas: orange blocky 3D-printed toy mascot.');
  const msg = await api.parse({
    model: MODEL, max_tokens: 16000, output_config: { effort: 'high', format: zodOutputFormat(MascotReel) },
    messages: [{ role: 'user', content:
      `${guide}\n\nMARCA:\n${brandJson}\n\n` +
      (previous
        ? `ROTEIRO ANTERIOR:\n${JSON.stringify({ title: previous.title, shots: previous.shots, caption: previous.caption })}\n\nO CLIENTE PEDIU ESTE AJUSTE (aplique e mantenha o resto):\n${feedback}`
        : theme ? `TEMA PEDIDO: "${theme}"` : 'Escolha UM tema forte dentro do posicionamento da marca.') + (fixed ? fixedBlock(fixed) : factsBlock(facts) + viralBlock(clientId)) }],
  });
  check(msg, 'roteiro do mascote');
  if (!msg.parsed_output) throw new Error('roteiro do mascote: saída não validou no schema');
  const rk = msg.parsed_output.look === 'arcade';
  const r = previous || fixed ? msg.parsed_output : await retentionPass(api, MascotReel, msg.parsed_output, 'roteiro do mascote', 155);
  if (mascot) r.mascot = mascot;
  if (fixed) { r.shots = applyFixed(r.shots, fixed); r.shots[r.shots.length - 1].overlay = { ...r.shots[r.shots.length - 1].overlay, type: 'cta' }; }
  else r.shots = r.shots.slice(0, 17); // 1 minuto: 14 a 17 cenas
  const id = `${brand}-masc-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}`;
  const captionFull = `${r.caption}\n\n${r.hashtags.map((h) => (h.startsWith('#') ? h : '#' + h)).join(' ')}`;
  return { ...r, facts, fixed, kind: 'mascote', scenes: [], id, brand, theme: previous?.theme ?? theme, captionFull, costUsd: Number(api.ctx.spent.toFixed(4)) };
}

function mascotText(r) {
  const nw = r.shots.reduce((k, s) => k + s.narration.split(/\s+/).length, 0);
  const lines = r.shots.map((s, i) => `${i + 1}. [${s.title}] ${s.narration}${s.overlay?.type && s.overlay.type !== 'nenhum' ? ` (${s.overlay.type}${s.overlay.value ? ': ' + s.overlay.value : ''})` : ''}`);
  return `🎬 Reel mascote 3D: ${r.title}\n(~${Math.round(nw / 2.45 + 1)}s, ${r.shots.length} cenas animadas, fal ~US$ ${falEstimate('mascote', r).usd.toFixed(2)})\nMascote: ${r.mascot}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
}

function storyText(r) {
  const cast = r.characters.map((c) => `${c.name} (${c.voice.replace('_', ' ')})`).join(', ');
  const tag = { reacao: '(reação)', detalhe: '(detalhe)', cartela: '(cartela)' };
  const lines = r.shots.map((s, i) => `${i + 1}. ${s.type === 'fala' || !s.type ? `${s.speaker}: ${s.line}` : `${tag[s.type] || ''} ${s.on_screen || s.image_prompt.split(',')[0]}`}${s.type === 'fala' && s.on_screen ? ` [tela: ${s.on_screen}]` : ''}`);
  return `🎬 História animada: ${r.title}\nMolde: ${r.molde || '-'} | ~${r.seconds || '?'}s, ${r.shots.length} cortes, fal ~US$ ${falEstimate('historia', r).usd.toFixed(2)}\nPersonagens: ${cast}\n\n${lines.join('\n')}\n\nLegenda:\n${r.captionFull}`;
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
