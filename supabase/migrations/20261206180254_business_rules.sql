-- DB Barbearia — 02: regras de negócio no banco
-- Todas as funções security definer usam search_path vazio e nomes qualificados.

-- ---------------------------------------------------------------------------
-- Autorização
-- ---------------------------------------------------------------------------
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'owner' and p.active
  );
$$;

create or replace function private.assert_owner()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Acesso restrito ao proprietário.' using errcode = '42501';
  end if;
end;
$$;

-- Primeiro acesso: o e-mail autorizado vira proprietário quando é confirmado,
-- e somente se ainda não existir um proprietário.
create or replace function private.grant_owner_on_confirm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if new.email_confirmed_at is null then
    return new;
  end if;
  select lower(owner_email) into v_email from private.bootstrap where id = 1;
  if v_email is null or lower(new.email) <> v_email then
    return new;
  end if;
  if exists (select 1 from public.profiles where role = 'owner') then
    return new;
  end if;
  insert into public.profiles (id, role, password_set) values (new.id, 'owner', false)
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_confirmed
after insert or update of email_confirmed_at on auth.users
for each row execute function private.grant_owner_on_confirm();

-- Diz à tela de primeiro acesso se ela ainda deve aparecer (sem expor o e-mail).
create or replace function public.owner_setup_state()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'owner_exists', exists (select 1 from public.profiles where role = 'owner'),
    'email_authorized', (select owner_email is not null from private.bootstrap where id = 1)
  );
$$;

-- Confere o e-mail informado na tela de primeiro acesso.
create or replace function public.owner_email_matches(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where role = 'owner')
     and exists (select 1 from private.bootstrap where id = 1 and lower(owner_email) = lower(trim(p_email)));
$$;

create or replace function public.mark_password_set()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set password_set = true where id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger services_touch before update on public.services for each row execute function private.touch_updated_at();
create trigger customers_touch before update on public.customers for each row execute function private.touch_updated_at();
create trigger appointments_touch before update on public.appointments for each row execute function private.touch_updated_at();
create trigger transactions_touch before update on public.financial_transactions for each row execute function private.touch_updated_at();
create trigger products_touch before update on public.products for each row execute function private.touch_updated_at();
create trigger settings_touch before update on public.barbershop_settings for each row execute function private.touch_updated_at();

create or replace function private.normalize_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(extensions.unaccent(trim(coalesce(p, ''))), '\s+', ' ', 'g'));
$$;

create or replace function private.local_date(p_ts timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select (p_ts at time zone 'America/Sao_Paulo')::date;
$$;

-- ---------------------------------------------------------------------------
-- Auditoria (sem dados pessoais)
-- ---------------------------------------------------------------------------
create or replace function private.audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
  v_row jsonb;
  v_fields text[];
begin
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_id := coalesce(v_row ->> 'id', v_row ->> 'weekday', v_row ->> 'date');
  if tg_op = 'UPDATE' then
    select array_agg(n.key order by n.key) into v_fields
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key not in ('updated_at');
    if v_fields is null then
      return new;
    end if;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, changed_fields)
  values (auth.uid(), lower(tg_op), tg_table_name, v_id, v_fields);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'barbershop_settings','site_highlights','gallery_images','testimonials','professionals',
    'service_categories','services','business_hours','business_hour_breaks','schedule_exceptions',
    'blocked_times','customers','appointments','appointment_payments','payment_methods',
    'financial_categories','financial_transactions','cash_closings','products','suppliers',
    'product_categories','inventory_movements','profiles'
  ] loop
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function private.audit()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Prontidão do agendamento online
-- ---------------------------------------------------------------------------
create or replace function public.booking_readiness()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.barbershop_settings;
  v_missing text[] := '{}';
