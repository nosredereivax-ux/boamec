/* Fonte unica de precos exibidos no BOAMEC. O servidor tem os mesmos
   valores em api/_indicacao.js e o banco na migration de precos.
   Ao mudar a tabela, atualize os tres lugares juntos. */
window.BOAMEC_PRECOS = {
  mensal: 59.90,
  anual: 478.80,
  anualEquivalenteMes: 39.90,
  amigoAnual: 430.92,
  creditoPorAmigo: 47.88,
  tetoCreditoAnual: 239.40,
  trialDias: 30,
};
