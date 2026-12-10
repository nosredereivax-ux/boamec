-- BOAMEC — A12 (auditoria 2026-12-09): historico de fechamentos de caixa
-- do PDV no Supabase.
-- Antes, o fechamento so existia no localStorage do aparelho
-- (boamec_pdv_caixa_v1): outro aparelho nao via os fechamentos e um
-- aparelho novo perdia o historico. syncSaveCashClosing grava cada
-- fechamento aqui e syncListCashClosings le os mais recentes para a
-- lista de reimpressao do PDV.
-- Aplicar no Supabase SQL editor ou com supabase db push. Ate a
-- aplicacao, o PDV continua salvando o fechamento so localmente e
-- avisa que ficou "salvo apenas neste aparelho".
--
-- RLS segue o padrao da migration base (202606060001) para as tabelas
-- financeiras (financeiro_movimentacoes / comissoes): linhas restritas
-- a empresa do usuario logado (usuario_empresa_id()), com assinatura
-- ativa (assinatura_empresa_ativa) e permissao "financeiro"
-- (usuario_tem_permissao). Sem unique em (empresa_id, caixa_codigo):
-- o codigo CX e sequencial por aparelho (cashSequence no localStorage),
-- entao dois aparelhos podem gerar o mesmo CX-0001.

create table if not exists public.caixa_fechamentos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  caixa_codigo text,
  data_fechamento timestamptz not null default now(),
  operador text,
  valor_inicial numeric not null default 0,
  valor_final numeric not null default 0,
  -- diferenca = valor_final - esperado em caixa (sobra/falta). Nao havia
  -- coluna para ela no desenho inicial; sem ela o PDV nao conseguiria
  -- reconstruir o "esperado em caixa" ao reimprimir um fechamento remoto.
  diferenca numeric not null default 0,
  total_vendas numeric not null default 0,
  total_dinheiro numeric not null default 0,
  total_cartao numeric not null default 0,
  total_pix numeric not null default 0,
  total_sangrias numeric not null default 0,
  total_suprimentos numeric not null default 0,
  total_troco numeric not null default 0,
  -- Resumo do fechamento: movimentos detalhados, totais por forma de
  -- pagamento, abertura e observacoes — o suficiente para reimprimir o
  -- relatorio sem as tabelas de vendas/movimentos.
  movimentos jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_caixa_fechamentos_empresa_data
  on public.caixa_fechamentos (empresa_id, data_fechamento desc);

alter table public.caixa_fechamentos enable row level security;

drop policy if exists caixa_fechamentos_tenant_all on public.caixa_fechamentos;
create policy caixa_fechamentos_tenant_all on public.caixa_fechamentos
  for all to authenticated
  using (empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('financeiro'))
  with check (empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('financeiro'));
