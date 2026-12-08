-- Testes das regras de negócio. Executa tudo dentro de uma transação e desfaz no fim.
-- Uso: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/business_rules.test.sql
-- Pré-condição: banco recém-criado (`npx supabase db reset`), SEM proprietário — o teste cria o seu próprio.
begin;

create temp table t_ctx (k text primary key, v text);

-- "Hoje" no fuso da barbearia (o servidor roda em UTC; entre 21h e 0h pg_temp.today() já é o dia seguinte).
create or replace function pg_temp.today() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
grant all on t_ctx to anon, authenticated;

create or replace function pg_temp.expect_error(p_sql text, p_like text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'ESPERAVA ERRO (%), mas executou: %', p_like, p_sql;
exception when others then
  if sqlerrm not ilike '%' || p_like || '%' then
    raise exception 'Erro diferente do esperado (%): %', p_like, sqlerrm;
  end if;
end $$;

-- 1. Primeiro acesso: só o e-mail autorizado e confirmado vira proprietário
update private.bootstrap set owner_email = 'dono@teste.local' where id = 1;
-- Hook de cadastro: antes de existir proprietário, só o e-mail autorizado pode ser criado
do $$ begin
  assert public.hook_before_user_created('{"user":{"email":" Dono@Teste.LOCAL "}}') = '{}'::jsonb, 'hook recusou o e-mail autorizado';
  assert public.hook_before_user_created('{"user":{"email":"outro@teste.local"}}') ? 'error', 'hook aceitou e-mail não autorizado';
  assert public.hook_before_user_created('{"user":{"email":""}}') ? 'error', 'hook aceitou e-mail vazio';
  assert public.hook_before_user_created('{"user":{"phone":"5513999990000"}}') ? 'error', 'hook aceitou cadastro sem e-mail';
end $$;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'outro@teste.local');
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b1', 'Dono@Teste.local');
do $$ begin
  assert not exists (select 1 from public.profiles), 'perfil criado antes da confirmação';
end $$;
update auth.users set email_confirmed_at = now();
do $$ begin
  assert (select count(*) from public.profiles where role = 'owner') = 1, 'proprietário não criado';
  assert (select id from public.profiles) = '00000000-0000-0000-0000-0000000000b1', 'proprietário errado';
end $$;
-- Um segundo usuário com o mesmo e-mail não vira proprietário
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000c1', 'dono@teste.local', now());
do $$ begin assert (select count(*) from public.profiles) = 1, 'segundo proprietário criado'; end $$;

-- 2. Visitante anônimo
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  assert (select count(*) from public.barbershop_settings) = 1, 'anon não lê configurações';
  assert not (public.booking_readiness() ->> 'ready')::boolean, 'readiness deveria ser falso';
  assert (select count(*) from public.get_available_slots(gen_random_uuid(), pg_temp.today() + 1)) = 0;
end $$;
select pg_temp.expect_error('select * from public.customers', 'permission denied');
select pg_temp.expect_error('select * from public.appointments', 'permission denied');
select pg_temp.expect_error('select * from public.financial_transactions', 'permission denied');
select pg_temp.expect_error('select public.set_booking_enabled(true)', 'permission denied');
select pg_temp.expect_error('update public.barbershop_settings set name = ''X''', 'permission denied');
reset role;

-- 3. Usuário autenticado que não é proprietário
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
do $$ begin
  assert (select count(*) from public.customers) = 0;
  assert not public.is_owner();
end $$;
select pg_temp.expect_error('select public.set_booking_enabled(true)', 'restrito ao proprietário');
select pg_temp.expect_error('insert into public.services (name, price_cents, duration_minutes) values (''Hack'', 1, 30)', 'row-level security');
reset role;