begin
  select * into s from public.barbershop_settings where id = 1;
  if not exists (select 1 from public.professionals where active) then
    v_missing := array_append(v_missing, 'Cadastrar o profissional'::text);
  end if;
  if not exists (select 1 from public.services where active) then
    v_missing := array_append(v_missing, 'Cadastrar ao menos um serviço ativo'::text);
  end if;
  if not exists (select 1 from public.business_hours where is_open) then
    v_missing := array_append(v_missing, 'Definir os dias e horários de funcionamento'::text);
  end if;
  if s.slot_interval_minutes is null then
    v_missing := array_append(v_missing, 'Definir o intervalo entre horários exibidos'::text);
  end if;
  if s.min_advance_minutes is null then
    v_missing := array_append(v_missing, 'Definir a antecedência mínima'::text);
  end if;
  if s.max_advance_days is null then
    v_missing := array_append(v_missing, 'Definir até quantos dias à frente é possível agendar'::text);
  end if;
  return jsonb_build_object(
    'ready', cardinality(v_missing) = 0,
    'enabled', coalesce(s.booking_enabled, false),
    'active', coalesce(s.booking_enabled, false) and cardinality(v_missing) = 0,
    'missing', to_jsonb(v_missing)
  );
end;
$$;

create or replace function public.set_booking_enabled(p_enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r jsonb;
begin
  perform private.assert_owner();
  r := public.booking_readiness();
  if p_enabled and not (r ->> 'ready')::boolean then
    raise exception 'Configuração incompleta: %', array_to_string(array(select jsonb_array_elements_text(r -> 'missing')), '; ')
      using errcode = 'P0001';
  end if;
  update public.barbershop_settings set booking_enabled = p_enabled where id = 1;
  return public.booking_readiness();
end;
$$;

-- ---------------------------------------------------------------------------
-- Agendamentos: preenchimento e validações centrais (valem para o site e o painel)
-- ---------------------------------------------------------------------------
create or replace function private.appointment_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_service public.services;
  v_buffer integer;
begin
  if tg_op = 'INSERT' then
    select * into v_service from public.services where id = new.service_id;
    if v_service.id is null then
      raise exception 'Serviço não encontrado.' using errcode = 'P0001';
    end if;
    new.service_name := v_service.name;
    if new.price_cents is null then
      new.price_cents := v_service.price_cents;
    end if;
    if new.professional_id is null then
      select id into new.professional_id from public.professionals where active order by sort_order, created_at limit 1;
      if new.professional_id is null then
        raise exception 'Nenhum profissional ativo cadastrado.' using errcode = 'P0001';
      end if;
    end if;
  end if;

  if tg_op = 'UPDATE' and new.service_id is distinct from old.service_id then
    select * into v_service from public.services where id = new.service_id;
    if v_service.id is null then
      raise exception 'Serviço não encontrado.' using errcode = 'P0001';
    end if;
    new.service_name := v_service.name;
    if new.price_cents is not distinct from old.price_cents then
      new.price_cents := v_service.price_cents;
    end if;
  end if;

  -- Fim do atendimento: informado pelo painel ou calculado pela duração do serviço.
  if tg_op = 'INSERT' then
    if new.ends_at is null then
      new.ends_at := new.starts_at + make_interval(mins => v_service.duration_minutes);
    end if;
  elsif (new.starts_at is distinct from old.starts_at or new.service_id is distinct from old.service_id)
        and new.ends_at is not distinct from old.ends_at then
    select duration_minutes into v_service.duration_minutes from public.services where id = new.service_id;
    new.ends_at := new.starts_at + make_interval(mins => v_service.duration_minutes);
  end if;
  if new.ends_at <= new.starts_at then
    raise exception 'O horário de término deve ser depois do início.' using errcode = 'P0001';
  end if;

  -- Intervalo entre atendimentos: fixado quando o horário é definido (mudar a
  -- configuração depois não altera agendamentos existentes).
  if tg_op = 'INSERT' or new.ends_at is distinct from old.ends_at then
    select buffer_minutes into v_buffer from public.barbershop_settings where id = 1;
    new.occupied_until := new.ends_at + make_interval(mins => coalesce(v_buffer, 0));
  else
    new.occupied_until := old.occupied_until;
  end if;

  -- Bloqueios de agenda impedem agendamentos ativos no período.
  if new.status in ('pendente', 'confirmado')
     and (tg_op = 'INSERT' or new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at or old.status not in ('pendente', 'confirmado')) then
    if exists (
      select 1 from public.blocked_times b
      where (b.professional_id is null or b.professional_id = new.professional_id)
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
    ) then
      raise exception 'Este horário está bloqueado na agenda.' using errcode = 'P0001';
    end if;
  end if;

  -- Carimbos de status.
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status = 'confirmado' then new.confirmed_at := coalesce(new.confirmed_at, now()); end if;
    if new.status = 'concluido' then new.completed_at := coalesce(new.completed_at, now()); end if;
    if new.status = 'cancelado' then new.canceled_at := now(); end if;
  end if;
  return new;
end;
$$;

create trigger appointments_before_write
before insert or update on public.appointments
for each row execute function private.appointment_before_write();

-- ---------------------------------------------------------------------------
-- Disponibilidade pública
-- ---------------------------------------------------------------------------
create or replace function private.free_slots(p_service_id uuid, p_date date, p_ignore_advance boolean default false)
returns table (starts_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.barbershop_settings;
  v_service public.services;
  v_prof uuid;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_open time;
  v_close time;
  v_exc public.schedule_exceptions;
  v_bh public.business_hours;
  v_dow smallint;
  v_use_breaks boolean := true;
begin
  select * into s from public.barbershop_settings where id = 1;
  select * into v_service from public.services where id = p_service_id and active;
  select id into v_prof from public.professionals where active order by sort_order, created_at limit 1;
  if v_service.id is null or v_prof is null or s.slot_interval_minutes is null
     or s.min_advance_minutes is null or s.max_advance_days is null then
    return;
  end if;
  if p_date < v_today or p_date > v_today + s.max_advance_days then
    return;
  end if;

  select * into v_exc from public.schedule_exceptions where date = p_date;
  if v_exc.id is not null then
    if v_exc.kind = 'fechado' then
      return;
    end if;
    v_open := v_exc.opens_at;
    v_close := v_exc.closes_at;
    v_use_breaks := false;
  else
    v_dow := extract(dow from p_date)::smallint;
    select * into v_bh from public.business_hours where weekday = v_dow;
    if not coalesce(v_bh.is_open, false) then
      return;
    end if;
    v_open := v_bh.opens_at;
    v_close := v_bh.closes_at;
  end if;

  return query
  with candidates as (
    select ((p_date + g.t) at time zone 'America/Sao_Paulo') as st,
           ((p_date + g.t) at time zone 'America/Sao_Paulo') + make_interval(mins => v_service.duration_minutes) as en,
           g.t as local_t
    from generate_series(
      p_date + v_open,
      p_date + v_close - make_interval(mins => v_service.duration_minutes),
      make_interval(mins => s.slot_interval_minutes)
    ) as gs(ts)
    cross join lateral (select gs.ts::time as t) g
  )
  select c.st
  from candidates c
  where (p_ignore_advance or c.st >= now() + make_interval(mins => s.min_advance_minutes))
    and not (v_use_breaks and exists (
      select 1 from public.business_hour_breaks br
      where br.weekday = v_dow
        and (p_date + br.starts_at, p_date + br.ends_at) overlaps (p_date + c.local_t, p_date + c.local_t + make_interval(mins => v_service.duration_minutes))
    ))
    and not exists (
      select 1 from public.appointments a
      where a.professional_id = v_prof
        and a.status in ('pendente', 'confirmado', 'concluido')
        and tstzrange(a.starts_at, a.occupied_until, '[)') && tstzrange(c.st, c.en + make_interval(mins => s.buffer_minutes), '[)')
    )
    and not exists (
      select 1 from public.blocked_times b
      where (b.professional_id is null or b.professional_id = v_prof)
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(c.st, c.en, '[)')
    )
  order by c.st;
end;
$$;

-- Usada pelo site: só responde quando o agendamento online está ativo.
create or replace function public.get_available_slots(p_service_id uuid, p_date date)
returns table (starts_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.booking_readiness() ->> 'active')::boolean then
    return;
  end if;
  return query select f.starts_at from private.free_slots(p_service_id, p_date) f;
end;
$$;

-- Usada pelo painel para consultar disponibilidade (ignora a trava do site).
create or replace function public.admin_available_slots(p_service_id uuid, p_date date)
returns table (starts_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return query select f.starts_at from private.free_slots(p_service_id, p_date, true) f;
end;
$$;

-- Dias com pelo menos um horário livre (para o calendário do site).
create or replace function public.get_available_days(p_service_id uuid)
returns table (day date)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.barbershop_settings;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not (public.booking_readiness() ->> 'active')::boolean then
    return;
  end if;
  select * into s from public.barbershop_settings where id = 1;
  return query
  select d::date from generate_series(v_today, v_today + s.max_advance_days, interval '1 day') d
  where exists (select 1 from private.free_slots(p_service_id, d::date));
end;
$$;

-- ---------------------------------------------------------------------------
-- Agendamento público (sem login)
-- ---------------------------------------------------------------------------
create or replace function public.create_public_booking(
  p_service_id uuid,
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_consent boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s public.barbershop_settings;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_prof uuid;
  v_customer uuid;
  v_open integer;
  v_recent integer;
  v_appt public.appointments;
begin
  if not (public.booking_readiness() ->> 'active')::boolean then
    raise exception 'O agendamento online não está disponível no momento.' using errcode = 'P0001';
  end if;
  if not coalesce(p_consent, false) then
    raise exception 'É necessário aceitar a política de privacidade.' using errcode = 'P0001';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Informe seu nome.' using errcode = 'P0001';
  end if;
  if v_phone ~ '^55[0-9]{10,11}$' then
    v_phone := substr(v_phone, 3);
  end if;
  if v_phone !~ '^[0-9]{10,11}$' then
    raise exception 'Informe um telefone válido com DDD.' using errcode = 'P0001';
  end if;

  select * into s from public.barbershop_settings where id = 1;
  select id into v_prof from public.professionals where active order by sort_order, created_at limit 1;

  -- Serializa reservas do mesmo profissional (a restrição de exclusão é a garantia final).
  perform pg_advisory_xact_lock(hashtextextended(v_prof::text, 0));

  if not exists (
    select 1 from private.free_slots(p_service_id, private.local_date(p_starts_at)) f where f.starts_at = p_starts_at
  ) then
    raise exception 'Este horário não está mais disponível. Escolha outro.' using errcode = 'P0001';
  end if;

  select count(*) into v_recent from public.appointments a join public.customers c on c.id = a.customer_id
  where c.phone = v_phone and a.source = 'online' and a.created_at > now() - interval '10 minutes';
  if v_recent >= 3 then
    raise exception 'Muitas tentativas seguidas. Aguarde alguns minutos.' using errcode = 'P0001';
  end if;

  if s.max_open_per_phone is not null then
    select count(*) into v_open from public.appointments a join public.customers c on c.id = a.customer_id
    where c.phone = v_phone and a.status in ('pendente', 'confirmado') and a.starts_at > now();
    if v_open >= s.max_open_per_phone then
      raise exception 'Você já possui agendamentos em aberto. Fale com a barbearia para remarcar.' using errcode = 'P0001';
    end if;
  end if;

  -- Telefone pode ser compartilhado: só reaproveita o cadastro com mesmo telefone E mesmo nome.
  select id into v_customer from public.customers
  where phone = v_phone and private.normalize_name(full_name) = private.normalize_name(v_name) and anonymized_at is null
  order by created_at limit 1;
  if v_customer is null then
    insert into public.customers (full_name, phone, consent_at) values (v_name, v_phone, now()) returning id into v_customer;
  else
    update public.customers set consent_at = now() where id = v_customer;
  end if;

  insert into public.appointments (customer_id, service_id, professional_id, starts_at, ends_at, occupied_until, status, source, service_name, price_cents)
  values (v_customer, p_service_id, v_prof, p_starts_at, null, null, 'pendente', 'online', '', null)
  returning * into v_appt;

  return jsonb_build_object(
    'id', v_appt.id,
    'starts_at', v_appt.starts_at,
    'service_name', v_appt.service_name,
    'price_cents', v_appt.price_cents,
    'status', v_appt.status
  );
exception
  when exclusion_violation then
    raise exception 'Este horário acabou de ser reservado. Escolha outro.' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- Pagamentos de atendimento → receita (sem duplicação)
-- ---------------------------------------------------------------------------
create or replace function private.payment_to_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cat uuid;
  v_appt public.appointments;
begin
  if tg_op = 'INSERT' then
    select * into v_appt from public.appointments where id = new.appointment_id;
    if v_appt.status in ('cancelado', 'nao_compareceu') then
      raise exception 'Não é possível registrar pagamento de um agendamento cancelado ou sem comparecimento.' using errcode = 'P0001';
    end if;
    select id into v_cat from public.financial_categories where system_key = 'atendimentos';
    insert into public.financial_transactions (type, category_id, description, amount_cents, due_date, status, paid_at, payment_method_id, source, source_id)
    values ('receita', v_cat, 'Atendimento: ' || v_appt.service_name, new.amount_cents, private.local_date(new.paid_at), 'pago', new.paid_at, new.payment_method_id, 'atendimento', new.id);
    return new;
  elsif tg_op = 'DELETE' then
    perform set_config('app.system_write', 'on', true);
    update public.financial_transactions set deleted_at = now() where source = 'atendimento' and source_id = old.id;
    perform set_config('app.system_write', 'off', true);
    return old;
  end if;
  return null;
end;
$$;

create trigger appointment_payments_to_tx
after insert or delete on public.appointment_payments
for each row execute function private.payment_to_transaction();

-- Lançamentos automáticos só mudam pela origem (pagamento/venda).
create or replace function private.protect_generated_transactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.source = 'manual' or coalesce(current_setting('app.system_write', true), '') = 'on' then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE'
     or new.type is distinct from old.type or new.category_id is distinct from old.category_id
     or new.amount_cents is distinct from old.amount_cents or new.description is distinct from old.description
     or new.source is distinct from old.source or new.source_id is distinct from old.source_id
     or new.deleted_at is distinct from old.deleted_at then
    raise exception 'Lançamento gerado automaticamente: altere pelo atendimento ou pela venda de origem.' using errcode = 'P0001';
  end if;
  -- Permitido: quitar (status, data e forma de pagamento), vencimento e observações.
  return new;
end;
$$;

create trigger financial_transactions_protect
before update or delete on public.financial_transactions
for each row execute function private.protect_generated_transactions();

-- Dias fechados no caixa não aceitam alterações nos lançamentos pagos naquele dia.
create or replace function private.protect_closed_days()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dates date[];
begin
  if tg_op in ('UPDATE', 'DELETE') and old.paid_at is not null then
    v_dates := array[private.local_date(old.paid_at)];
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.paid_at is not null then
    v_dates := coalesce(v_dates, '{}') || private.local_date(new.paid_at);
  end if;
  if v_dates is not null and exists (select 1 from public.cash_closings where date = any (v_dates)) then
    raise exception 'O caixa deste dia já foi fechado. Reabra o fechamento para alterar.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger financial_transactions_closed_days
before insert or update or delete on public.financial_transactions
for each row execute function private.protect_closed_days();

create or replace function public.close_cash_day(p_date date, p_notes text default null)
returns public.cash_closings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.cash_closings;
  v_received integer;
  v_expenses integer;
  v_methods jsonb;
begin
  perform private.assert_owner();
  if p_date > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Não é possível fechar um dia futuro.' using errcode = 'P0001';
  end if;
  select coalesce(sum(amount_cents) filter (where type = 'receita'), 0),
         coalesce(sum(amount_cents) filter (where type = 'despesa'), 0)
    into v_received, v_expenses
  from public.financial_transactions
  where deleted_at is null and status = 'pago' and private.local_date(paid_at) = p_date;

  select coalesce(jsonb_agg(jsonb_build_object('method', coalesce(m.name, 'Não informado'), 'type', t.type, 'total_cents', t.total) order by m.name), '[]'::jsonb)
    into v_methods
  from (
    select payment_method_id, type, sum(amount_cents) total
    from public.financial_transactions
    where deleted_at is null and status = 'pago' and private.local_date(paid_at) = p_date
    group by payment_method_id, type
  ) t left join public.payment_methods m on m.id = t.payment_method_id;

  insert into public.cash_closings (date, received_cents, expenses_paid_cents, balance_cents, by_method, notes, closed_by)
  values (p_date, v_received, v_expenses, v_received - v_expenses, v_methods, p_notes, auth.uid())
  returning * into v_row;
  return v_row;
exception
  when unique_violation then
    raise exception 'Este dia já foi fechado.' using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- Estoque
-- ---------------------------------------------------------------------------
create or replace function private.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer;
  v_new integer;
begin
  v_delta := case when new.type = 'entrada' then new.quantity
                  when new.type in ('saida', 'venda') then -new.quantity
                  else new.quantity end;
  update public.products set quantity = quantity + v_delta
  where id = new.product_id
  returning quantity into v_new;
  if v_new is null then
    raise exception 'Produto não encontrado.' using errcode = 'P0001';
  end if;
  if new.type = 'entrada' and new.unit_cost_cents is not null then
    update public.products set cost_cents = new.unit_cost_cents where id = new.product_id;
  end if;
  return new;
exception
  when check_violation then
    raise exception 'Estoque insuficiente para esta saída.' using errcode = 'P0001';
end;
$$;

create trigger inventory_movements_apply
after insert on public.inventory_movements
for each row execute function private.apply_inventory_movement();

-- Movimentações são históricas: não podem ser editadas nem apagadas (corrija com um ajuste).
create or replace function private.block_movement_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Movimentações de estoque não podem ser alteradas. Registre um ajuste.' using errcode = 'P0001';
end;
$$;

create trigger inventory_movements_immutable
before update or delete on public.inventory_movements
for each row execute function private.block_movement_changes();

-- Venda de produto: baixa no estoque + receita, numa única transação.
create or replace function public.register_product_sale(
  p_product_id uuid,
  p_quantity integer,
  p_unit_price_cents integer,
  p_payment_method_id uuid,
  p_customer_id uuid default null,
  p_paid boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mov public.inventory_movements;
  v_product public.products;
  v_cat uuid;
  v_tx uuid;
begin
  perform private.assert_owner();
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantidade inválida.' using errcode = 'P0001';
  end if;
  if p_unit_price_cents is null or p_unit_price_cents < 0 then
    raise exception 'Preço inválido.' using errcode = 'P0001';
  end if;
  select * into v_product from public.products where id = p_product_id for update;
  if v_product.id is null then
    raise exception 'Produto não encontrado.' using errcode = 'P0001';
  end if;
  insert into public.inventory_movements (product_id, type, quantity, unit_price_cents, customer_id, reason)
  values (p_product_id, 'venda', p_quantity, p_unit_price_cents, p_customer_id, 'Venda')
  returning * into v_mov;

  select id into v_cat from public.financial_categories where system_key = 'venda_produtos';
  insert into public.financial_transactions (type, category_id, description, amount_cents, due_date, status, paid_at, payment_method_id, source, source_id)
  values ('receita', v_cat, 'Venda: ' || v_product.name || ' × ' || p_quantity, p_quantity * p_unit_price_cents,
          (now() at time zone 'America/Sao_Paulo')::date,
          case when p_paid then 'pago'::public.transaction_status else 'pendente'::public.transaction_status end,
          case when p_paid then now() else null end, p_payment_method_id, 'venda_produto', v_mov.id)
  returning id into v_tx;
  return jsonb_build_object('movement_id', v_mov.id, 'transaction_id', v_tx);
end;
$$;

-- Estorno de venda: devolve ao estoque e cancela a receita (lógico).
create or replace function public.cancel_product_sale(p_movement_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mov public.inventory_movements;
begin
  perform private.assert_owner();
  select * into v_mov from public.inventory_movements where id = p_movement_id and type = 'venda';
  if v_mov.id is null then
    raise exception 'Venda não encontrada.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.financial_transactions where source = 'venda_produto' and source_id = v_mov.id and deleted_at is not null) then
    raise exception 'Esta venda já foi estornada.' using errcode = 'P0001';
  end if;
  insert into public.inventory_movements (product_id, type, quantity, reason)
  values (v_mov.product_id, 'entrada', v_mov.quantity, left('Estorno de venda' || coalesce(': ' || nullif(trim(p_reason), ''), ''), 200));
  perform set_config('app.system_write', 'on', true);
  update public.financial_transactions set deleted_at = now() where source = 'venda_produto' and source_id = v_mov.id;
  perform set_config('app.system_write', 'off', true);
end;
$$;

-- Ajuste de quantidade (contagem): registra a diferença como movimentação.
create or replace function public.adjust_stock(p_product_id uuid, p_new_quantity integer, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current integer;
begin
  perform private.assert_owner();
  if p_new_quantity is null or p_new_quantity < 0 then
    raise exception 'Quantidade inválida.' using errcode = 'P0001';
  end if;
  select quantity into v_current from public.products where id = p_product_id for update;
  if v_current is null then
    raise exception 'Produto não encontrado.' using errcode = 'P0001';
  end if;
  if v_current = p_new_quantity then
    return;
  end if;
  insert into public.inventory_movements (product_id, type, quantity, reason)
  values (p_product_id, 'ajuste', p_new_quantity - v_current, coalesce(nullif(trim(p_reason), ''), 'Ajuste de contagem'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Relatórios (somente proprietário)
-- ---------------------------------------------------------------------------
create or replace function public.report_summary(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := (p_from::timestamp at time zone 'America/Sao_Paulo');
  v_to timestamptz := ((p_to + 1)::timestamp at time zone 'America/Sao_Paulo');
  r jsonb;
begin
  perform private.assert_owner();
  with tx as (
    select * from public.financial_transactions where deleted_at is null
  ), appts as (
    select * from public.appointments where starts_at >= v_from and starts_at < v_to
  ), done as (
    select * from appts where status = 'concluido'
  )
  select jsonb_build_object(
    'received_cents', (select coalesce(sum(amount_cents), 0) from tx where type = 'receita' and status = 'pago' and paid_at >= v_from and paid_at < v_to),
    'expenses_paid_cents', (select coalesce(sum(amount_cents), 0) from tx where type = 'despesa' and status = 'pago' and paid_at >= v_from and paid_at < v_to),
    'expenses_pending_cents', (select coalesce(sum(amount_cents), 0) from tx where type = 'despesa' and status = 'pendente' and due_date between p_from and p_to),
    'income_pending_cents', (select coalesce(sum(amount_cents), 0) from tx where type = 'receita' and status = 'pendente' and due_date between p_from and p_to),
    -- Previsto: atendimentos pendentes/confirmados no período ainda sem pagamento.
    'forecast_cents', (select coalesce(sum(a.price_cents), 0) from appts a where a.status in ('pendente', 'confirmado')
                       and not exists (select 1 from public.appointment_payments p where p.appointment_id = a.id)),
    'appointments_total', (select count(*) from appts),
    'completed', (select count(*) from done),
    'canceled', (select count(*) from appts where status = 'cancelado'),
    'no_show', (select count(*) from appts where status = 'nao_compareceu'),
    'upcoming', (select count(*) from public.appointments where status in ('pendente', 'confirmado') and starts_at >= now()),
    'customers_total', (select count(*) from public.customers where anonymized_at is null),
    'customers_new', (select count(*) from public.customers where created_at >= v_from and created_at < v_to),
    'service_revenue_cents', (select coalesce(sum(p.amount_cents), 0) from public.appointment_payments p where p.paid_at >= v_from and p.paid_at < v_to),
    'paid_services', (select count(distinct p.appointment_id) from public.appointment_payments p where p.paid_at >= v_from and p.paid_at < v_to),
    'top_services', (select coalesce(jsonb_agg(x order by x.total desc), '[]'::jsonb) from (
        select service_name as name, count(*) as total, sum(price_cents) as value_cents from done group by service_name order by count(*) desc limit 8) x),
    'expenses_by_category', (select coalesce(jsonb_agg(x order by x.total_cents desc), '[]'::jsonb) from (
        select c.name, sum(t.amount_cents) as total_cents from tx t join public.financial_categories c on c.id = t.category_id
        where t.type = 'despesa' and ((t.status = 'pago' and t.paid_at >= v_from and t.paid_at < v_to) or (t.status = 'pendente' and t.due_date between p_from and p_to))
        group by c.name) x),
    'top_products', (select coalesce(jsonb_agg(x order by x.qty desc), '[]'::jsonb) from (
        select pr.name, sum(m.quantity) as qty, sum(m.quantity * coalesce(m.unit_price_cents, 0)) as value_cents
        from public.inventory_movements m join public.products pr on pr.id = m.product_id
        where m.type = 'venda' and m.created_at >= v_from and m.created_at < v_to group by pr.name order by sum(m.quantity) desc limit 8) x),
    'recurring_customers', (select coalesce(jsonb_agg(x order by x.visits desc), '[]'::jsonb) from (
        select c.id, c.full_name as name, count(*) as visits, max(a.starts_at) as last_visit
        from public.appointments a join public.customers c on c.id = a.customer_id
        where a.status = 'concluido' and a.starts_at >= v_from and a.starts_at < v_to
        group by c.id, c.full_name having count(*) >= 2 order by count(*) desc limit 20) x)
  ) into r;
  return r;
end;
$$;

create or replace function public.report_monthly(p_months integer default 12)
returns table (month date, received_cents bigint, expenses_cents bigint, completed bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date - make_interval(months => greatest(p_months, 1) - 1);
begin
  perform private.assert_owner();
  return query
  select m::date,
    (select coalesce(sum(t.amount_cents), 0) from public.financial_transactions t
      where t.deleted_at is null and t.type = 'receita' and t.status = 'pago' and date_trunc('month', t.paid_at at time zone 'America/Sao_Paulo') = m)::bigint,
    (select coalesce(sum(t.amount_cents), 0) from public.financial_transactions t
      where t.deleted_at is null and t.type = 'despesa' and t.status = 'pago' and date_trunc('month', t.paid_at at time zone 'America/Sao_Paulo') = m)::bigint,
    (select count(*) from public.appointments a
      where a.status = 'concluido' and date_trunc('month', a.starts_at at time zone 'America/Sao_Paulo') = m)::bigint
  from generate_series(v_start, date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date, interval '1 month') m;
end;
$$;

-- Histórico e indicadores de um cliente.
create or replace function public.customer_stats(p_customer_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return (
    select jsonb_build_object(
      'visits', count(*) filter (where a.status = 'concluido'),
      'first_visit', min(a.starts_at) filter (where a.status = 'concluido'),
      'last_visit', max(a.starts_at) filter (where a.status = 'concluido'),
      'canceled', count(*) filter (where a.status = 'cancelado'),
      'no_show', count(*) filter (where a.status = 'nao_compareceu'),
      'total_spent_cents', (select coalesce(sum(p.amount_cents), 0) from public.appointment_payments p join public.appointments a2 on a2.id = p.appointment_id where a2.customer_id = p_customer_id),
      'top_services', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
          select service_name as name, count(*) as total from public.appointments
          where customer_id = p_customer_id and status = 'concluido' group by service_name order by count(*) desc limit 5) x),
      'avg_days_between', (
          select round(avg(gap)) from (
            select extract(epoch from (starts_at - lag(starts_at) over (order by starts_at))) / 86400 as gap
            from public.appointments where customer_id = p_customer_id and status = 'concluido') g where gap is not null)
    )
    from public.appointments a
    where a.customer_id = p_customer_id
  );
end;
$$;

-- LGPD: anonimiza um cliente mantendo os números agregados.
create or replace function public.anonymize_customer(p_customer_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  update public.customers
  set full_name = 'Cliente anonimizado', phone = '0000000000', email = null, notes = null, anonymized_at = now()
  where id = p_customer_id;
end;
$$;
