-- 202612100009 — Diagnostico do mecanico na OS
-- Adiciona a coluna `diagnostico` na tabela ordens_servico. Rodar no
-- SQL Editor do Supabase depois das migrations 0001 a 0008.
-- O app ja funciona sem ela: ate ser aplicada, o diagnostico fica
-- salvo so no aparelho e o sync da OS continua normal.
alter table public.ordens_servico
  add column if not exists diagnostico text;