-- 4. Proprietário configura a barbearia
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
select pg_temp.expect_error('select public.set_booking_enabled(true)', 'Configuração incompleta');
select pg_temp.expect_error('update public.barbershop_settings set booking_enabled = true', 'permission denied');
insert into public.professionals (name) values ('Profissional Teste');
with s as (insert into public.services (name, price_cents, duration_minutes) values ('Serviço A', 5000, 40) returning id)
insert into t_ctx select 'svc', id::text from s;
update public.business_hours set is_open = true, opens_at = '09:00', closes_at = '18:00' where weekday between 1 and 6;
insert into public.business_hour_breaks (weekday, starts_at, ends_at, label) select g, '12:00', '13:00', 'Almoço' from generate_series(1, 6) g;
update public.barbershop_settings set slot_interval_minutes = 30, min_advance_minutes = 60, max_advance_days = 30, buffer_minutes = 10;
do $$ begin
  assert (public.set_booking_enabled(true) ->> 'active')::boolean, 'agendamento não ativou';
end $$;
reset role;

-- Data de teste: próxima terça com folga de 2+ dias
insert into t_ctx select 'day', (pg_temp.today() + ((9 - extract(dow from pg_temp.today())::int) % 7) + 7)::text;

-- 5. Disponibilidade
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
declare v_day date := (select v::date from t_ctx where k = 'day'); v_svc uuid := (select v::uuid from t_ctx where k = 'svc');
  v_slots timestamptz[];
begin
  select array_agg(starts_at) into v_slots from public.get_available_slots(v_svc, v_day);
  assert v_slots[1] = (v_day + time '09:00') at time zone 'America/Sao_Paulo', 'primeiro horário errado: ' || v_slots[1];
  assert not ((v_day + time '11:30') at time zone 'America/Sao_Paulo' = any (v_slots)), '11:30 invade o almoço (40 min)';
  assert not ((v_day + time '12:00') at time zone 'America/Sao_Paulo' = any (v_slots)), '12:00 é almoço';
  assert (v_day + time '13:00') at time zone 'America/Sao_Paulo' = any (v_slots), '13:00 deveria estar livre';
  assert (v_day + time '17:00') at time zone 'America/Sao_Paulo' = any (v_slots), '17:00 deveria estar livre (termina 17:40)';
  assert not ((v_day + time '17:30') at time zone 'America/Sao_Paulo' = any (v_slots)), '17:30 passa do fechamento';
  assert (select count(*) from public.get_available_slots(v_svc, (select v::date from t_ctx where k = 'day') - extract(dow from v_day)::int)) = 0, 'domingo deveria estar fechado';
  assert (select count(*) from public.get_available_days(v_svc)) > 0, 'nenhum dia disponível';
end $$;

-- 6. Agendamento público, conflito e intervalo entre atendimentos
do $$
declare v_day date := (select v::date from t_ctx where k = 'day'); v_svc uuid := (select v::uuid from t_ctx where k = 'svc');
  r jsonb;
begin
  r := public.create_public_booking(v_svc, (v_day + time '09:00') at time zone 'America/Sao_Paulo', '  João   da Silva ', '(13) 99999-0000', true);
  assert r ->> 'status' = 'pendente';
  assert (r ->> 'price_cents')::int = 5000, 'preço não copiado';
  insert into t_ctx values ('appt', r ->> 'id');
  -- 09:00 + 40 min + 10 de intervalo = ocupado até 09:50 → 09:30 não pode
  assert not ((v_day + time '09:30') at time zone 'America/Sao_Paulo' in (select starts_at from public.get_available_slots(v_svc, v_day))), '09:30 deveria estar ocupado';
  assert (v_day + time '10:00') at time zone 'America/Sao_Paulo' in (select starts_at from public.get_available_slots(v_svc, v_day)), '10:00 deveria estar livre';
  -- mesmo telefone com outro nome gera outro cliente (telefone não é único)
  r := public.create_public_booking(v_svc, (v_day + time '10:00') at time zone 'America/Sao_Paulo', 'Maria da Silva', '5513999990000', true);
end $$;
select pg_temp.expect_error(format('select public.create_public_booking(%L, %L, ''Outro'', ''13988887777'', true)',
  (select v from t_ctx where k = 'svc'), ((select v::date from t_ctx where k = 'day') + time '09:00') at time zone 'America/Sao_Paulo'), 'não está mais disponível');
