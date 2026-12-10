-- 202612100008: amplia o enum os_status com a lista de situacoes do
-- AutoGest (Rascunho, Aberta, Check-in realizado, Em diagnostico,
-- Aguardando orcamento, Agendado para execucao, Em execucao, Pausada,
-- Pronta, Entregue) e inclui "Aguardando aprovacao" com acento, que e o
-- valor enviado pelo app para a situacao padrao da OS. Sem esses valores
-- o sync da OS falha (valor invalido para o enum) e a OS fica so local.
-- Rode no Supabase SQL Editor, depois das migrations 0001-0007.
-- ALTER TYPE ... ADD VALUE nao pode rodar dentro de transacao: rode
-- cada comando separadamente se o editor reclamar.
alter type public.os_status add value if not exists 'Rascunho';
alter type public.os_status add value if not exists 'Aberta';
alter type public.os_status add value if not exists 'Check-in realizado';
alter type public.os_status add value if not exists 'Em diagnóstico';
alter type public.os_status add value if not exists 'Aguardando orçamento';
alter type public.os_status add value if not exists 'Aguardando aprovação';
alter type public.os_status add value if not exists 'Agendado para execução';
alter type public.os_status add value if not exists 'Em execução';
alter type public.os_status add value if not exists 'Pausada';
alter type public.os_status add value if not exists 'Pronta';
alter type public.os_status add value if not exists 'Entregue';
