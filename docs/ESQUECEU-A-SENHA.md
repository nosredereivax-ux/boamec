# Esqueceu a senha

Fluxo na tela de entrada do BOAMEC:

1. A pessoa toca em "Esqueceu a senha?", confere o e-mail (o campo já vem preenchido se ela tinha digitado) e toca em "Enviar link para meu e-mail".
2. O sistema chama `supabase.auth.resetPasswordForEmail` com retorno para `https://boamec.boasolucoesdigitais.com.br/`.
3. A resposta na tela é neutra: não revela se o e-mail tem conta. O botão trava por 60 segundos para evitar pedidos repetidos.
4. Ao abrir o link do e-mail, a pessoa cai na tela "Criar nova senha", informa a senha nova duas vezes e salva com `supabase.auth.updateUser`. Só depois disso o sistema confere perfil, empresa e assinatura. Assinatura vencida não impede a troca da senha.
5. Link vencido ou já usado mostra aviso claro e volta para a tela de pedir um link novo.

## Configuração necessária no Supabase

No projeto Supabase do BOAMEC, em Authentication, URL Configuration:

- Site URL: `https://boamec.boasolucoesdigitais.com.br`
- Redirect URLs: incluir `https://boamec.boasolucoesdigitais.com.br/` (e `https://boamec.boasolucoesdigitais.com.br/**` se já estiver assim para convites e Google).

Sem isso, o link do e-mail pode voltar para o endereço errado ou ser recusado.

## Limite de e-mails

O e-mail padrão do Supabase tem limite baixo de envio e pode demorar ou cair no spam. Para clientes de verdade, configurar SMTP próprio em Authentication, SMTP Settings, com um remetente do domínio da BOA. O mesmo SMTP resolve convites de usuários e recuperação de senha.

Quando o limite é atingido, a tela avisa para aguardar alguns minutos ou falar com o suporte. Não adianta tocar várias vezes seguidas.
