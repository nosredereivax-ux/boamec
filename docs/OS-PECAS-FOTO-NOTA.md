# Peças da OS pela foto da nota

Aprovado por Eder em 2026-12-28. O cliente fotografa a nota ou cupom das
peças usadas no carro e o sistema preenche as linhas de peças da OS para
conferir e corrigir antes de salvar. Nada entra na OS sem o Salvar OS.

## Como funciona

- Botão grande "Lançar peças pela foto da nota" na seção Peças da tela de
  OS em uma tela só. Abre a câmera no celular ou a galeria.
- A foto é reduzida no aparelho (lado maior de 1600 px, JPEG) e enviada ao
  endpoint `api/os/ler-nota-pecas.js`. A imagem não é gravada.
- O endpoint confere login, usuário ativo, permissão de OS e assinatura
  ativa ou trial antes de chamar a IA. Sem isso, responde com aviso claro
  e o lançamento manual segue normal.
- A IA devolve nome, código, quantidade, valor unitário, valor total e
  confiança por item. O servidor valida e limpa os itens (máximo 60).
- As linhas lidas entram destacadas em amarelo, com botão "Desfazer
  lançamento da foto". Peça reconhecida pelo nome ou código usa o preço
  de venda do cadastro e baixa do estoque ao salvar, na quantidade lida.
  Peça fora do cadastro entra avulsa com o valor da nota, editável.
- A seção Peças ganhou coluna Qtd. Valor da linha é quantidade vezes
  valor unitário, no total da tela, na impressão e na baixa de estoque.
  OS antiga abre com quantidade e valor unitário que já tinha.
- Foto ruim ou leitura vazia avisa em linguagem simples e não apaga o que
  já foi digitado.

## Provedor e custo

Mesmo caminho já usado e testado com cliente no cadastro de produtos:
Vercel AI Gateway com o modelo `openai/gpt-4o-mini` (visão). Preço de
tabela conferido em 2026-12-28: US$ 0,15 por milhão de tokens de entrada
e US$ 0,60 por milhão de saída. Uma foto de nota nesse modelo consome na
ordem de 25 mil tokens de imagem mais a resposta curta, ou seja, cerca
de US$ 0,004 a US$ 0,006 por leitura, algo em torno de 2 a 3 centavos de
real por foto. Cem leituras no mês custam poucos reais.

Limite mensal sugerido para começar: 100 leituras por empresa no plano
mensal e 200 no anual, sem cobrar a parte. O custo é baixo o bastante
para entrar no plano. Se o uso crescer, o limite pode virar controle no
banco depois. Hoje ainda não há contador de leituras por empresa, só as
travas de login, permissão e assinatura.

## Chave no servidor

Nenhuma chave nova no navegador e nada pelo chat.

- Na Vercel, o AI Gateway funciona com a autenticação do próprio projeto
  quando o recurso está ativado na conta, ou com a variável de ambiente
  `AI_GATEWAY_API_KEY` criada no painel da Vercel, projeto do BOAMEC,
  somente no servidor. É a mesma configuração que o cadastro de produtos
  já usa para ler fatura. Se aquela leitura funciona, esta funciona.
- Opcional: `BOAMEC_IA_MODELO` troca o modelo sem mexer no código.
- Sem gateway ou sem chave, o botão avisa que a leitura pela foto ainda
  não foi liberada e o cliente lança na mão, sem travar a OS.
- Depois de criar ou trocar variável na Vercel, fazer novo deploy.

## Teste com foto real, depois de publicar

1. Abrir Nova OS, tocar em "Lançar peças pela foto da nota" e fotografar
   uma nota de peças de verdade, com luz boa e a nota inteira no quadro.
2. Conferir se as linhas destacadas batem com a nota: nome, quantidade e
   valor. Corrigir um item de propósito e ver o total acompanhar.
3. Salvar com uma peça do estoque em quantidade maior que 1 e conferir a
   baixa no Produtos.
4. Tocar em "Desfazer lançamento da foto" numa segunda leitura e confirmar
   que só as linhas da foto somem.
5. Testar foto borrada e foto que não é nota: deve avisar sem apagar o
   que já estava digitado.
6. Abrir uma OS antiga com peça em quantidade maior que 1 e confirmar que
   quantidade, valor unitário e total continuam certos.
