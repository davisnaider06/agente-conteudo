# Passo a passo de configuração

Todos os valores vão no arquivo `.env` desta pasta. Abra com o Bloco de Notas:

```powershell
notepad C:\Users\davi.snaider\Documents\posts_base_agente\content-agent\.env
```

## 1. Telegram ✅ (token já colocado)
1. Abra o bot no Telegram e mande `/start`. Ele responde com o seu **chat id**.
2. Coloque esse número em `ADMIN_CHAT_IDS=`. Para o sócio também, separe por vírgula: `ADMIN_CHAT_IDS=111,222`.
3. Para um **cliente**: ele manda `/start` para o bot, te passa o número e você coloca em `clients.json`, em `"telegram_chat_ids": ["333"]`, na entrada do cliente.

## 2. Chave do Claude (API)
A assinatura do claude.ai **não** serve para a API. A conta é separada e cobra por uso.
1. Acesse https://console.anthropic.com e crie a conta (pode ser com o mesmo e-mail).
2. **Settings → Billing**: adicione créditos (US$ 5 já dão para muitos testes). Sem crédito, a chave não funciona.
3. **Settings → API Keys → Create Key**. Dê um nome ("agente-conteudo") e copie a chave (começa com `sk-ant-`). Ela só aparece uma vez.
4. Cole no `.env`: `ANTHROPIC_API_KEY=sk-ant-...`
5. Recomendado: em **Settings → Limits**, defina um limite mensal de gasto.

## 3. Instagram (repetir para cada conta: Opus, Insert...)

### 3.1 Deixar a conta pronta (no celular)
1. Instagram → **Configurações → Tipo de conta e ferramentas → Mudar para conta profissional → Empresa**.
2. Crie uma **Página do Facebook** para a marca (se ainda não tiver).
3. Ligue o Instagram à Página: no Facebook, **Página → Configurações → Contas vinculadas → Instagram → Conectar**. Outro caminho: Meta Business Suite → Configurações → Contas do Instagram.

> Conta de cliente: peça para ele te adicionar como **administrador** da Página e do Instagram no Meta Business Suite (Configurações → Pessoas). Assim o seu login gera o token da conta dele.

### 3.2 Criar o app na Meta (só uma vez, serve para todos os clientes)
1. Acesse https://developers.facebook.com → **Meus apps → Criar app**.
2. Escolha o tipo **Empresa** (Business). Nome: "Agente Conteúdo".
3. No painel do app, adicione o produto **Instagram** (API com login do Facebook).

### 3.3 Gerar o token e o ID da conta
1. Abra o **Graph API Explorer**: https://developers.facebook.com/tools/explorer
2. À direita, em **Meta App**, escolha o seu app.
3. Em **Permissions**, adicione:
   `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`, `pages_show_list`, `pages_read_engagement`, `business_management`
4. Clique em **Generate Access Token**, faça login e marque a Página e o Instagram da marca.
5. Clique no ícone **ⓘ** ao lado do token → **Abrir na Ferramenta de Token de Acesso** → **Estender token de acesso**. Copie o token longo.
6. Volte ao Explorer, cole o token longo e rode esta consulta (GET):
   `me/accounts?fields=name,access_token,instagram_business_account`
7. Na resposta, na linha da Página da marca:
   - `instagram_business_account.id` é o **ig_user_id**. Coloque em `clients.json`.
   - `access_token` é o **token da Página** (feito a partir do token longo, não expira). Coloque no `.env` em `IG_TOKEN_OPUS=` (ou `IG_TOKEN_INSERT=`).

### 3.4 Testar
Com o bot rodando, mande `/desempenho` no Telegram. Se aparecer a lista dos últimos posts, a conexão funcionou.

## 4. Colocar no ar (Render), para funcionar 24h sem o seu PC
1. Suba esta pasta num repositório **privado** no GitHub. O `.env` não sobe, porque está no `.gitignore`.
2. Em https://render.com → **New → Blueprint** → escolha o repositório. Ele lê o `render.yaml`.
3. Preencha as variáveis que ele pedir com os mesmos valores do `.env`.
4. Depois do primeiro deploy, copie a URL do serviço (`https://agente-conteudo-xxxx.onrender.com`), coloque em `PUBLIC_URL` e salve.
5. **Desligue o bot do PC** quando o Render estiver no ar. Dois bots com o mesmo token brigam.

Plano: Starter (~US$ 7/mês). O plano grátis "dorme" e o bot para de responder.

## 5. Cadastro automático de clientes (link de convite)
O cliente se cadastra sozinho, sem você mexer no celular dele.

**Configuração única (você):**
1. No app da Meta (developers.facebook.com), adicione o produto **"API do Instagram" → configuração com login do Instagram**.
2. Em **Configurações da API com login do Instagram → Configurar login de empresa**, cadastre o redirect: `<PUBLIC_URL>/ig/callback`. Precisa ser HTTPS público, então só funciona depois do deploy no Render ou com um túnel.
3. Copie o **ID do app do Instagram** e a **chave secreta do app do Instagram** para `IG_APP_ID` e `IG_APP_SECRET` no `.env`.

**Para cada cliente:**
1. No Telegram, mande para o bot: `/convidar Nome da Empresa`. Ele responde com um link.
2. Mande o link para o cliente. Ele faz os 3 passos: entra com o Instagram, abre o bot no Telegram e preenche a marca.
3. Você recebe um aviso no Telegram a cada passo concluído.

**Atenção, aprovação da Meta:** enquanto o app estiver em *modo de desenvolvimento*, só contas adicionadas como **testadoras do Instagram** no app (Funções do app → Testadores do Instagram) conseguem conectar. Para qualquer cliente conectar sem esse passo, o app precisa de **Verificação da Empresa + Análise do App** (App Review) das permissões `instagram_business_basic`, `instagram_business_content_publish` e `instagram_business_manage_insights`. A análise leva de alguns dias a semanas e pede um vídeo mostrando o uso.
