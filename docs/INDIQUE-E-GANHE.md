# BOAMEC Indique e Ganhe

Modelo aprovado em 22/12/2026. Valores atualizados em 30/12/2026 com a nova tabela: mensal R$ 59,90 e anual R$ 478,80. Créditos já emitidos mantêm o valor histórico e checkout iniciado na tabela antiga continua honrado.

## Regras

- O administrador encontra o recurso no Menu, em **Indique e Ganhe**.
- O link tem o formato `https://boamec.boasolucoesdigitais.com.br/?ref=CODIGO`.
- Cada amigo que paga o plano anual gera R$ 47,88 de crédito para quem indicou.
- Degraus: 1 amigo = 10%, 2 = 20%, 3 = 30%, 4 = 40%, 5 = 50%.
- O desconto aplicado em uma compra ou renovação anual tem teto de R$ 239,40. Crédito acima do teto fica para o próximo anual.
- O amigo indicado ganha 10% na primeira compra anual e paga R$ 430,92.
- O crédito libera 7 dias após o pagamento do amigo e vale por 12 meses a partir da liberação.
- Não conta autoindicação, mesma empresa, mesmo CNPJ ou CPF, mesmo e-mail, empresa com mais de 30 dias ou empresa que já pagou o plano anual.
- Uma empresa indicada gera crédito uma única vez.
- Estorno total ou chargeback do amigo cancela a parte ainda não usada do crédito gerado. Se a empresa que indicou já usou parte do crédito, essa parte não é cobrada de volta automaticamente.
- Se o pagamento em que a própria empresa usou crédito for estornado, o crédito usado volta, respeitando a validade.

## Como o dinheiro é protegido

1. A tela de planos só mostra uma estimativa.
2. O endpoint de checkout valida a sessão e pede ao banco para calcular o valor.
3. O banco cria uma intenção de checkout, reserva os créditos e grava desconto do amigo, desconto em créditos e valor final.
4. A preferência do Mercado Pago nasce com esse valor final e validade de 24 horas.
5. O webhook lê o pagamento no Mercado Pago, confere empresa, plano e valor contra a intenção gravada e só então confirma créditos e assinatura.
6. Clique duplo reutiliza a intenção ativa. Checkout abandonado libera a reserva após 24 horas.
7. As tabelas de indicação não têm leitura nem escrita direta para usuários comuns. Administrador usa RPCs próprias. Checkout e webhook usam RPCs exclusivas da chave de serviço do servidor.

## Migration obrigatória

Rodar no SQL Editor do projeto Supabase do BOAMEC:

`supabase/migrations/202612220013_indique_e_ganhe.sql`

Antes da migration, o sistema continua funcionando: cadastro e login seguem normais, o checkout cobra o preço cheio e a tela do recurso avisa que ele ainda não foi liberado. O código de indicação capturado fica guardado no navegador por até 90 dias e tenta vincular no próximo acesso do administrador, mas a empresa indicada precisa ter no máximo 30 dias quando o vínculo acontecer.

A ordem mais segura é rodar a migration e depois publicar o código. Se o código for publicado antes, não quebra o checkout, mas nenhum desconto ou crédito nasce até a migration rodar.

## Teste manual sugerido

Use duas empresas de teste com e-mails e documentos diferentes.

1. Entre como administrador da empresa A e abra Menu, Indique e Ganhe.
2. Copie o link e abra em uma janela anônima.
3. Confirme que o cadastro abre com o aviso de 10% no anual.
4. Crie a empresa B pelo cadastro ou pelo Google e conclua a configuração da oficina.
5. Na empresa B, abra Planos e confira o aviso de R$ 47,88 de desconto e valor anual de R$ 430,92.
6. Pague o anual da empresa B em ambiente de teste do Mercado Pago.
7. Na empresa A, confira o amigo como pago e o crédito de R$ 47,88 aguardando liberação.
8. Para testar a liberação sem esperar 7 dias, ajuste somente no banco de teste a data `libera_em` do crédito para o passado e reabra o painel.
9. Na empresa A, abra Planos e confira o crédito aplicado no anual.
10. Inicie o checkout, abandone e confira o crédito reservado. Depois do vencimento da intenção, ele deve voltar.
11. Conclua um pagamento anual com crédito e confira o crédito como usado.
12. Teste os bloqueios: próprio link, mesmo e-mail, mesmo CNPJ ou CPF, empresa antiga e empresa que já pagou o anual.
13. Teste estorno total do amigo antes de usar o crédito e confira o cancelamento do crédito não usado.
14. Entre com um usuário que não é administrador e confirme que o cartão Indique e Ganhe não aparece no Menu.

## Limitações conhecidas

- A liberação e a expiração são atualizadas quando o painel, a tela de planos ou um checkout são abertos. Não há tarefa agendada só para mudar o status visual.
- Estorno parcial do Mercado Pago não cancela crédito automaticamente, porque o pagamento continua aprovado. Precisa de tratamento manual.
- Se a mesma intenção de checkout for paga duas vezes por links duplicados, o segundo pagamento não gera uma segunda assinatura automaticamente e precisa de estorno manual no Mercado Pago.
- O desconto só é aplicado quando o administrador inicia o checkout anual. Usuário comum continua podendo pagar o preço cheio, como antes, mas não gasta crédito da empresa.
- A regra de empresa nova usa 30 dias da criação da empresa. Isso evita cliente antigo reivindicar desconto depois, mas também exige que a migration seja aplicada dentro desse prazo para cadastros capturados antes dela.
