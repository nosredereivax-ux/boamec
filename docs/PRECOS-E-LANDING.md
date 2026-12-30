# BOAMEC · Preços e página oficial

Tabela vigente a partir de 30/12/2026:

- Mensal: R$ 59,90 por 30 dias.
- Anual: R$ 478,80 por 365 dias, comunicado como R$ 39,90/mês.
  Economia de R$ 240,00 contra 12 mensais.
- Teste grátis: 30 dias, sem cartão de crédito. O cadastro cria
  trial de 30 dias no banco e no fallback, e todas as telas
  prometem 30 dias.
- Indique e Ganhe: amigo paga R$ 430,92 no primeiro anual,
  crédito de R$ 47,88 por amigo, teto de R$ 239,40 por anual.

## Onde o preço mora

Atualizar sempre junto:

1. `precos.js`: valores exibidos no app e no banner de indicação.
2. `api/_indicacao.js`: valores cobrados no checkout e aceitos no
   webhook, incluindo a tabela antiga só para compatibilidade.
3. `planos.html` e a página oficial no Wix (boasolucoesdigitais.com.br/boamec): texto estático.
4. Banco: migration `202612300014_precos_mensal_5990_anual_47880.sql`,
   rodada depois da `202612220013` do Indique e Ganhe.

## Página oficial

- A página de vendas oficial é a do Wix: https://www.boasolucoesdigitais.com.br/boamec
- Não existe landing `/vendas` no BOAMEC; a rota redireciona para a página oficial do Wix.
- As imagens de divulgação ficam em `assets/divulgacao/` neste domínio e a página do Wix aponta para elas.
- `/planos` continua sendo a tela logada de pagamento.

## Compatibilidade com a tabela antiga

- Checkout já iniciado com link do Mercado Pago na tabela antiga
  continua válido e o webhook aceita mensal R$ 97,00, anual
  R$ 697,00 e anual do amigo R$ 627,30.
- Pagamento antigo do amigo gera crédito histórico de R$ 69,70.
- Créditos já emitidos não mudam de valor. O teto novo de
  R$ 239,40 vale para o desconto aplicado em compras novas.
- Se o banco ainda estiver na tabela antiga quando o código novo
  subir, o checkout cancela a intenção calculada com preço velho e
  cobra o preço cheio atual, sem desconto, até a migration rodar.
  Por isso código e migration sobem na mesma janela.

## Ordem de publicação

1. Publicar o código.
2. Rodar a migration 0013, se ainda não rodou.
3. Rodar a migration 0014 e conferir Success.
4. Abrir a página oficial do Wix, `/planos` e testar um checkout mensal e um
   anual sem concluir o pagamento, conferindo o valor no Mercado
   Pago.