select pg_temp.expect_error(format('select public.create_public_booking(%L, %L, ''Outro'', ''13988887777'', true)',
  (select v from t_ctx where k = 'svc'), ((select v::date from t_ctx where k = 'day') + time '09:15') at time zone 'America/Sao_Paulo'), 'não está mais disponível');
select pg_temp.expect_error(format('select public.create_public_booking(%L, %L, ''Outro'', ''123'', true)',
  (select v from t_ctx where k = 'svc'), ((select v::date from t_ctx where k = 'day') + time '15:00') at time zone 'America/Sao_Paulo'), 'telefone válido');
select pg_temp.expect_error(format('select public.create_public_booking(%L, %L, ''Outro'', ''13988887777'', false)',
  (select v from t_ctx where k = 'svc'), ((select v::date from t_ctx where k = 'day') + time '15:00') at time zone 'America/Sao_Paulo'), 'política de privacidade');
reset role;

-- 7. Proprietário: clientes, conflito manual, bloqueio, pagamentos e financeiro
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
do $$
declare v_day date := (select v::date from t_ctx where k = 'day'); v_svc uuid := (select v::uuid from t_ctx where k = 'svc');
  v_appt uuid := (select v::uuid from t_ctx where k = 'appt'); v_pix uuid; v_cust uuid; v_tx uuid;
begin
  assert (select count(*) from public.customers where phone = '13999990000') = 2, 'deveriam existir 2 clientes no mesmo telefone';
  assert (select full_name from public.customers c join public.appointments a on a.customer_id = c.id where a.id = v_appt) = 'João da Silva', 'nome não normalizado';
  select customer_id into v_cust from public.appointments where id = v_appt;
  -- conflito no agendamento manual (restrição de exclusão)
  begin
    insert into public.appointments (customer_id, service_id, starts_at) values (v_cust, v_svc, (v_day + time '09:20') at time zone 'America/Sao_Paulo');
    raise exception 'conflito manual não bloqueado';
  exception when exclusion_violation then null;
  end;
  -- duração manual respeitada
  insert into public.appointments (customer_id, service_id, starts_at, ends_at)
  values (v_cust, v_svc, (v_day + time '15:00') at time zone 'America/Sao_Paulo', (v_day + time '16:30') at time zone 'America/Sao_Paulo');
  assert exists (select 1 from public.appointments where ends_at = (v_day + time '16:30') at time zone 'America/Sao_Paulo'), 'duração manual ignorada';
  -- bloqueio impede agendamento
  insert into public.blocked_times (starts_at, ends_at, reason) values ((v_day + time '17:00') at time zone 'America/Sao_Paulo', (v_day + time '18:00') at time zone 'America/Sao_Paulo', 'Compromisso');
  begin
    insert into public.appointments (customer_id, service_id, starts_at) values (v_cust, v_svc, (v_day + time '17:00') at time zone 'America/Sao_Paulo');
    raise exception 'bloqueio não respeitado';
  exception when others then
    if sqlerrm not like '%bloqueado%' then raise; end if;
  end;
  -- mudar o intervalo depois não altera agendamentos existentes ao editar observações
  update public.barbershop_settings set buffer_minutes = 60;
  update public.appointments set notes = 'Cliente prefere máquina 2' where id = v_appt;
  assert (select occupied_until - ends_at from public.appointments where id = v_appt) = interval '10 minutes', 'intervalo recalculado indevidamente';
  update public.barbershop_settings set buffer_minutes = 10;
  -- concluir + pagamento gera receita única
  update public.appointments set status = 'concluido' where id = v_appt;
  assert (select completed_at is not null from public.appointments where id = v_appt);
  select id into v_pix from public.payment_methods where name = 'Pix';
  insert into public.appointment_payments (appointment_id, amount_cents, payment_method_id) values (v_appt, 5000, v_pix);
  assert (select count(*) from public.financial_transactions where source = 'atendimento') = 1, 'receita não gerada';
  select id into v_tx from public.financial_transactions where source = 'atendimento';
  begin
    update public.financial_transactions set amount_cents = 1 where id = v_tx;
    raise exception 'lançamento automático foi alterado';
  exception when others then if sqlerrm not like '%automaticamente%' then raise; end if;
  end;
  update public.financial_transactions set notes = 'ok' where id = v_tx; -- permitido
  begin
    insert into public.financial_transactions (type, category_id, description, amount_cents, due_date, source, source_id)
    select 'receita', id, 'Duplicada', 5000, pg_temp.today(), 'atendimento', gen_random_uuid() from public.financial_categories where system_key = 'atendimentos';
    raise exception 'insert de lançamento automático pelo painel não bloqueado';
  exception when insufficient_privilege then null;
  end;
  -- despesa manual pendente e paga
  insert into public.financial_transactions (type, category_id, description, amount_cents, due_date)
  select 'despesa', id, 'Conta de energia', 12000, pg_temp.today() + 5 from public.financial_categories where name = 'Energia';
  insert into public.financial_transactions (type, category_id, description, amount_cents, due_date, status, paid_at, payment_method_id)
  select 'despesa', id, 'Material', 3000, pg_temp.today(), 'pago', now(), v_pix from public.financial_categories where name = 'Materiais';
  begin
    delete from public.financial_transactions where description = 'Material';
    raise exception 'delete físico permitido';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 8. Fechamento de caixa bloqueia alterações do dia
