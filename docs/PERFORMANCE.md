# Performance BOAMEC (2026-12-28)

Causas: carga inicial com consultas sequenciais ao Supabase (perfil, empresa,
assinatura, usuarios, acesso, indicacao e 7 listas), renderAll desenhando
todas as telas, listas sem limite (ate 1000 itens), datalists de clientes e
produtos reconstruidos a cada abertura da OS, saveState gravando o estado
inteiro duas vezes a cada chamada e rolagem suave ao trocar de tela.

Correcoes locais: consultas em paralelo, renderAll so da tela ativa, limites
de renderizacao (50 OS, 100 financeiro/clientes/produtos, 200 relatorio,
500 datalist com cache), busca com espera de 120ms, icones sem redesenho,
saveState agrupado por microtarefa com descarga ao sair/ocultar, rolagem
imediata. Cache PWA boamec-v8.

Teste: entrar, abrir Nova OS varias vezes, Início, Agenda, Financeiro, PDV,
Clientes, Produtos, Relatórios e Menu, conferir listas e busca, salvar OS.
