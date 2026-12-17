# Guia de deploy Supabase

## 1. Criar projeto

1. Acesse Supabase.
2. Crie um novo projeto.
3. Escolha regiao proxima ao Brasil, quando disponivel.
4. Guarde:
   - Project URL
   - anon public key
   - service role key

## 2. Aplicar banco de dados

Opcao A - SQL Editor:

1. Abra o arquivo:

```text
supabase/migrations/202606060001_boamec_saas.sql
```

2. Cole no SQL Editor do Supabase.
3. Execute.

Opcao B - Supabase CLI:

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase db push
```

## 3. Configurar Auth

Em Authentication > URL Configuration:

- Site URL: `https://boamec.boasolucoesdigitais.com.br`
- Redirect URLs:
  - `https://boamec.boasolucoesdigitais.com.br`
  - `https://*.vercel.app`
  - `http://localhost:8080`

## 4. Criar primeira empresa

1. Crie o usuario administrador em Authentication > Users.
2. Entre no app com esse usuario.
3. Execute a RPC `criar_empresa_trial` ou crie uma tela de onboarding usando a mesma RPC.

## 5. Storage

O migration cria o bucket privado `logos`.

Use caminhos assim:

```text
{empresa_id}/logo.svg
```

## 6. Backups

No Supabase:

- Habilite Point-in-Time Recovery quando o plano permitir.
- Mantenha backup diario automatico.
- Faca export semanal completo para armazenamento externo.
- Defina retencao minima de 30 dias.

Para operacao comercial, use ao menos o plano que ofereca backup adequado para producao.

## 7. Convites de usuarios da mesma empresa

Para ativar o modulo Usuarios:

1. Aplique `supabase/migrations/202612170012_usuarios_convites_permissoes.sql` no SQL Editor ou com `supabase db push`.
2. Em Authentication > URL Configuration, confirme a Site URL e a Redirect URL `https://boamec.boasolucoesdigitais.com.br`.
3. Na Vercel, confirme `BOAMEC_APP_URL=https://boamec.boasolucoesdigitais.com.br` e `SUPABASE_SERVICE_ROLE_KEY` somente no servidor.
4. Faca um novo deploy depois de alterar variaveis de ambiente.

O administrador convida pelo Menu > Usuarios. A pessoa recebe o e-mail do Supabase Auth, define a propria senha e entra na mesma empresa com as permissoes escolhidas. A permissao `usuarios` controla quem pode gerenciar acessos. A permissao `configuracoes` continua controlando os dados da empresa.
