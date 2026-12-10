-- BOAMEC: campos da configuracao da empresa (202612090007).
-- Rodar no Supabase SQL Editor, depois de 202612090001-202612090006.
-- So adiciona colunas que ainda nao existem na tabela public.empresas:
-- razao_social, nome_fantasia, cnpj, telefone, email, endereco, cidade,
-- estado, cep e logo_url ja existem na migration base (202606060001).

alter table public.empresas add column if not exists tipo_pessoa text;
alter table public.empresas add column if not exists cpf text;
alter table public.empresas add column if not exists inscricao_estadual text;
alter table public.empresas add column if not exists logradouro text;
alter table public.empresas add column if not exists numero text;
alter table public.empresas add column if not exists complemento text;
alter table public.empresas add column if not exists bairro text;
alter table public.empresas add column if not exists whatsapp text;
alter table public.empresas add column if not exists chave_pix text;
alter table public.empresas add column if not exists tipo_chave_pix text;
alter table public.empresas add column if not exists formas_pagamento text[] not null default '{}';
