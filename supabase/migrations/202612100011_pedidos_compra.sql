-- BOAMEC — Compras: pedidos de compra.
--
-- Duas tabelas novas: pedidos_compra (um pedido, com fornecedor em texto
-- livre — ainda nao ha cadastro de fornecedores — e status) e
-- pedido_compra_itens (um item por produto, com quantidade e custo
-- unitario). Receber um pedido e uma acao do app: o estoque sobe por
-- movimentacao de entrada em estoque_movimentacoes, nao por trigger.
-- RLS segue o padrao das tabelas de produtos (permissao 'produtos').
-- Aplicar no Supabase SQL editor ou com supabase db push. Ate a
-- aplicacao, os pedidos ficam so no aparelho e o sistema avisa.

create table if not exists public.pedidos_compra (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  codigo text not null,
  fornecedor text not null default '',
  status text not null default 'aberto' check (status in ('aberto', 'recebido', 'cancelado')),
  observacoes text not null default '',
  created_at timestamptz not null default now(),
  recebido_em timestamptz
);

create table if not exists public.pedido_compra_itens (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_compra(id) on delete cascade,
  produto_id uuid references public.produtos(id) on delete set null,
  produto_codigo text,
  produto_nome text not null,
  quantidade numeric(12,3) not null default 0,
  custo_unitario numeric(12,2) not null default 0
);

create index if not exists idx_pedidos_compra_empresa_data
  on public.pedidos_compra (empresa_id, created_at desc);
create index if not exists idx_pedido_compra_itens_pedido
  on public.pedido_compra_itens (pedido_id);

alter table public.pedidos_compra enable row level security;
alter table public.pedido_compra_itens enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'pedidos_compra'
      and policyname = 'pedidos_compra_tenant_all'
  ) then
    create policy pedidos_compra_tenant_all on public.pedidos_compra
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
      and tablename = 'pedido_compra_itens'
      and policyname = 'pedido_compra_itens_tenant_all'
  ) then
    create policy pedido_compra_itens_tenant_all on public.pedido_compra_itens
      for all to authenticated
      using (exists (
        select 1 from public.pedidos_compra p
        where p.id = pedido_compra_itens.pedido_id
          and p.empresa_id = public.usuario_empresa_id()
          and public.assinatura_empresa_ativa(p.empresa_id)
          and public.usuario_tem_permissao('produtos')
      ))
      with check (exists (
        select 1 from public.pedidos_compra p
        where p.id = pedido_compra_itens.pedido_id
          and p.empresa_id = public.usuario_empresa_id()
          and public.assinatura_empresa_ativa(p.empresa_id)
          and public.usuario_tem_permissao('produtos')
      ));
  end if;
end $$;
