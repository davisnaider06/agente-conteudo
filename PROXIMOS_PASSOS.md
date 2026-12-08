# Onde paramos (08/12/2026)

## Pronto
- Servidor: https://agente-conteudo.onrender.com (Render free + Neon ok, bot Telegram via webhook).
- Auto-deploy do Render perdeu acesso ao GitHub (repo privado): fazer deploy manual (Manual Deploy > Deploy latest commit) ou reconectar GitHub no Render.
- Meta app `agente-conteudo` (1848827616024771) PUBLICADO, portfolio Opus Nex (1651099792702183).
  Login unificado (Login do Facebook para Empresas), config_id 2094217555298777, redirect /ig/callback.
  Politica de privacidade: /privacidade e /exclusao-de-dados. IG_APP_ID e IG_APP_SECRET reais no Render.
- onboarding.mjs usa facebook.com/dialog/oauth + troca em graph.facebook.com.

## Pendente
- Login funciona, mas o callback dava "nenhuma conta profissional do Instagram foi liberada".
  Ultimo commit (d2c1244) busca a conta via me/businesses e me/instagram_accounts e loga `ig lookup` no Render.
  Proximo: testar convite de novo; se falhar, ler log `ig lookup` no Render e ajustar.
- Cuidado: teste feito no convite da Insert; nao conectar @opusnex.ai no cliente Insert.
- Cliente precisa usar ate 11/12. Permissoes avancadas do Instagram podem exigir App Review; plano B: adicionar Facebook do cliente como Testador do app.
- Saldo na Anthropic e testar /post.

Para retomar: abra este repo no Claude Code e diga "leia PROXIMOS_PASSOS.md e continue".
