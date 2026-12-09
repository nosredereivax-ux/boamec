-- BOAMEC — C5: uma comissão por OS por empresa.
-- Sem esta unique, cada salvamento/edição de OS inseria uma nova linha de
-- comissão (o upsert em syncSaveOrder usa onConflict "empresa_id,os_id").
-- NÃO rodar sem antes conferir o resultado do DELETE abaixo em staging:
-- ele remove as linhas duplicadas, mantendo só a mais recente de cada
-- (empresa_id, os_id). Aplicar no Supabase SQL editor ou com supabase db push.

-- Remove duplicatas, mantendo a linha mais recente de cada (empresa_id, os_id).
delete from public.comissoes c
using public.comissoes d
where c.empresa_id = d.empresa_id
  and c.os_id = d.os_id
  and c.id <> d.id
  and (
    d.data_criacao > c.data_criacao
    or (d.data_criacao = c.data_criacao and d.id > c.id)
  );

create unique index if not exists idx_comissoes_empresa_os_unique
  on public.comissoes (empresa_id, os_id);
