-- BOAMEC — Produtos (estoque): colunas extras da tabela
-- estoque_movimentacoes para o modulo Produtos.
--
-- A tabela ja existe na migration base (202606060001): id, empresa_id,
-- produto_id (FK, not null), tipo check ('entrada','saida','ajuste'),
-- quantidade, valor_unitario, origem, observacao, data_movimento,
-- criado_por, com RLS (permissao 'produtos') e triggers de auditoria.
-- Esta migration NAO recria a tabela: ela apenas garante que exista
-- (caso a base nao tenha sido aplicada) e adiciona as colunas que o
-- modulo Produtos precisa para exibir o historico sem buscar o produto:
-- produto_codigo, estoque_apos (estoque resultante) e motivo, alem de
-- created_at. O sync (syncSaveStockMovement) grava tambem nessas
-- colunas; a leitura (syncListStockMovements) ordena por data_movimento.
-- Aplicar no Supabase SQL editor ou com supabase db push. Ate a
-- aplicacao, as movimentacoes ficam so no aparelho e o sistema avisa.

create table if not exists public.estoque_movimentacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  produto_id uuid references public.produtos(id) on delete restrict,
  tipo text not null check (tipo in ('entrada', 'saida', 'ajuste')),
  quantidade numeric(12,3) not null,
  valor_unitario numeric(12,2) not null default 0,
  origem text,
  observacao text,
  data_movimento timestamptz not null default now(),
  criado_por uuid references auth.users(id),
  editado_por uuid references auth.users(id),
  editado_em timestamptz not null default now(),
  produto_codigo text,
  estoque_apos numeric(12,3),
  motivo text,
  created_at timestamptz not null default now()
);

-- Se a tabela ja existia (migration base), as colunas novas entram aqui.
alter table public.estoque_movimentacoes add column if not exists produto_codigo text;
alter table public.estoque_movimentacoes add column if not exists estoque_apos numeric(12,3);
alter table public.estoque_movimentacoes add column if not exists motivo text;
alter table public.estoque_movimentacoes add column if not exists created_at timestamptz not null default now();

create index if not exists idx_estoque_movimentacoes_empresa_data
  on public.estoque_movimentacoes (empresa_id, data_movimento desc);

alter table public.estoque_movimentacoes enable row level security;

-- A politica ja existe na migration base (estoque_movimentacoes_tenant_all,
-- permissao 'produtos'); cria so se faltar.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'estoque_movimentacoes'
      and policyname = 'estoque_movimentacoes_tenant_all'
  ) then
    create policy estoque_movimentacoes_tenant_all on public.estoque_movimentacoes
      for all to authenticated
      using (empresa_id = public.usuario_empresa_id()
        and public.assinatura_empresa_ativa(empresa_id)
        and public.usuario_tem_permissao('produtos'))
      with check (empresa_id = public.usuario_empresa_id()
        and public.assinatura_empresa_ativa(empresa_id)
        and public.usuario_tem_permissao('produtos'));
  end if;
end $$;
