# Onde paramos (para continuar em outro PC)

- Servidor no ar: https://agente-conteudo.onrender.com (Render free + Neon). Bot do Telegram com webhook ok.
- Falta: saldo na Anthropic, DATABASE_URL do Neon no Render (conferir), testar /post.
- Meta app `agente-conteudo` (id 1848827616024771): "login unificado" do Instagram exige portfolio empresarial;
  a conta do Davi e nova demais para criar. Plano A: Olavo (conta antiga) cria o portfolio em business.facebook.com,
  adiciona Davi como admin e entra como admin do app; depois configurar redirect
  https://agente-conteudo.onrender.com/ig/callback, permissoes instagram_business_* e testador; IG_APP_ID/IG_APP_SECRET no Render.
- Plano B (so a OPUS): Graph API Explorer -> token com instagram_basic, instagram_content_publish,
  instagram_manage_insights, pages_show_list, pages_read_engagement, business_management -> IG_TOKEN_OPUS no Render;
  depois ajustar codigo para trocar por token de 60 dias e achar o id da conta IG.
- Para retomar: abra este repo no Claude Code e diga "leia PROXIMOS_PASSOS.md e continue".
