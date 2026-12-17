-- BOAMEC: convites de usuarios para a mesma empresa e permissao
-- separada para gerenciar usuarios.
--
-- Esta migration e idempotente e nao depende das migrations pendentes
-- 202612090007, 202612100009, 202612100010 ou 202612100011. Ela nao
-- altera as tabelas criadas por essas migrations.
--
-- Seguranca:
-- - a permissao 'usuarios' controla a lista e a escrita direta em
--   public.usuarios, alem dos logs de acesso e da auditoria;
-- - 'configuracoes' continua controlando os dados da empresa;
-- - um trigger impede escalada de privilegio por escrita direta e
--   protege o ultimo administrador ativo da empresa;
-- - a RPC registrar_acesso_usuario() so atualiza o ultimo acesso e o
--   aceite do convite do proprio usuario autenticado.

alter table public.usuarios
  add column if not exists convite_pendente boolean not null default false,
  add column if not exists convite_enviado_em timestamptz,
  add column if not exists convite_aceito_em timestamptz;

comment on column public.usuarios.convite_pendente is
  'Verdadeiro enquanto o usuario convidado ainda nao definiu a senha e entrou no sistema.';
comment on column public.usuarios.convite_enviado_em is
  'Data e hora do ultimo convite enviado pelo Supabase Auth.';
comment on column public.usuarios.convite_aceito_em is
  'Data e hora em que o usuario convidado concluiu o primeiro acesso.';

-- Quem ja administrava o sistema nao pode perder o acesso ao modulo de
-- usuarios quando a permissao passa a ser separada de configuracoes.
update public.usuarios
set permissoes = array_append(permissoes, 'usuarios')
where (cargo = 'Administrador' or 'configuracoes' = any (permissoes))
  and not ('usuarios' = any (permissoes));

create or replace function public.usuario_tem_alguma_permissao(permissoes_necessarias text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.usuarios
    where id = auth.uid()
      and status = 'ativo'
      and (
        cargo = 'Administrador'
        or permissoes && permissoes_necessarias
      )
  )
$$;

revoke all on function public.usuario_tem_alguma_permissao(text[]) from public;
grant execute on function public.usuario_tem_alguma_permissao(text[]) to authenticated;

-- O usuario convidado usa esta RPC depois de definir a senha. Ela nao
-- recebe parametros e nao permite alterar cargo, empresa ou permissoes.
create or replace function public.registrar_acesso_usuario()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_atualizados integer;
begin
  if v_user_id is null then
    return false;
  end if;

  update public.usuarios
  set ultimo_login = now(),
      convite_pendente = false,
      convite_aceito_em = coalesce(convite_aceito_em, now())
  where id = v_user_id
    and status = 'ativo';

  get diagnostics v_atualizados = row_count;
  return v_atualizados > 0;
end;
$$;

revoke all on function public.registrar_acesso_usuario() from public;
grant execute on function public.registrar_acesso_usuario() to authenticated;

-- Protecoes que valem tambem para escrita direta via PostgREST. O
-- endpoint de convites usa service_role no servidor e faz as mesmas
-- validacoes antes de gravar; auth.uid() e nulo nesse caminho e em
-- operacoes administrativas feitas no SQL Editor.
create or replace function public.proteger_usuarios_empresa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_chamador public.usuarios%rowtype;
  v_outros_admins integer;
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
       or new.empresa_id is distinct from old.empresa_id
       or lower(new.email) is distinct from lower(old.email) then
      raise exception 'Nao e permitido transferir um usuario para outra empresa ou trocar o e-mail do acesso.';
    end if;

    if old.cargo = 'Administrador'
       and old.status = 'ativo'
       and (new.cargo <> 'Administrador' or new.status <> 'ativo') then
      select count(*) into v_outros_admins
      from public.usuarios
      where empresa_id = old.empresa_id
        and id <> old.id
        and cargo = 'Administrador'
        and status = 'ativo';

      if v_outros_admins = 0 then
        raise exception 'A empresa precisa manter pelo menos um administrador ativo.';
      end if;
    end if;
  elsif tg_op = 'DELETE' then
    if old.cargo = 'Administrador' and old.status = 'ativo' then
      select count(*) into v_outros_admins
      from public.usuarios
      where empresa_id = old.empresa_id
        and id <> old.id
        and cargo = 'Administrador'
        and status = 'ativo';

      if v_outros_admins = 0 then
        raise exception 'A empresa precisa manter pelo menos um administrador ativo.';
      end if;
    end if;
    return old;
  end if;

  -- Atualizacoes nao sensiveis, como ultimo_login e aceite do convite
  -- pela RPC registrar_acesso_usuario(), nao exigem permissao de
  -- gerenciar usuarios.
  if tg_op = 'UPDATE'
     and new.cargo is not distinct from old.cargo
     and new.permissoes is not distinct from old.permissoes
     and new.status is not distinct from old.status then
    return new;
  end if;

  -- Sem usuario autenticado, a chamada veio do servidor com
  -- service_role ou de uma operacao administrativa no banco.
  if auth.uid() is null then
    return new;
  end if;

  select * into v_chamador
  from public.usuarios
  where id = auth.uid()
    and status = 'ativo';

  -- No primeiro cadastro, a RPC criar_empresa_trial insere o proprio
  -- usuario como administrador de uma empresa nova. A RLS impede que
  -- esse caminho seja usado para entrar em uma empresa existente.
  if not found then
    if tg_op = 'INSERT' and new.id = auth.uid() then
      return new;
    end if;
    raise exception 'Usuario sem acesso ativo a uma empresa.';
  end if;

  if v_chamador.empresa_id <> new.empresa_id then
    raise exception 'Nao e permitido gerenciar usuarios de outra empresa.';
  end if;

  if v_chamador.cargo = 'Administrador' then
    return new;
  end if;

  if not ('usuarios' = any (v_chamador.permissoes)) then
    raise exception 'Sem permissao para gerenciar usuarios.';
  end if;

  if new.cargo = 'Administrador'
     or (tg_op = 'UPDATE' and old.cargo = 'Administrador')
     or 'usuarios' = any (new.permissoes) then
    raise exception 'Somente um administrador pode criar ou alterar administradores e conceder a permissao de usuarios.';
  end if;

  if exists (
    select 1
    from unnest(new.permissoes) as permissao_solicitada
    where not (permissao_solicitada = any (v_chamador.permissoes))
  ) then
    raise exception 'Nao e permitido conceder uma permissao que voce nao possui.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_usuarios_protecao on public.usuarios;
