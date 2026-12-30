-- BOAMEC: nova tabela de precos a partir de 30/12/2026.
-- Mensal R$ 59,90. Anual R$ 478,80, equivalente a R$ 39,90/mes.
-- Indique e Ganhe: amigo paga R$ 430,92 no primeiro anual, credito
-- de R$ 47,88 por amigo, teto de R$ 239,40 por anual.
--
-- Rodar DEPOIS da migration 202612220013 (Indique e Ganhe) e junto
-- com a publicacao do codigo novo. Creditos ja emitidos mantem o
-- valor historico. Checkout iniciado na tabela antiga continua
-- aceito pelo webhook e pelas funcoes legadas abaixo.
--
-- As funcoes que so trocam constantes sao reescritas a partir da
-- definicao atual no banco, trocando apenas os valores da tabela.
-- Assim nenhuma regra do Indique e Ganhe muda nesta migration.

do $$
declare
  r record;
  v_def text;
begin
  if to_regclass('public.indicacao_creditos') is not null then
    alter table public.indicacao_creditos
      alter column valor_original set default 47.88,
      alter column valor_restante set default 47.88;
    comment on table public.indicacao_creditos is
      'Credito de R$ 47,88 por amigo no anual, liberado apos 7 dias e valido por 12 meses. Creditos antigos mantem o valor historico.';
  end if;

  for r in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'vincular_indicacao_empresa',
        'obter_painel_indicacao',
        'obter_resumo_desconto_indicacao',
        'preparar_checkout_indicacao'
      )
  loop
    v_def := pg_get_functiondef(r.oid);
    v_def := replace(v_def, '697.00', '478.80');
    v_def := replace(v_def, '627.30', '430.92');
    v_def := replace(v_def, '348.50', '239.40');
    v_def := replace(v_def, '69.70', '47.88');
    v_def := replace(v_def, '97.00', '59.90');
    execute v_def;
  end loop;
end;
$$;

do $$
begin
  if to_regclass('public.indicacoes') is not null
     and to_regclass('public.indicacao_creditos') is not null
     and to_regclass('public.indicacao_checkout_intencoes') is not null then
    execute $mig$
