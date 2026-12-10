-- M8 (auditoria 2026-12-09): baixa atomica de estoque do PDV.
-- Antes, syncSavePdvSale fazia read-modify-write (ler estoque_atual,
-- calcular em JS e gravar): duas vendas simultaneas podiam vender mais
-- do que o estoque. A RPC faz o teste e a baixa numa unica instrucao e
-- nunca deixa o estoque negativo.
-- Aplicar no Supabase (SQL editor ou `supabase db push`). Ate a
-- aplicacao, syncSavePdvSale usa o update guardado (fallback).
create or replace function public.baixar_estoque_produto(
  p_empresa_id uuid,
  p_produto_id uuid,
  p_quantidade numeric
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_novo numeric;
begin
  if p_quantidade is null or p_quantidade <= 0 then
    raise exception 'Quantidade invalida para baixa de estoque';
  end if;

  update public.produtos
    set estoque_atual = greatest(0, estoque_atual - p_quantidade)
    where id = p_produto_id
      and empresa_id = p_empresa_id
      and estoque_atual >= p_quantidade
    returning estoque_atual into v_novo;

  if v_novo is null then
    raise exception 'Estoque insuficiente para o produto %', p_produto_id;
  end if;

  return v_novo;
end;
$$;
