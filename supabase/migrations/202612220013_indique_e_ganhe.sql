-- BOAMEC: Indique e Ganhe aprovado em 2026-12-22.
--
-- Regras:
-- - cada amigo indicado que paga o plano anual gera R$ 69,70 de credito
--   para a empresa que indicou, ou seja, 10% do anual de R$ 697,00;
-- - o credito acumulado aplicado em uma compra ou renovacao anual tem
--   teto de R$ 348,50, ou seja, 50% do anual;
-- - o amigo indicado ganha 10% na primeira compra anual e paga
--   R$ 627,30;
-- - o credito libera 7 dias apos o pagamento do amigo e vale por
--   12 meses a partir da liberacao;
-- - nao vale autoindicacao, mesma empresa, mesmo CNPJ ou CPF, mesmo
--   e-mail, empresa antiga ou empresa que ja pagou o anual;
-- - uma empresa indicada gera credito uma unica vez;
-- - estorno do pagamento do amigo cancela o credito ainda nao usado.
--
-- Seguranca:
-- - as tabelas nao tem leitura ou escrita direta para anon/authenticated;
-- - administrador usa RPCs que conferem cargo e empresa no servidor;
-- - checkout e webhook usam RPCs exclusivas da service_role;
-- - nenhum valor de desconto vindo da tela e aceito. O servidor calcula,
--   reserva os creditos e grava a intencao de checkout antes de criar a
--   preferencia no Mercado Pago.
--
-- Esta migration e idempotente. Ela tambem cria cpf em empresas e
-- gateway_payment_id em assinaturas se as migrations anteriores que
-- adicionam essas colunas ainda nao tiverem sido aplicadas.

create extension if not exists pgcrypto;

alter table public.empresas
  add column if not exists cpf text;

alter table public.assinaturas
  add column if not exists gateway_payment_id text;

create table if not exists public.indicacao_codigos (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  codigo text not null unique
    check (codigo ~ '^[A-Z0-9][A-Z0-9-]{5,19}$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.indicacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_indicadora_id uuid not null
    references public.empresas(id) on delete cascade,
  empresa_indicada_id uuid not null unique
    references public.empresas(id) on delete cascade,
  codigo text not null,
  status text not null default 'cadastrada'
    check (status in ('cadastrada', 'paga', 'credito_liberado', 'recusada', 'cancelada')),
  motivo_recusa text,
  pagamento_id text,
  valor_pago numeric(12,2),
  desconto_amigo numeric(12,2) not null default 0,
  pago_em timestamptz,
  libera_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (empresa_indicadora_id <> empresa_indicada_id)
);

create index if not exists idx_indicacoes_indicadora_status
  on public.indicacoes (empresa_indicadora_id, status, criado_em desc);
create index if not exists idx_indicacoes_pagamento
  on public.indicacoes (pagamento_id)
  where pagamento_id is not null;

create table if not exists public.indicacao_creditos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  indicacao_id uuid not null unique
    references public.indicacoes(id) on delete cascade,
  valor_original numeric(12,2) not null default 69.70
    check (valor_original > 0),
  valor_restante numeric(12,2) not null default 69.70
    check (valor_restante >= 0),
  status text not null default 'pendente'
    check (status in ('pendente', 'disponivel', 'reservado', 'usado', 'cancelado', 'expirado')),
  libera_em timestamptz not null,
  expira_em timestamptz not null,
  usado_em timestamptz,
  cancelado_em timestamptz,
  motivo_cancelamento text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (valor_restante <= valor_original),
  check (expira_em > libera_em)
);

create index if not exists idx_indicacao_creditos_empresa_status
  on public.indicacao_creditos (empresa_id, status, expira_em);

create table if not exists public.indicacao_checkout_intencoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  usuario_id uuid references auth.users(id) on delete set null,
  plano text not null check (plano in ('mensal', 'anual')),
  valor_original numeric(12,2) not null check (valor_original > 0),
  desconto_amigo numeric(12,2) not null default 0 check (desconto_amigo >= 0),
  desconto_credito numeric(12,2) not null default 0 check (desconto_credito >= 0),
  valor_final numeric(12,2) not null check (valor_final > 0),
  status text not null default 'criada'
    check (status in ('criada', 'paga', 'expirada', 'cancelada', 'estornada')),
  mp_preference_id text,
  mp_init_point text,
  pagamento_id text unique,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default (now() + interval '24 hours'),
  pago_em timestamptz,
  atualizado_em timestamptz not null default now(),
  check (valor_final = valor_original - desconto_amigo - desconto_credito)
);

create index if not exists idx_indicacao_intencoes_empresa_status
  on public.indicacao_checkout_intencoes (empresa_id, plano, status, criado_em desc);