create trigger trg_usuarios_protecao
  before insert or update or delete on public.usuarios
  for each row execute function public.proteger_usuarios_empresa();

-- Novos administradores criados pela RPC de onboarding ja nascem com a
-- permissao separada de usuarios registrada no perfil.
create or replace function public.criar_empresa_trial(
  p_nome_fantasia text,
  p_razao_social text default null,
  p_cnpj text default null,
  p_telefone text default null,
  p_email text default null,
  p_usuario_nome text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_empresa_id uuid;
  v_user_id uuid := auth.uid();
  v_email text;
begin
  if v_user_id is null then
    raise exception 'Usuario nao autenticado';
  end if;

  if exists (select 1 from public.usuarios where id = v_user_id) then
    raise exception 'Usuario ja vinculado a uma empresa';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  insert into public.empresas (
    nome_fantasia,
    razao_social,
    cnpj,
    telefone,
    email,
    plano,
    status,
    data_vencimento,
    criado_por
  )
  values (
    p_nome_fantasia,
    p_razao_social,
    p_cnpj,
    p_telefone,
    coalesce(p_email, v_email),
    'trial',
    'trial',
    now() + interval '30 days',
    v_user_id
  )
  returning id into v_empresa_id;

  insert into public.usuarios (
    id,
    empresa_id,
    nome,
    email,
    cargo,
    permissoes,
    status,
    criado_por
  )
  values (
    v_user_id,
    v_empresa_id,
    coalesce(p_usuario_nome, split_part(v_email, '@', 1)),
    v_email,
    'Administrador',
    array['inicio','agenda','os','clientes','financeiro','mecanicos','produtos','relatorios','configuracoes','usuarios']::text[],
    'ativo',
    v_user_id
  );

  insert into public.assinaturas (
    empresa_id,
    data_inicio,
    data_fim,
    status,
    plano,
    valor,
    criado_por
  )
  values (
    v_empresa_id,
    now(),
    now() + interval '30 days',
    'trial',
    'trial',
    0,
    v_user_id
  );

  return v_empresa_id;
end;
$$;

-- Usuarios, logs e auditoria passam a exigir a permissao 'usuarios'.
-- Empresas continua exigindo 'configuracoes' na politica existente.
alter table public.usuarios enable row level security;

drop policy if exists usuarios_select on public.usuarios;
create policy usuarios_select on public.usuarios
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and (id = auth.uid() or public.usuario_tem_permissao('usuarios'))
  );

drop policy if exists usuarios_write on public.usuarios;
create policy usuarios_write on public.usuarios
  for all to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.usuario_tem_permissao('usuarios')
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.usuario_tem_permissao('usuarios')
  );

