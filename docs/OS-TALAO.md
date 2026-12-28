# OS em uma tela só (talão)

Aprovado por Eder em 2026-12-28, depois de dois clientes de terceira idade
encontrarem dificuldade no assistente de 7 passos. O modelo é o talão que
eles usavam no Excel: tudo em uma tela só, de cima para baixo.

## Como ficou

- Botão Nova OS abre a tela única: cliente, telefone, veículo, placa, data,
  KM, situação e cor no topo, tudo visível.
- Digitar o cliente mostra os cadastrados para tocar e preencher telefone e
  veículo. Cliente novo não precisa de cadastro antes: ele nasce ao salvar.
- Placa já conhecida preenche cliente e veículo sozinha, com aviso na tela.
- Serviços prestados e Peças em linhas, como no talão. Começa com 4 linhas
  de serviço e 3 de peça. Enter no nome vai para o valor, Enter no valor vai
  para a próxima linha e cria linha nova no fim. Linha em branco é ignorada.
- Peça com nome ou código igual ao cadastro puxa o preço do estoque e baixa
  do estoque ao salvar. Peça fora do cadastro é só escrever nome e valor.
- Total automático com serviços, peças, desconto e total. OBS, mecânico e
  os botões grandes Salvar OS e Salvar e imprimir no fim, fixos na tela.
- Letras e campos maiores que o restante do sistema.
- O salvamento reaproveita o mesmo caminho de antes (sync com o Supabase,
  baixa de estoque, comissão do mecânico e financeiro). A ficha de edição
  de OS existente e o cadastro separado de clientes continuam como estavam.
- Agendamento convertido em OS abre a mesma tela já preenchida.

## Limitações conhecidas

- Cada linha vale quantidade 1. Para 2 unidades da mesma peça, usar duas
  linhas ou escrever a quantidade no nome.
- O desconto entra no total mostrado e na impressão. No financeiro, a OS
  continua valendo o valor bruto até o recebimento, igual à ficha de edição.
- Não testado em navegador real nesta entrega local: sintaxe conferida com
  npm run check e a lógica das linhas testada com mocks. Testar lançando uma
  OS de cliente novo, uma de cliente existente e uma com peça do estoque
  antes de publicar.