create or replace function public.indicacao_processar_primeiro_anual(
  p_empresa_indicada_id uuid,
  p_pagamento_id text,
  p_valor_pago numeric,
  p_desconto_amigo numeric,
  p_pago_em timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_indicacao public.indicacoes%rowtype;
  v_motivo text;
  v_libera_em timestamptz := p_pago_em + interval '7 days';
  -- Credito historico: pagamento iniciado na tabela antiga gera
  -- R$ 69,70. Pagamento na tabela nova gera R$ 47,88.
  v_credito_amigo numeric(12,2) := case
    when p_valor_pago >= 627.30 or coalesce(p_desconto_amigo, 0) = 69.70
      then 69.70
    else 47.88
  end;
begin
  select * into v_indicacao
  from public.indicacoes
  where empresa_indicada_id = p_empresa_indicada_id
  for update;

  if not found then
    return jsonb_build_object('ok', true, 'motivo', 'sem_indicacao');
  end if;

  if v_indicacao.status in ('paga', 'credito_liberado') then
    return jsonb_build_object(
      'ok', v_indicacao.pagamento_id = p_pagamento_id,
      'motivo', case
        when v_indicacao.pagamento_id = p_pagamento_id then 'ja_processada'
        else 'credito_ja_gerado'
      end
    );
  end if;

  if v_indicacao.status <> 'cadastrada' then
    return jsonb_build_object('ok', false, 'motivo', v_indicacao.status);
  end if;

  v_motivo := public.indicacao_motivo_bloqueio(
    v_indicacao.empresa_indicadora_id,
    v_indicacao.empresa_indicada_id,
    p_pagamento_id,
    false
  );

  if v_motivo is not null then
    update public.indicacoes
    set status = 'recusada',
        motivo_recusa = v_motivo,
        pagamento_id = p_pagamento_id,
        valor_pago = p_valor_pago,
        desconto_amigo = coalesce(p_desconto_amigo, 0),
        pago_em = p_pago_em,
        atualizado_em = now()
    where id = v_indicacao.id;

    return jsonb_build_object('ok', false, 'motivo', v_motivo);
  end if;

  update public.indicacoes
  set status = case when v_libera_em <= now() then 'credito_liberado' else 'paga' end,
      pagamento_id = p_pagamento_id,
      valor_pago = p_valor_pago,
      desconto_amigo = coalesce(p_desconto_amigo, 0),
      pago_em = p_pago_em,
      libera_em = v_libera_em,
      atualizado_em = now()
  where id = v_indicacao.id;

  insert into public.indicacao_creditos (
    empresa_id,
    indicacao_id,
    valor_original,
    valor_restante,
    status,
    libera_em,
    expira_em
  ) values (
    v_indicacao.empresa_indicadora_id,
    v_indicacao.id,
    v_credito_amigo,
    v_credito_amigo,
    case when v_libera_em <= now() then 'disponivel' else 'pendente' end,
    v_libera_em,
    v_libera_em + interval '12 months'
  )
  on conflict (indicacao_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'motivo', 'credito_criado',
    'libera_em', v_libera_em
  );
end;
$$;
$mig$;
  end if;
end;
$$;

do $$
begin
  if to_regclass('public.indicacoes') is not null
     and to_regclass('public.indicacao_creditos') is not null
     and to_regclass('public.indicacao_checkout_intencoes') is not null then
    execute $mig$
create or replace function public.registrar_pagamento_indicacao_legado(
  p_empresa_id uuid,
  p_plano text,
  p_pagamento_id text,
  p_valor_pago numeric,
  p_pago_em timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_desconto_amigo numeric(12,2);
  v_valor_original numeric(12,2);
  v_intencao_id uuid;
begin
  if p_plano <> 'anual' then
    return jsonb_build_object('ok', true, 'motivo', 'plano_sem_indicacao');
  end if;

  -- Tabela nova e tabela antiga: checkout iniciado antes da troca
  -- de precos continua honrado pelo valor que o cliente viu.
  if p_valor_pago = 478.80 then
    v_valor_original := 478.80;
    v_desconto_amigo := 0;
  elsif p_valor_pago = 430.92 then
    v_valor_original := 478.80;
    v_desconto_amigo := 47.88;
  elsif p_valor_pago = 697.00 then
    v_valor_original := 697.00;
    v_desconto_amigo := 0;
  elsif p_valor_pago = 627.30 then
    v_valor_original := 697.00;
    v_desconto_amigo := 69.70;
  else
    raise exception 'Valor anual legado invalido.';
  end if;

  insert into public.indicacao_checkout_intencoes (
    empresa_id,
    plano,
    valor_original,
    desconto_amigo,
    desconto_credito,
    valor_final,
    status,
    pagamento_id,
    expira_em,
    pago_em
  ) values (
    p_empresa_id,
    'anual',
    v_valor_original,
    v_desconto_amigo,
    0,
    p_valor_pago,
    'paga',
    p_pagamento_id,
    p_pago_em,
    p_pago_em
  )
  on conflict (pagamento_id) do nothing
  returning id into v_intencao_id;

  return public.indicacao_processar_primeiro_anual(
    p_empresa_id,
    p_pagamento_id,
    p_valor_pago,
    v_desconto_amigo,
    p_pago_em
  );
end;
$$;

-- Estorno ou chargeback:
-- 1. se a empresa usou credito proprio neste pagamento, o credito volta;
-- 2. se este pagamento era a primeira compra anual do amigo, o credito
--    gerado para quem indicou perde a parte ainda nao usada.
$mig$;
  end if;
end;
$$;

-- Conferencia rapida apos rodar: deve retornar os valores novos.
-- select public.obter_resumo_desconto_indicacao();