do $$
declare c public.cash_closings;
begin
  c := public.close_cash_day(pg_temp.today(), 'Teste');
  assert c.expenses_paid_cents = 3000, 'despesas do dia: ' || c.expenses_paid_cents;
  begin
    update public.financial_transactions set deleted_at = now() where description = 'Material';
    raise exception 'dia fechado foi alterado';
  exception when others then if sqlerrm not like '%já foi fechado%' then raise; end if;
  end;
  begin
    perform public.close_cash_day(pg_temp.today());
    raise exception 'fechou duas vezes';
  exception when others then if sqlerrm not like '%já foi fechado%' then raise; end if;
  end;
  delete from public.cash_closings where date = pg_temp.today(); -- reabrir
  update public.financial_transactions set deleted_at = now() where description = 'Material';
end $$;

-- 9. Estoque: entrada, venda, saldo negativo, estorno, venda direta bloqueada
do $$
declare v_prod uuid; v_pix uuid := (select id from public.payment_methods where name = 'Pix'); r jsonb;
begin
  insert into public.products (name, for_sale, price_cents) values ('Pomada', true, 4500) returning id into v_prod;
  insert into public.inventory_movements (product_id, type, quantity, unit_cost_cents) values (v_prod, 'entrada', 5, 2000);
  assert (select quantity from public.products where id = v_prod) = 5;
  assert (select cost_cents from public.products where id = v_prod) = 2000;
  r := public.register_product_sale(v_prod, 2, 4500, v_pix);
  assert (select quantity from public.products where id = v_prod) = 3;
  assert (select amount_cents from public.financial_transactions where id = (r ->> 'transaction_id')::uuid) = 9000;
  begin
    perform public.register_product_sale(v_prod, 10, 4500, v_pix);
    raise exception 'estoque negativo permitido';
  exception when others then if sqlerrm not like '%insuficiente%' then raise; end if;
  end;
  perform public.cancel_product_sale((r ->> 'movement_id')::uuid, 'Devolução');
  assert (select quantity from public.products where id = v_prod) = 5, 'estorno não devolveu ao estoque';
  assert (select deleted_at is not null from public.financial_transactions where id = (r ->> 'transaction_id')::uuid), 'estorno não cancelou receita';
  begin
    perform public.cancel_product_sale((r ->> 'movement_id')::uuid);
    raise exception 'estornou duas vezes';
  exception when others then if sqlerrm not like '%já foi estornada%' then raise; end if;
  end;
  begin
    insert into public.inventory_movements (product_id, type, quantity) values (v_prod, 'venda', 1);
    raise exception 'venda direta sem receita permitida';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.products set quantity = 99 where id = v_prod;
    raise exception 'quantidade alterada sem movimentação';
  exception when insufficient_privilege then null;
  end;
  perform public.adjust_stock(v_prod, 4, 'Contagem');
  assert (select quantity from public.products where id = v_prod) = 4;
