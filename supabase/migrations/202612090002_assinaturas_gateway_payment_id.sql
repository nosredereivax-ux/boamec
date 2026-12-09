-- BOAMEC — C8: registra o id do pagamento do Mercado Pago na assinatura,
-- para o webhook ser idempotente (não aplicar o mesmo pagamento duas vezes).
-- Aplicar no Supabase SQL editor ou com supabase db push. Enquanto esta
-- migration não for aplicada, o webhook continua funcionando com o fallback
-- (verificação por plano + data_inicio), sem gravar o payment_id.

alter table public.assinaturas
  add column if not exists gateway_payment_id text;

-- Um pagamento só pode ativar uma assinatura (NULLs não entram no índice).
create unique index if not exists idx_assinaturas_gateway_payment_id_unique
  on public.assinaturas (gateway_payment_id)
  where gateway_payment_id is not null;
