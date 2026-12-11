-- 202612100010 — Unicidade do mecanico por empresa e nome
-- O sync do mecanico usa upsert onConflict (empresa_id, nome); sem a
-- constraint o upsert falha e o mecanico fica salvo so no aparelho,
-- sumindo quando o sistema e atualizado (o carregamento vem do banco).
-- Remove duplicados antes de criar a constraint. Rodar no SQL Editor
-- do Supabase depois das migrations 0001 a 0009.
delete from public.mecanicos a
using public.mecanicos b
where a.empresa_id = b.empresa_id
  and a.nome = b.nome
  and a.ctid < b.ctid;

alter table public.mecanicos
  add constraint mecanicos_empresa_nome_unique unique (empresa_id, nome);