end $$;

-- 10. Relatórios, histórico e auditoria
do $$
declare r jsonb;
begin
  r := public.report_summary(pg_temp.today() - 30, pg_temp.today() + 30);
  assert (r ->> 'service_revenue_cents')::int = 5000, 'receita de serviços: ' || (r ->> 'service_revenue_cents');
  assert (r ->> 'completed')::int = 1;
  assert (r ->> 'forecast_cents')::int > 0;
  assert (select count(*) from public.report_monthly(12)) = 12;
  assert ((public.customer_stats((select customer_id from public.appointments where id = (select v::uuid from t_ctx where k = 'appt')))) ->> 'visits')::int = 1;
  assert (select count(*) from public.audit_log) > 10, 'auditoria vazia';
  assert not exists (select 1 from public.audit_log where entity = 'customers' and 'full_name' = any (changed_fields) and action = 'insert'), 'insert não deveria listar campos';
end $$;

-- 10b. Unir clientes duplicados
do $$
declare v_a uuid; v_b uuid;
begin
  select id into v_a from public.customers where full_name = 'João da Silva';
  select id into v_b from public.customers where full_name = 'Maria da Silva';
  perform public.merge_customers(v_a, v_b);
  assert not exists (select 1 from public.customers where id = v_b), 'cadastro removido ainda existe';
  assert (select count(*) from public.appointments where customer_id = v_a) >= 3, 'agendamentos não foram movidos';
end $$;

-- 11. Pagamento não pode ir para agendamento cancelado; desligar agendamento online
do $$
declare v_appt uuid;
begin
  select id into v_appt from public.appointments where status = 'pendente' limit 1;
  update public.appointments set status = 'cancelado', cancel_reason = 'Teste' where id = v_appt;
  begin
    insert into public.appointment_payments (appointment_id, amount_cents) values (v_appt, 100);
    raise exception 'pagamento em cancelado permitido';
  exception when others then if sqlerrm not like '%cancelado%' then raise; end if;
  end;
  perform public.set_booking_enabled(false);
  update public.services set active = false;
  assert not (public.booking_readiness() ->> 'ready')::boolean;
end $$;
reset role;

-- 12. Endurecimento: estoque inicial só por movimentação; categorias do sistema intocáveis pelo painel
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
do $$
declare v_prod uuid; v_cat uuid := (select id from public.financial_categories where system_key = 'atendimentos'); v_own uuid;
begin
  -- produto com quantidade inicial direta: recusado (permissão de coluna)
  begin
    insert into public.products (name, quantity) values ('Gel', 10);
    raise exception 'produto criado com saldo direto';
  exception when insufficient_privilege then null;
  end;
  -- caminho correto: saldo zero + entrada registrada
  insert into public.products (name) values ('Gel') returning id into v_prod;
  assert (select quantity from public.products where id = v_prod) = 0;
  insert into public.inventory_movements (product_id, type, quantity) values (v_prod, 'entrada', 7);
  assert (select quantity from public.products where id = v_prod) = 7, 'entrada não refletiu no saldo';
  assert (select count(*) from public.inventory_movements where product_id = v_prod) = 1;
  -- edição normal do produto continua permitida
  update public.products set min_quantity = 2, price_cents = 3000 where id = v_prod;

  -- categorias do sistema: criar, renomear, desativar, excluir → recusado
  begin
    insert into public.financial_categories (name, type, system_key) values ('Falsa', 'receita', 'falsa');
    raise exception 'categoria de sistema criada';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.expect_error(format('update public.financial_categories set name = %L where id = %L', 'Serviços', v_cat), 'reservada ao sistema');
  perform pg_temp.expect_error(format('update public.financial_categories set active = false where id = %L', v_cat), 'reservada ao sistema');
  perform pg_temp.expect_error(format('delete from public.financial_categories where id = %L', v_cat), 'reservada ao sistema');
  begin
    update public.financial_categories set system_key = 'x' where system_key is null;
    raise exception 'system_key alterada';
  exception when insufficient_privilege then null;
  end;
  -- categorias próprias continuam livres
  insert into public.financial_categories (name, type) values ('Marketing', 'despesa') returning id into v_own;
  update public.financial_categories set name = 'Marketing digital', active = false where id = v_own;
  delete from public.financial_categories where id = v_own;
  -- lançamento automático continua usando a categoria do sistema
  assert exists (select 1 from public.financial_transactions where source = 'atendimento' and category_id = v_cat), 'receita automática sem categoria do sistema';
