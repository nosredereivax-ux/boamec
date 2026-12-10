-- BOAMEC — Produtos (estoque): balancos de estoque (contagem fisica).
--
-- Duas tabelas novas: estoque_balancos (uma contagem) e
-- estoque_balanco_itens (um item por produto contado, com o estoque do
-- sistema na hora da contagem, a quantidade contada e a divergencia).
-- Finalizar uma contagem NAO ajusta o estoque sozinho: o ajuste e uma
-- acao separada ("Aplicar ajustes") que cria movimentacoes do tipo
-- 'ajuste' em estoque_movimentacoes, para ficar rastreavel.
-- RLS segue o padrao da migration base para as tabelas de produtos
-- (permissao 'produtos').
-- Aplicar no Supabase SQL editor ou com supabase db push. Ate a
-- aplicacao, os balancos ficam so no aparelho e o sistema avisa.

create table if not exists public.estoque_balancos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  titulo text not null,
  status text not null default 'aberta' check (status in ('aberta', 'finalizada')),
  ajustes_aplicados boolean not null default false,
  criado_por text,
  created_at timestamptz not null default now(),
  finalizado_em timestamptz
);

create table if not exists public.estoque_balanco_itens (
  id uuid primary key default gen_random_uuid(),
  balanco_id uuid not null references public.estoque_balancos(id) on delete cascade,
  produto_id uuid references public.produtos(id) on delete set null,
  produto_codigo text,
  produto_nome text,
  estoque_sistema numeric(12,3) not null default 0,
  quantidade_contada numeric(12,3),
  divergencia numeric(12,3) not null default 0
);

create index if not exists idx_estoque_balancos_empresa_data
  on public.estoque_balancos (empresa_id, created_at desc);
create index if not exists idx_estoque_balanco_itens_balanco
  on public.estoque_balanco_itens (balanco_id);

alter table public.estoque_balancos enable row level security;
alter table public.estoque_balanco_itens enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'estoque_balancos'
      and policyname = 'estoque_balancos_tenant_all'
  ) then
    create policy estoque_balancos_tenant_all on public.estoque_balancos
      for all to authenticated
      using (empresa_id = public.usuario_empresa_id()
        and public.assinatura_empresa_ativa(empresa_id)
        and public.usuario_tem_permissao('produtos'))
      with check (empresa_id = public.usuario_empresa_id()
        and public.assinatura_empresa_ativa(empresa_id)
        and public.usuario_tem_permissao('produtos'));
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'estoque_balanco_itens'
      and policyname = 'estoque_balanco_itens_tenant_all'
  ) then
    create policy estoque_balanco_itens_tenant_all on public.estoque_balanco_itens
      for all to authenticated
      using (exists (
        select 1 from public.estoque_balancos b
        where b.id = estoque_balanco_itens.balanco_id
          and b.empresa_id = public.usuario_empresa_id()
          and public.assinatura_empresa_ativa(b.empresa_id)
          and public.usuario_tem_permissao('produtos')
      ))
      with check (exists (
        select 1 from public.estoque_balancos b
        where b.id = estoque_balanco_itens.balanco_id
          and b.empresa_id = public.usuario_empresa_id()
          and public.assinatura_empresa_ativa(b.empresa_id)
          and public.usuario_tem_permissao('produtos')
      ));
  end if;
end $$;