do $$
begin
  if to_regclass('public.logs_acesso') is not null then
    execute 'alter table public.logs_acesso enable row level security';
    execute 'drop policy if exists logs_select on public.logs_acesso';
    execute $policy$
      create policy logs_select on public.logs_acesso
        for select to authenticated
        using (
          empresa_id = public.usuario_empresa_id()
          and public.usuario_tem_permissao('usuarios')
        )
    $policy$;
  end if;

  if to_regclass('public.auditoria_alteracoes') is not null then
    execute 'alter table public.auditoria_alteracoes enable row level security';
    execute 'drop policy if exists auditoria_select on public.auditoria_alteracoes';
    execute $policy$
      create policy auditoria_select on public.auditoria_alteracoes
        for select to authenticated
        using (
          empresa_id = public.usuario_empresa_id()
          and public.usuario_tem_permissao('usuarios')
        )
    $policy$;
  end if;
end $$;

-- Dependencias de leitura entre modulos. A leitura pode ser liberada
-- para quem precisa consultar dados em outro fluxo, mas a escrita
-- continua restrita ao modulo dono dos dados.
do $$
declare
  v_tabela text;
begin
  foreach v_tabela in array array['clientes', 'veiculos', 'agenda', 'produtos', 'mecanicos'] loop
    if to_regclass('public.' || v_tabela) is not null then
      execute format('alter table public.%I enable row level security', v_tabela);
      execute format('drop policy if exists %I on public.%I', v_tabela || '_tenant_all', v_tabela);
      execute format('drop policy if exists %I on public.%I', v_tabela || '_select', v_tabela);
      execute format('drop policy if exists %I on public.%I', v_tabela || '_insert', v_tabela);
      execute format('drop policy if exists %I on public.%I', v_tabela || '_update', v_tabela);
      execute format('drop policy if exists %I on public.%I', v_tabela || '_delete', v_tabela);
    end if;
  end loop;
end $$;

-- Clientes e veiculos: leitura para Clientes, Agenda e Ordens;
-- escrita somente para Clientes.
create policy clientes_select on public.clientes
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['clientes', 'agenda', 'os'])
  );
create policy clientes_insert on public.clientes
  for insert to authenticated
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );
create policy clientes_update on public.clientes
  for update to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );
create policy clientes_delete on public.clientes
  for delete to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );

create policy veiculos_select on public.veiculos
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['clientes', 'agenda', 'os'])
  );
create policy veiculos_insert on public.veiculos
  for insert to authenticated
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );
create policy veiculos_update on public.veiculos
  for update to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );
create policy veiculos_delete on public.veiculos
  for delete to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('clientes')
  );

-- Agenda: a permissao propria passa a valer. 'clientes' continua
-- aceito para nao quebrar perfis antigos que dependiam da regra
-- anterior, na qual a agenda era controlada pelo modulo Clientes.
create policy agenda_select on public.agenda
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['agenda', 'clientes'])
  );
create policy agenda_insert on public.agenda
  for insert to authenticated
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['agenda', 'clientes'])
  );
create policy agenda_update on public.agenda
  for update to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['agenda', 'clientes'])
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['agenda', 'clientes'])
  );
create policy agenda_delete on public.agenda
  for delete to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['agenda', 'clientes'])
  );

-- Produtos: leitura para Produtos e Ordens; escrita somente Produtos.
create policy produtos_select on public.produtos
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['produtos', 'os'])
  );
create policy produtos_insert on public.produtos
  for insert to authenticated
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('produtos')
  );
create policy produtos_update on public.produtos
  for update to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('produtos')
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('produtos')
  );
create policy produtos_delete on public.produtos
  for delete to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('produtos')
  );

-- Mecanicos: leitura para Mecanicos e Ordens; escrita somente
-- Mecanicos.
create policy mecanicos_select on public.mecanicos
  for select to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_alguma_permissao(array['mecanicos', 'os'])
  );
create policy mecanicos_insert on public.mecanicos
  for insert to authenticated
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('mecanicos')
  );
create policy mecanicos_update on public.mecanicos
  for update to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('mecanicos')
  )
  with check (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('mecanicos')
  );
create policy mecanicos_delete on public.mecanicos
  for delete to authenticated
  using (
    empresa_id = public.usuario_empresa_id()
    and public.assinatura_empresa_ativa(empresa_id)
    and public.usuario_tem_permissao('mecanicos')
  );

-- A baixa de estoque usada pelo PDV e uma RPC security definer. Ela
-- precisa validar empresa, assinatura e permissao explicitamente,
-- porque security definer nao passa pelas politicas RLS da tabela.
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
  if auth.uid() is null
     or p_empresa_id is distinct from public.usuario_empresa_id()
     or not public.assinatura_empresa_ativa(p_empresa_id)
     or not public.usuario_tem_alguma_permissao(array['os', 'produtos']) then
    raise exception 'Sem permissao para baixar estoque nesta empresa.';
  end if;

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

revoke all on function public.baixar_estoque_produto(uuid, uuid, numeric) from public;
grant execute on function public.baixar_estoque_produto(uuid, uuid, numeric) to authenticated;