end $$;
reset role;
-- Mesmo fora da API (ex.: SQL direto), o saldo não muda sem movimentação
do $$ begin
  perform pg_temp.expect_error($q$insert into public.products (name, quantity) values ('Direto', 3)$q$, 'movimentação de entrada');
  perform pg_temp.expect_error($q$update public.products set quantity = quantity + 1$q$, 'só muda por movimentação');
  perform pg_temp.expect_error($q$delete from public.financial_categories where system_key = 'venda_produtos'$q$, 'não pode ser removida');
end $$;

-- 13. Depois do primeiro acesso, o hook recusa qualquer cadastro (inclusive o e-mail autorizado)
do $$ begin
  assert public.hook_before_user_created('{"user":{"email":"dono@teste.local"}}') ? 'error', 'hook aceitou cadastro após existir proprietário';
  assert (public.hook_before_user_created('{"user":{"email":"x@y.z"}}') -> 'error' ->> 'http_code')::int = 403;
end $$;
set local role anon;
select pg_temp.expect_error($q$select public.hook_before_user_created('{}')$q$, 'permission denied');
reset role;
set local role authenticated;
select pg_temp.expect_error($q$select public.hook_before_user_created('{}')$q$, 'permission denied');
reset role;

-- 14. Modo demonstração: só o proprietário remove; serviço com histórico é apenas desativado
do $$
declare v_new uuid; v_hl uuid;
begin
  update public.services set active = true where id = (select v::uuid from t_ctx where k = 'svc');
  insert into public.services (name, price_cents, duration_minutes) values ('Exemplo', 1000, 30) returning id into v_new;
  insert into public.site_highlights (title) values ('Destaque exemplo') returning id into v_hl;
  insert into private.demo_rows values ('services', (select v::uuid from t_ctx where k = 'svc')), ('services', v_new), ('site_highlights', v_hl);
  update public.barbershop_settings set demo_mode = true;
end $$;
set local role anon;
select pg_temp.expect_error('select public.clear_demo_content()', 'permission denied');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
select pg_temp.expect_error('select public.clear_demo_content()', 'restrito ao proprietário');
select pg_temp.expect_error('update public.barbershop_settings set demo_mode = false', 'permission denied');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true);
do $$
declare r jsonb;
begin
  r := public.clear_demo_content();
  assert (r ->> 'removed')::int = 2 and (r ->> 'kept')::int = 1, 'resultado inesperado: ' || r;
  assert not exists (select 1 from public.services where name = 'Exemplo'), 'serviço de exemplo não removido';
  assert not (select active from public.services where id = (select v::uuid from t_ctx where k = 'svc')), 'serviço com histórico deveria ficar inativo';
  assert exists (select 1 from public.appointments where service_id = (select v::uuid from t_ctx where k = 'svc')), 'histórico perdido';
  assert not exists (select 1 from public.site_highlights where title = 'Destaque exemplo');
  assert (select not demo_mode and not booking_enabled from public.barbershop_settings), 'modo demonstração não encerrado';
end $$;
reset role;
do $$ begin assert not exists (select 1 from private.demo_rows), 'registro de demonstração não limpo'; end $$;

select 'TODOS OS TESTES PASSARAM' as resultado;
rollback;

