# Guia de deploy Vercel

## 1. Publicar no GitHub

Envie a pasta do sistema para um repositorio GitHub.

Pasta raiz recomendada na Vercel:

```text
outputs/oficina-premium-app
```

## 2. Importar projeto na Vercel

1. Acesse Vercel.
2. Clique em Add New Project.
3. Escolha o repositorio GitHub.
4. Configure:
   - Framework Preset: Other
   - Build Command: `npm run build`
   - Output Directory: `.`

## 3. Variaveis de ambiente

Configure em Project Settings > Environment Variables:

```text
BOAMEC_ENV=production
BOAMEC_APP_URL=https://boamec.boasolucoesdigitais.com.br
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-chave-anon-publica
SUPABASE_SERVICE_ROLE_KEY=sua-chave-service-role-secreta
```

`SUPABASE_SERVICE_ROLE_KEY` deve existir somente nas variaveis de ambiente do servidor na Vercel. Ela e usada pelo endpoint `api/usuarios/gerenciar.js` para enviar convites pelo Supabase Auth. Nunca coloque essa chave no frontend publico, nunca use prefixo `NEXT_PUBLIC_` nela e nunca envie o valor no chat.

O endpoint tambem aceita `SUPABASE_URL` no lugar de `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_ANON_KEY` no lugar de `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Depois de criar ou alterar variaveis, faca um novo deploy.

## 4. Deploy automatico

Fluxo:

1. Commit no GitHub.
2. Vercel detecta alteracao.
3. Vercel executa `npm run build`.
4. O script gera `config.js`.
5. O app fica on-line com HTTPS.

## 5. Seguranca no Vercel

O arquivo `vercel.json` ja configura:

- HTTPS/HSTS
- CSP
- X-Frame-Options
- X-Content-Type-Options
- Referrer-Policy
- Permissions-Policy
- Rewrite para SPA

## 6. Teste pos-deploy

Checklist:

- Abrir URL da Vercel.
- Confirmar que a tela de login aparece.
- Entrar com usuario Supabase Auth.
- Confirmar que o usuario tem registro em `public.usuarios`.
- Confirmar que assinatura trial esta ativa.
- Testar clientes, OS, financeiro, agenda e produtos.
- Como administrador, abrir Menu > Usuarios, convidar um e-mail de teste e confirmar que a pessoa define a propria senha e entra na mesma empresa somente com os modulos liberados.
