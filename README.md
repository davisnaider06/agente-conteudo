# Agente de Conteúdo (OPUS.NEX + clientes)

O cliente (e o Davi) conversam com o agente pelo **Telegram**. O agente pesquisa, escreve, desenha e revisa o carrossel. Depois manda o rascunho no chat com os botões **Aprovar e postar / Pedir ajuste / Outro tema**. Na aprovação, ele **publica no Instagram** da marca.

## Arquivos
| Arquivo | O que faz |
|---|---|
| `bot.mjs` | Bot do Telegram, aprovação, rotina diária, servidor público das imagens |
| `pipeline.mjs` | Pesquisa na web, roteiro, render, revisão visual e refação (até 3x) |
| `render-carousel.mjs` | Template visual (toques feitos à mão) e exportação em PNG |
| `instagram.mjs` | Publica carrossel e reel, e lê o desempenho dos últimos posts |
| `clients.json` | Uma entrada por cliente: marca, chats do Telegram, conta do Instagram |
| `brands/<marca>/brand.json` | Identidade: cores, fontes, logo, tom, regras |
| `prompts/carousel-style.md` | Guia editorial do carrossel |

## Conversa no Telegram
- Texto livre ou `/post [tema]`: cria um carrossel. Sem tema, o agente escolhe pelo posicionamento e pelo desempenho recente.
- `/desempenho`: mostra os últimos posts com curtidas, comentários, alcance, salvamentos e compartilhamentos.
- Admin: `/clientes` lista as marcas e `/cliente <id>` troca a marca em que está trabalhando. O admin recebe aviso de todo rascunho, aprovação e erro.
- `auto_daily: true` no `clients.json`: o agente gera 1 sugestão por dia no horário `auto_hour` e manda para aprovação.

## Setup
1. `npm install`
2. Copie `.env.example` para `.env` e preencha.
3. **Telegram**: crie o bot no @BotFather e mande `/start` para descobrir o chat id. O seu vai em `ADMIN_CHAT_IDS` e o do cliente em `clients.json`.
4. **Instagram**: cada conta precisa ser **profissional** (Business ou Creator) e estar ligada a uma **Página do Facebook**. Crie um app no Meta for Developers com as permissões `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights` e `pages_show_list`. Gere um token de longa duração e coloque o `ig_user_id` no `clients.json` e o token no `.env`.
5. **Hospedagem**: Render ou Railway com Chrome/Edge disponível para o render (ou Docker com Playwright). `PUBLIC_URL` precisa ser público, porque o Instagram baixa as imagens de lá.
6. `node bot.mjs`

Teste sem Telegram: `node agent.mjs --brand opus "tema"`.