create table if not exists public.indicacao_credito_usos (
  intencao_id uuid not null
    references public.indicacao_checkout_intencoes(id) on delete cascade,
  credito_id uuid not null
    references public.indicacao_creditos(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  status text not null default 'reservado'
    check (status in ('reservado', 'confirmado', 'liberado', 'estornado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (intencao_id, credito_id)
);

create index if not exists idx_indicacao_credito_usos_credito_status
  on public.indicacao_credito_usos (credito_id, status);

create table if not exists public.indicacao_cliques (
  id uuid primary key default gen_random_uuid(),
  empresa_indicadora_id uuid not null
    references public.empresas(id) on delete cascade,
  codigo text not null,
  visitante_hash text not null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_indicacao_cliques_empresa_data
  on public.indicacao_cliques (empresa_indicadora_id, criado_em desc);
create index if not exists idx_indicacao_cliques_codigo_visitante
  on public.indicacao_cliques (codigo, visitante_hash, criado_em desc);

alter table public.indicacao_codigos enable row level security;
alter table public.indicacoes enable row level security;
alter table public.indicacao_creditos enable row level security;
alter table public.indicacao_checkout_intencoes enable row level security;
alter table public.indicacao_credito_usos enable row level security;
alter table public.indicacao_cliques enable row level security;

revoke all on table public.indicacao_codigos from public, anon, authenticated;
revoke all on table public.indicacoes from public, anon, authenticated;
revoke all on table public.indicacao_creditos from public, anon, authenticated;
revoke all on table public.indicacao_checkout_intencoes from public, anon, authenticated;
revoke all on table public.indicacao_credito_usos from public, anon, authenticated;
revoke all on table public.indicacao_cliques from public, anon, authenticated;

grant all on table public.indicacao_codigos to service_role;
grant all on table public.indicacoes to service_role;
grant all on table public.indicacao_creditos to service_role;
grant all on table public.indicacao_checkout_intencoes to service_role;
grant all on table public.indicacao_credito_usos to service_role;
grant all on table public.indicacao_cliques to service_role;

create or replace function public.indicacao_normalizar_documento(p_valor text)
returns text
language sql
immutable
set search_path = public
as $$
  select nullif(regexp_replace(coalesce(p_valor, ''), '\D', '', 'g'), '')
$$;

create or replace function public.indicacao_normalizar_email(p_valor text)
returns text
language sql
immutable
set search_path = public
as $$
  select nullif(lower(trim(coalesce(p_valor, ''))), '')
$$;

create or replace function public.indicacao_empresa_admin_atual()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select empresa_id
  from public.usuarios
  where id = auth.uid()
    and cargo = 'Administrador'
    and status = 'ativo'
  limit 1
$$;

create or replace function public.indicacao_gerar_codigo()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_codigo text;
  v_tentativas integer := 0;
begin
  loop
    v_tentativas := v_tentativas + 1;
    v_codigo := 'BOA-' || upper(substr(md5(gen_random_uuid()::text), 1, 8));
    exit when not exists (
      select 1 from public.indicacao_codigos where codigo = v_codigo
    );
    if v_tentativas >= 20 then
      raise exception 'Nao foi possivel gerar um codigo de indicacao unico.';
    end if;
  end loop;
  return v_codigo;
end;
$$;

create or replace function public.indicacao_garantir_codigo(p_empresa_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text;
begin
  select codigo into v_codigo
  from public.indicacao_codigos
  where empresa_id = p_empresa_id;

  if v_codigo is not null then
    return v_codigo;
  end if;

  insert into public.indicacao_codigos (empresa_id, codigo)
  values (p_empresa_id, public.indicacao_gerar_codigo())
  on conflict (empresa_id) do nothing;

  select codigo into v_codigo
  from public.indicacao_codigos
  where empresa_id = p_empresa_id;

  return v_codigo;
end;
$$;

create or replace function public.indicacao_criar_codigo_empresa_nova()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.indicacao_garantir_codigo(new.id);
  return new;
end;
$$;

drop trigger if exists trg_empresas_indicacao_codigo on public.empresas;
create trigger trg_empresas_indicacao_codigo
  after insert on public.empresas
  for each row execute function public.indicacao_criar_codigo_empresa_nova();

do $$
declare
  v_empresa record;
begin
  for v_empresa in
    select e.id
    from public.empresas e
    left join public.indicacao_codigos c on c.empresa_id = e.id
    where c.empresa_id is null
  loop
    perform public.indicacao_garantir_codigo(v_empresa.id);
  end loop;
end;
$$;

-- Libera uma reserva ainda nao paga e devolve o valor aos creditos.
-- Credito cancelado por estorno da origem nao volta a ficar disponivel.
create or replace function public.indicacao_liberar_reserva(
  p_intencao_id uuid,
  p_status text default 'cancelada'
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_intencao public.indicacao_checkout_intencoes%rowtype;
  v_uso record;
begin
  select * into v_intencao
  from public.indicacao_checkout_intencoes
  where id = p_intencao_id
  for update;

  if not found or v_intencao.status <> 'criada' then
    return false;
  end if;

  for v_uso in
    select *
    from public.indicacao_credito_usos
    where intencao_id = p_intencao_id
      and status = 'reservado'
    for update
  loop
    update public.indicacao_creditos
    set valor_restante = least(valor_original, valor_restante + v_uso.valor),
        status = case
          when status = 'cancelado' then 'cancelado'
          when expira_em <= now() then 'expirado'
          when libera_em > now() then 'pendente'
          else 'disponivel'
        end,
        atualizado_em = now()
    where id = v_uso.credito_id;

    update public.indicacao_credito_usos
    set status = 'liberado', atualizado_em = now()
    where intencao_id = v_uso.intencao_id
      and credito_id = v_uso.credito_id;
  end loop;

  update public.indicacao_checkout_intencoes
  set status = case when p_status in ('expirada', 'cancelada') then p_status else 'cancelada' end,
      atualizado_em = now()
  where id = p_intencao_id;

  return true;
end;
$$;

-- Atualiza estados que dependem apenas do relogio. Nao ha cron: painel,
-- resumo de desconto e checkout chamam esta funcao antes de ler saldos.
create or replace function public.indicacao_atualizar_estados(p_empresa_id uuid default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_intencao record;
begin
  for v_intencao in
    select id
    from public.indicacao_checkout_intencoes
    where status = 'criada'
      and expira_em <= now()
      and (p_empresa_id is null or empresa_id = p_empresa_id)
  loop
    perform public.indicacao_liberar_reserva(v_intencao.id, 'expirada');
  end loop;

  update public.indicacao_creditos
  set status = 'disponivel', atualizado_em = now()
  where status = 'pendente'
    and libera_em <= now()
    and expira_em > now()
    and valor_restante > 0
    and (p_empresa_id is null or empresa_id = p_empresa_id);

  update public.indicacao_creditos
  set status = 'expirado', atualizado_em = now()
  where status in ('pendente', 'disponivel')
    and expira_em <= now()
    and (p_empresa_id is null or empresa_id = p_empresa_id);

  update public.indicacoes i
  set status = 'credito_liberado', atualizado_em = now()
  from public.indicacao_creditos c
  where c.indicacao_id = i.id
    and i.status = 'paga'
    and c.libera_em <= now()
    and c.status <> 'cancelado'
    and (p_empresa_id is null or i.empresa_indicadora_id = p_empresa_id);
end;
$$;

create or replace function public.indicacao_credito_disponivel(p_empresa_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(valor_restante), 0)::numeric(12,2)
  from public.indicacao_creditos
  where empresa_id = p_empresa_id
    and status in ('pendente', 'disponivel')
    and libera_em <= now()
    and expira_em > now()
    and valor_restante > 0
$$;

create or replace function public.indicacao_empresa_ja_pagou_anual(
  p_empresa_id uuid,
  p_ignorar_pagamento_id text default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.assinaturas
    where empresa_id = p_empresa_id
      and plano = 'anual'
      and coalesce(valor, 0) > 0
      and (
        p_ignorar_pagamento_id is null
        or coalesce(gateway_payment_id, '') <> p_ignorar_pagamento_id
      )
  )
  or exists (
    select 1
    from public.indicacao_checkout_intencoes
    where empresa_id = p_empresa_id
      and plano = 'anual'
      and status = 'paga'
      and (
        p_ignorar_pagamento_id is null
        or coalesce(pagamento_id, '') <> p_ignorar_pagamento_id
      )
  )
$$;

create or replace function public.indicacao_motivo_bloqueio(
  p_empresa_indicadora_id uuid,
  p_empresa_indicada_id uuid,
  p_ignorar_pagamento_id text default null,
  p_exigir_empresa_nova boolean default true
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_indicadora public.empresas%rowtype;
  v_indicada public.empresas%rowtype;
begin
  if p_empresa_indicadora_id = p_empresa_indicada_id then
    return 'autoindicacao';
  end if;

  select * into v_indicadora
  from public.empresas
  where id = p_empresa_indicadora_id;

  select * into v_indicada
  from public.empresas
  where id = p_empresa_indicada_id;

  if v_indicadora.id is null or v_indicada.id is null then
    return 'empresa_nao_encontrada';
  end if;

  if p_exigir_empresa_nova
     and v_indicada.data_criacao < now() - interval '30 days' then
    return 'empresa_ja_cliente';
  end if;

  if public.indicacao_empresa_ja_pagou_anual(
    p_empresa_indicada_id,
    p_ignorar_pagamento_id
  ) then
    return 'empresa_ja_cliente';
  end if;

  if (
    public.indicacao_normalizar_documento(v_indicadora.cnpj) is not null
    and public.indicacao_normalizar_documento(v_indicadora.cnpj) in (
      public.indicacao_normalizar_documento(v_indicada.cnpj),
      public.indicacao_normalizar_documento(v_indicada.cpf)
    )
  ) or (
    public.indicacao_normalizar_documento(v_indicadora.cpf) is not null
    and public.indicacao_normalizar_documento(v_indicadora.cpf) in (
      public.indicacao_normalizar_documento(v_indicada.cnpj),
      public.indicacao_normalizar_documento(v_indicada.cpf)
    )
  ) then
    return 'mesmo_documento';
  end if;

  if public.indicacao_normalizar_email(v_indicadora.email) is not null
     and public.indicacao_normalizar_email(v_indicadora.email)
       = public.indicacao_normalizar_email(v_indicada.email) then
    return 'mesmo_email';
  end if;

  if exists (
    select 1
    from public.usuarios u_indicadora
    join public.usuarios u_indicada
      on public.indicacao_normalizar_email(u_indicada.email)
       = public.indicacao_normalizar_email(u_indicadora.email)
    where u_indicadora.empresa_id = p_empresa_indicadora_id
      and u_indicada.empresa_id = p_empresa_indicada_id
      and public.indicacao_normalizar_email(u_indicadora.email) is not null
  ) then
    return 'mesmo_email';
  end if;

  return null;
end;
$$;

-- Clique publico: registra no maximo um clique por codigo e visitante
-- a cada hora. O hash usa endereco do cliente e agente informado pela
-- tela, sem guardar IP ou agente em texto puro.
create or replace function public.registrar_clique_indicacao(
  p_codigo text,
  p_agente text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_empresa_id uuid;
  v_hash text;
begin
  if v_codigo !~ '^[A-Z0-9][A-Z0-9-]{5,19}$' then
    return false;
  end if;

  select empresa_id into v_empresa_id
  from public.indicacao_codigos
  where codigo = v_codigo
    and ativo = true;

  if v_empresa_id is null then
    return false;
  end if;

  v_hash := md5(
    coalesce(inet_client_addr()::text, 'sem-ip')
    || '|'
    || left(coalesce(p_agente, ''), 300)
  );

  if exists (
    select 1
    from public.indicacao_cliques
    where codigo = v_codigo
      and visitante_hash = v_hash
      and criado_em > now() - interval '1 hour'
  ) then
    return true;
  end if;

  insert into public.indicacao_cliques (
    empresa_indicadora_id, codigo, visitante_hash
  ) values (
    v_empresa_id, v_codigo, v_hash
  );

  return true;
end;
$$;

-- Vincula a empresa recem criada ao codigo capturado no cadastro.
-- Somente o administrador da empresa indicada pode chamar.
create or replace function public.vincular_indicacao_empresa(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_empresa_indicada_id uuid := public.indicacao_empresa_admin_atual();
  v_empresa_indicadora_id uuid;
  v_motivo text;
  v_indicacao public.indicacoes%rowtype;
begin
  if v_empresa_indicada_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'sem_permissao');
  end if;

  if v_codigo !~ '^[A-Z0-9][A-Z0-9-]{5,19}$' then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  end if;

  select empresa_id into v_empresa_indicadora_id
  from public.indicacao_codigos
  where codigo = v_codigo
    and ativo = true;

  if v_empresa_indicadora_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  end if;

  select * into v_indicacao
  from public.indicacoes
  where empresa_indicada_id = v_empresa_indicada_id;

  if found then
    return jsonb_build_object(
      'ok', v_indicacao.empresa_indicadora_id = v_empresa_indicadora_id,
      'motivo', case
        when v_indicacao.empresa_indicadora_id = v_empresa_indicadora_id
          then 'ja_vinculada'
        else 'empresa_ja_indicada'
      end,
      'status', v_indicacao.status
    );
  end if;

  v_motivo := public.indicacao_motivo_bloqueio(
    v_empresa_indicadora_id,
    v_empresa_indicada_id,
    null,
    true
  );

  if v_motivo is not null then
    return jsonb_build_object('ok', false, 'motivo', v_motivo);
  end if;

  insert into public.indicacoes (
    empresa_indicadora_id, empresa_indicada_id, codigo, status
  ) values (
    v_empresa_indicadora_id, v_empresa_indicada_id, v_codigo, 'cadastrada'
  )
  on conflict (empresa_indicada_id) do nothing
  returning * into v_indicacao;

  if v_indicacao.id is null then
    return jsonb_build_object('ok', false, 'motivo', 'empresa_ja_indicada');
  end if;

  return jsonb_build_object(
    'ok', true,
    'motivo', 'vinculada',
    'status', v_indicacao.status,
    'desconto_amigo_percentual', 10,
    'valor_anual_com_desconto', 627.30
  );
end;
$$;

create or replace function public.obter_painel_indicacao()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_empresa_id uuid := public.indicacao_empresa_admin_atual();
  v_codigo text;
  v_resultado jsonb;
begin
  if v_empresa_id is null then
    raise exception 'Somente o administrador da empresa pode ver o Indique e Ganhe.';
  end if;

  perform public.indicacao_atualizar_estados(v_empresa_id);
  v_codigo := public.indicacao_garantir_codigo(v_empresa_id);

  select jsonb_build_object(
    'codigo', v_codigo,
    'cliques', (
      select count(*) from public.indicacao_cliques
      where empresa_indicadora_id = v_empresa_id
    ),
    'amigos_cadastrados', (
      select count(*) from public.indicacoes
      where empresa_indicadora_id = v_empresa_id
        and status in ('cadastrada', 'paga', 'credito_liberado')
    ),
    'amigos_pagos', (
      select count(*) from public.indicacoes
      where empresa_indicadora_id = v_empresa_id
        and status in ('paga', 'credito_liberado')
    ),
    'credito_disponivel', public.indicacao_credito_disponivel(v_empresa_id),
    'credito_pendente', coalesce((
      select sum(valor_restante)
      from public.indicacao_creditos
      where empresa_id = v_empresa_id
        and status = 'pendente'
        and libera_em > now()
    ), 0),
    'credito_reservado', coalesce((
      select sum(u.valor)
      from public.indicacao_credito_usos u
      join public.indicacao_creditos c on c.id = u.credito_id
      where c.empresa_id = v_empresa_id
        and u.status = 'reservado'
    ), 0),
    'credito_usado', coalesce((
      select sum(u.valor)
      from public.indicacao_credito_usos u
      join public.indicacao_creditos c on c.id = u.credito_id
      where c.empresa_id = v_empresa_id
        and u.status = 'confirmado'
    ), 0),
    'teto_por_anual', 348.50,
    'valor_por_amigo', 69.70,
    'indicados', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'empresa', e.nome_fantasia,
          'status', i.status,
          'cadastrado_em', i.criado_em,
          'pago_em', i.pago_em,
          'libera_em', i.libera_em
        )
        order by i.criado_em desc
      )
      from public.indicacoes i
      join public.empresas e on e.id = i.empresa_indicada_id
      where i.empresa_indicadora_id = v_empresa_id
    ), '[]'::jsonb),
    'creditos', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'valor_original', c.valor_original,
          'valor_restante', c.valor_restante,
          'status', c.status,
          'libera_em', c.libera_em,
          'expira_em', c.expira_em
        )
        order by c.expira_em asc
      )
      from public.indicacao_creditos c
      where c.empresa_id = v_empresa_id
    ), '[]'::jsonb)
  ) into v_resultado;

  return v_resultado;
end;
$$;

-- Resumo somente para mostrar na tela de planos. O checkout recalcula
-- tudo no servidor e nao aceita estes valores de volta.
create or replace function public.obter_resumo_desconto_indicacao()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_empresa_id uuid := public.indicacao_empresa_admin_atual();
  v_desconto_amigo numeric(12,2) := 0;
  v_credito_disponivel numeric(12,2) := 0;
  v_desconto_credito numeric(12,2) := 0;
begin
  if v_empresa_id is null then
    return jsonb_build_object(
      'desconto_amigo', 0,
      'credito_disponivel', 0,
      'desconto_credito', 0,
      'valor_anual', 697.00,
      'valor_final_anual', 697.00
    );
  end if;

  perform public.indicacao_atualizar_estados(v_empresa_id);

  if exists (
    select 1
    from public.indicacoes i
    where i.empresa_indicada_id = v_empresa_id
      and i.status = 'cadastrada'
      and public.indicacao_motivo_bloqueio(
        i.empresa_indicadora_id, i.empresa_indicada_id, null, false
      ) is null
  ) then
    v_desconto_amigo := 69.70;
  end if;

  v_credito_disponivel := public.indicacao_credito_disponivel(v_empresa_id);
  v_desconto_credito := least(
    v_credito_disponivel,
    348.50 - v_desconto_amigo
  );

  return jsonb_build_object(
    'desconto_amigo', v_desconto_amigo,
    'credito_disponivel', v_credito_disponivel,
    'desconto_credito', v_desconto_credito,
    'valor_anual', 697.00,
    'valor_final_anual', 697.00 - v_desconto_amigo - v_desconto_credito
  );
end;
$$;

-- Servidor: prepara uma intencao de checkout com desconto calculado e
-- creditos reservados. Reutiliza intencao ativa para clique duplo nao
-- reservar o mesmo credito duas vezes.
create or replace function public.preparar_checkout_indicacao(
  p_empresa_id uuid,
  p_plano text,
  p_usuario_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valor_original numeric(12,2);
  v_desconto_amigo numeric(12,2) := 0;
  v_desconto_credito numeric(12,2) := 0;
  v_eh_admin boolean := false;
  v_intencao public.indicacao_checkout_intencoes%rowtype;
  v_credito record;
  v_restante_reservar numeric(12,2);
  v_valor_reserva numeric(12,2);
begin
  if p_plano not in ('mensal', 'anual') then
    raise exception 'Plano invalido.';
  end if;

  if not exists (select 1 from public.empresas where id = p_empresa_id) then
    raise exception 'Empresa nao encontrada.';
  end if;

  perform public.indicacao_atualizar_estados(p_empresa_id);

  select * into v_intencao
  from public.indicacao_checkout_intencoes
  where empresa_id = p_empresa_id
    and plano = p_plano
    and status = 'criada'
    and expira_em > now()
    and (
      usuario_id = p_usuario_id
      or desconto_amigo + desconto_credito > 0
    )
  order by criado_em desc
  limit 1
  for update;

  if found then
    return jsonb_build_object(
      'intencao_id', v_intencao.id,
      'empresa_id', v_intencao.empresa_id,
      'plano', v_intencao.plano,
      'valor_original', v_intencao.valor_original,
      'desconto_amigo', v_intencao.desconto_amigo,
      'desconto_credito', v_intencao.desconto_credito,
      'valor_final', v_intencao.valor_final,
      'mp_preference_id', v_intencao.mp_preference_id,
      'mp_init_point', v_intencao.mp_init_point,
      'expira_em', v_intencao.expira_em,
      'reutilizada', true
    );
  end if;

  v_valor_original := case when p_plano = 'anual' then 697.00 else 97.00 end;

  select exists (
    select 1
    from public.usuarios
    where id = p_usuario_id
      and empresa_id = p_empresa_id
      and cargo = 'Administrador'
      and status = 'ativo'
  ) into v_eh_admin;

  if p_plano = 'anual' and v_eh_admin then
    if exists (
      select 1
      from public.indicacoes i
      where i.empresa_indicada_id = p_empresa_id
        and i.status = 'cadastrada'
        and public.indicacao_motivo_bloqueio(
          i.empresa_indicadora_id, i.empresa_indicada_id, null, false
        ) is null
    ) then
      v_desconto_amigo := 69.70;
    end if;

    v_desconto_credito := least(
      public.indicacao_credito_disponivel(p_empresa_id),
      348.50 - v_desconto_amigo
    );
  end if;

  insert into public.indicacao_checkout_intencoes (
    empresa_id,
    usuario_id,
    plano,
    valor_original,
    desconto_amigo,
    desconto_credito,
    valor_final,
    expira_em
  ) values (
    p_empresa_id,
    p_usuario_id,
    p_plano,
    v_valor_original,
    v_desconto_amigo,
    v_desconto_credito,
    v_valor_original - v_desconto_amigo - v_desconto_credito,
    now() + interval '24 hours'
  )
  returning * into v_intencao;

  v_restante_reservar := v_desconto_credito;

  if v_restante_reservar > 0 then
    for v_credito in
      select *
      from public.indicacao_creditos
      where empresa_id = p_empresa_id
        and status in ('pendente', 'disponivel')
        and libera_em <= now()
        and expira_em > now()
        and valor_restante > 0
      order by expira_em asc, criado_em asc
      for update
    loop
      exit when v_restante_reservar <= 0;
      v_valor_reserva := least(v_credito.valor_restante, v_restante_reservar);

      insert into public.indicacao_credito_usos (
        intencao_id, credito_id, valor, status
      ) values (
        v_intencao.id, v_credito.id, v_valor_reserva, 'reservado'
      );

      update public.indicacao_creditos
      set valor_restante = valor_restante - v_valor_reserva,
          status = case
            when valor_restante - v_valor_reserva = 0 then 'reservado'
            else 'disponivel'
          end,
          atualizado_em = now()
      where id = v_credito.id;

      v_restante_reservar := v_restante_reservar - v_valor_reserva;
    end loop;

    if v_restante_reservar > 0 then
      raise exception 'Credito de indicacao insuficiente para reservar.';
    end if;
  end if;

  return jsonb_build_object(
    'intencao_id', v_intencao.id,
    'empresa_id', v_intencao.empresa_id,
    'plano', v_intencao.plano,
    'valor_original', v_intencao.valor_original,
    'desconto_amigo', v_intencao.desconto_amigo,
    'desconto_credito', v_intencao.desconto_credito,
    'valor_final', v_intencao.valor_final,
    'mp_preference_id', v_intencao.mp_preference_id,
    'mp_init_point', v_intencao.mp_init_point,
    'expira_em', v_intencao.expira_em,
    'reutilizada', false
  );
end;
$$;

create or replace function public.registrar_preferencia_checkout_indicacao(
  p_intencao_id uuid,
  p_mp_preference_id text,
  p_mp_init_point text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_atualizados integer;
begin
  update public.indicacao_checkout_intencoes
  set mp_preference_id = p_mp_preference_id,
      mp_init_point = p_mp_init_point,
      atualizado_em = now()
  where id = p_intencao_id
    and status = 'criada';

  get diagnostics v_atualizados = row_count;
  return v_atualizados > 0;
end;
$$;

create or replace function public.cancelar_checkout_indicacao(p_intencao_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select public.indicacao_liberar_reserva(p_intencao_id, 'cancelada')
$$;

create or replace function public.obter_intencao_checkout_indicacao(p_intencao_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'intencao_id', id,
    'empresa_id', empresa_id,
    'plano', plano,
    'valor_original', valor_original,
    'desconto_amigo', desconto_amigo,
    'desconto_credito', desconto_credito,
    'valor_final', valor_final,
    'status', status,
    'pagamento_id', pagamento_id,
    'expira_em', expira_em
  )
  from public.indicacao_checkout_intencoes
  where id = p_intencao_id
$$;

-- Processa a primeira compra anual da empresa indicada e cria o credito
-- pendente de quem indicou. Chamado apenas pelo webhook no servidor.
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
    69.70,
    69.70,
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

create or replace function public.confirmar_pagamento_indicacao(
  p_intencao_id uuid,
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
  v_intencao public.indicacao_checkout_intencoes%rowtype;
  v_uso record;
  v_resultado_indicacao jsonb := jsonb_build_object('ok', true, 'motivo', 'sem_indicacao');
begin
  select * into v_intencao
  from public.indicacao_checkout_intencoes
  where id = p_intencao_id
  for update;

  if not found then
    raise exception 'Intencao de checkout nao encontrada.';
  end if;

  if v_intencao.status = 'paga' then
    if v_intencao.pagamento_id = p_pagamento_id
       and v_intencao.valor_final = p_valor_pago then
      return jsonb_build_object('ok', true, 'motivo', 'ja_confirmado');
    end if;
    raise exception 'Intencao de checkout ja paga com outro pagamento.';
  end if;

  if v_intencao.status = 'estornada' then
    raise exception 'Intencao de checkout estornada.';
  end if;

  if v_intencao.valor_final <> p_valor_pago then
    raise exception 'Valor pago diferente do valor calculado no servidor.';
  end if;

  -- Se a intencao expirou ou foi cancelada, mas o Mercado Pago aprovou
  -- o pagamento pelo link antigo, o pagamento real e honrado. As
  -- reservas liberadas sao confirmadas se o credito ainda estiver livre.
  for v_uso in
    select *
    from public.indicacao_credito_usos
    where intencao_id = p_intencao_id
      and status in ('reservado', 'liberado')
    for update
  loop
    if v_uso.status = 'liberado' then
      update public.indicacao_creditos
      set valor_restante = valor_restante - v_uso.valor,
          status = case
            when valor_restante - v_uso.valor = 0 then 'usado'
            when expira_em <= now() then 'expirado'
            else status
          end,
          usado_em = case
            when valor_restante - v_uso.valor = 0 then p_pago_em
            else usado_em
          end,
          atualizado_em = now()
      where id = v_uso.credito_id
        and status in ('pendente', 'disponivel', 'reservado', 'expirado')
        and valor_restante >= v_uso.valor;

      if not found then
        raise exception 'Credito reservado nao esta mais disponivel para confirmar o pagamento.';
      end if;
    else
      update public.indicacao_creditos
      set status = case
            when valor_restante = 0 then 'usado'
            when expira_em <= now() then 'expirado'
            else 'disponivel'
          end,
          usado_em = case when valor_restante = 0 then p_pago_em else usado_em end,
          atualizado_em = now()
      where id = v_uso.credito_id
        and status <> 'cancelado';

      if not found then
        raise exception 'Credito reservado foi cancelado antes da confirmacao.';
      end if;
    end if;

    update public.indicacao_credito_usos
    set status = 'confirmado', atualizado_em = now()
    where intencao_id = v_uso.intencao_id
      and credito_id = v_uso.credito_id;
  end loop;

  update public.indicacao_checkout_intencoes
  set status = 'paga',
      pagamento_id = p_pagamento_id,
      pago_em = p_pago_em,
      atualizado_em = now()
  where id = p_intencao_id;

  if v_intencao.plano = 'anual' then
    v_resultado_indicacao := public.indicacao_processar_primeiro_anual(
      v_intencao.empresa_id,
      p_pagamento_id,
      p_valor_pago,
      v_intencao.desconto_amigo,
      p_pago_em
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'motivo', 'confirmado',
    'indicacao', v_resultado_indicacao
  );
end;
$$;

-- Links antigos, criados antes desta migration, nao tem intencao.
-- O webhook chama esta funcao somente para valor anual cheio ou com o
-- desconto do amigo ja conferido no servidor.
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
  v_intencao_id uuid;
begin
  if p_plano <> 'anual' then
    return jsonb_build_object('ok', true, 'motivo', 'plano_sem_indicacao');
  end if;

  if p_valor_pago = 697.00 then
    v_desconto_amigo := 0;
  elsif p_valor_pago = 627.30 then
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
    697.00,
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
create or replace function public.cancelar_pagamento_indicacao(
  p_pagamento_id text,
  p_motivo text default 'estorno'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_intencao public.indicacao_checkout_intencoes%rowtype;
  v_indicacao public.indicacoes%rowtype;
  v_credito public.indicacao_creditos%rowtype;
  v_uso record;
  v_intencao_reserva record;
begin
  select * into v_intencao
  from public.indicacao_checkout_intencoes
  where pagamento_id = p_pagamento_id
  for update;

  if found and v_intencao.status = 'criada' then
    perform public.indicacao_liberar_reserva(v_intencao.id, 'cancelada');
  elsif found and v_intencao.status = 'paga' then
    for v_uso in
      select *
      from public.indicacao_credito_usos
      where intencao_id = v_intencao.id
        and status = 'confirmado'
      for update
    loop
      update public.indicacao_creditos
      set valor_restante = least(valor_original, valor_restante + v_uso.valor),
          status = case
            when status = 'cancelado' then 'cancelado'
            when expira_em <= now() then 'expirado'
            when libera_em > now() then 'pendente'
            else 'disponivel'
          end,
          usado_em = case
            when valor_restante + v_uso.valor > 0 then null
            else usado_em
          end,
          atualizado_em = now()
      where id = v_uso.credito_id;

      update public.indicacao_credito_usos
      set status = 'estornado', atualizado_em = now()
      where intencao_id = v_uso.intencao_id
        and credito_id = v_uso.credito_id;
    end loop;

    update public.indicacao_checkout_intencoes
    set status = 'estornada', atualizado_em = now()
    where id = v_intencao.id;
  end if;

  select * into v_indicacao
  from public.indicacoes
  where pagamento_id = p_pagamento_id
  for update;

  if found and v_indicacao.status in ('paga', 'credito_liberado') then
    select * into v_credito
    from public.indicacao_creditos
    where indicacao_id = v_indicacao.id
    for update;

    if found then
      -- Cancela checkouts ainda nao pagos que reservaram este credito.
      for v_intencao_reserva in
        select distinct intencao_id
        from public.indicacao_credito_usos
        where credito_id = v_credito.id
          and status = 'reservado'
      loop
        perform public.indicacao_liberar_reserva(
          v_intencao_reserva.intencao_id,
          'cancelada'
        );
      end loop;

      update public.indicacao_creditos
      set valor_restante = 0,
          status = 'cancelado',
          cancelado_em = now(),
          motivo_cancelamento = coalesce(nullif(trim(p_motivo), ''), 'estorno'),
          atualizado_em = now()
      where id = v_credito.id;
    end if;

    update public.indicacoes
    set status = 'cancelada',
        motivo_recusa = coalesce(nullif(trim(p_motivo), ''), 'estorno'),
        atualizado_em = now()
    where id = v_indicacao.id;
  end if;

  return jsonb_build_object('ok', true, 'motivo', 'estorno_processado');
end;
$$;

revoke all on function public.indicacao_normalizar_documento(text) from public, anon, authenticated;
revoke all on function public.indicacao_normalizar_email(text) from public, anon, authenticated;
revoke all on function public.indicacao_empresa_admin_atual() from public, anon, authenticated;
revoke all on function public.indicacao_gerar_codigo() from public, anon, authenticated;
revoke all on function public.indicacao_garantir_codigo(uuid) from public, anon, authenticated;
revoke all on function public.indicacao_criar_codigo_empresa_nova() from public, anon, authenticated;
revoke all on function public.indicacao_liberar_reserva(uuid, text) from public, anon, authenticated;
revoke all on function public.indicacao_atualizar_estados(uuid) from public, anon, authenticated;
revoke all on function public.indicacao_credito_disponivel(uuid) from public, anon, authenticated;
revoke all on function public.indicacao_empresa_ja_pagou_anual(uuid, text) from public, anon, authenticated;
revoke all on function public.indicacao_motivo_bloqueio(uuid, uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.indicacao_processar_primeiro_anual(uuid, text, numeric, numeric, timestamptz) from public, anon, authenticated;

revoke all on function public.registrar_clique_indicacao(text, text) from public;
grant execute on function public.registrar_clique_indicacao(text, text) to anon, authenticated;

revoke all on function public.vincular_indicacao_empresa(text) from public, anon;
grant execute on function public.vincular_indicacao_empresa(text) to authenticated;

revoke all on function public.obter_painel_indicacao() from public, anon;
grant execute on function public.obter_painel_indicacao() to authenticated;

revoke all on function public.obter_resumo_desconto_indicacao() from public, anon;
grant execute on function public.obter_resumo_desconto_indicacao() to authenticated;

revoke all on function public.preparar_checkout_indicacao(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.preparar_checkout_indicacao(uuid, text, uuid) to service_role;

revoke all on function public.registrar_preferencia_checkout_indicacao(uuid, text, text) from public, anon, authenticated;
grant execute on function public.registrar_preferencia_checkout_indicacao(uuid, text, text) to service_role;

revoke all on function public.cancelar_checkout_indicacao(uuid) from public, anon, authenticated;
grant execute on function public.cancelar_checkout_indicacao(uuid) to service_role;

revoke all on function public.obter_intencao_checkout_indicacao(uuid) from public, anon, authenticated;
grant execute on function public.obter_intencao_checkout_indicacao(uuid) to service_role;

revoke all on function public.confirmar_pagamento_indicacao(uuid, text, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.confirmar_pagamento_indicacao(uuid, text, numeric, timestamptz) to service_role;

revoke all on function public.registrar_pagamento_indicacao_legado(uuid, text, text, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.registrar_pagamento_indicacao_legado(uuid, text, text, numeric, timestamptz) to service_role;

revoke all on function public.cancelar_pagamento_indicacao(text, text) from public, anon, authenticated;
grant execute on function public.cancelar_pagamento_indicacao(text, text) to service_role;

comment on table public.indicacoes is
  'Indicacao de uma empresa nova por outra empresa. Uma empresa indicada gera credito uma unica vez.';
comment on table public.indicacao_creditos is
  'Credito de R$ 69,70 por amigo no anual, liberado apos 7 dias e valido por 12 meses.';
comment on table public.indicacao_checkout_intencoes is
  'Valor calculado no servidor antes da preferencia do Mercado Pago, com creditos reservados.';
