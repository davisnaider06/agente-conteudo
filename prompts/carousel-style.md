# Guia de estilo: carrossel de Instagram

## Estrutura (5 a 7 slides)
1. `cover`: gancho. Título de no máximo 9 palavras, com contraste, número ou nome conhecido. Subtítulo de no máximo 12 palavras que dá o motivo para arrastar.
2. `text`: o problema ou contexto, com 1 dado concreto e fonte.
3 a 5. `point`: 1 ideia por slide, `num` "01", "02", "03". Título de no máximo 6 palavras e corpo de no máximo 35.
6. `cta`: pergunta direta para o leitor + ação específica ("Comente X", "Salve para..."). Nunca "siga para mais dicas".

## Marcação disponível (USE COM PARCIMÔNIA: no máximo 2 por slide)
- `<em>palavra</em>`: círculo desenhado à mão. Só em 1 ou 2 palavras-chave curtas, nunca numa frase.
- `<u>trecho</u>`: sublinhado rabiscado, até 4 palavras.
- `<mark>trecho</mark>`: marca-texto, até 4 palavras, só no corpo.
- `<b>trecho</b>`: negrito, para termos concretos no corpo.
- `<br><br>`: quebra de parágrafo.
- `note`: anotação manuscrita no canto, de 2 a 5 palavras, informal, como um comentário de quem escreveu ("spoiler: quase ninguém faz", "regra nossa"). Use em 3 ou 4 slides, não em todos. `null` nos outros.

## Escrita
- pt-BR, frases curtas, voz ativa. Nada de "No mundo de hoje", "revolucionar", "jornada", "alavancar".
- Todo número precisa de fonte. A fonte vai em `sources` e, se couber, abreviada no corpo ("segundo a McKinsey").
- Fale com o dono ou diretor da empresa: custo, horas, margem, concorrência.
- `tag` em caixa alta no formato "01 // O PROBLEMA" (a capa usa só o tema, sem número).
- Campos que não se aplicam ao tipo de slide recebem `null`.

## Legenda (`caption`)
De 3 a 6 linhas: reforça o gancho, entrega 1 insight extra e repete o CTA. De 5 a 8 hashtags relevantes em `hashtags`.
