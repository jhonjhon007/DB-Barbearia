-- DB Barbearia — 03: segurança (RLS, permissões de tabela/coluna e de funções)
-- Princípio: o visitante só lê o conteúdo publicado e agenda via funções validadas;
-- o proprietário opera o painel; dados de clientes e finanças nunca são públicos.

-- ---------------------------------------------------------------------------
-- RLS em todas as tabelas
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Ponto de partida: nada para anônimos; o proprietário recebe permissões explícitas abaixo.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Proprietário: acesso total às tabelas de gestão
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'site_highlights','gallery_images','testimonials','professionals','service_categories','services',
    'business_hour_breaks','schedule_exceptions','blocked_times','customers','appointments',
    'appointment_payments','payment_methods','financial_categories','products','suppliers','product_categories'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy owner_all on public.%I for all to authenticated
                     using ((select public.is_owner())) with check ((select public.is_owner()))$p$, t);
  end loop;
end;
$$;

-- Dias da semana: as 7 linhas são fixas (só edição).
grant select, update on public.business_hours to authenticated;
create policy owner_update on public.business_hours for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy owner_select on public.business_hours for select to authenticated using ((select public.is_owner()));

-- Configurações: o liga/desliga do agendamento só muda pela função que valida a prontidão.
grant select on public.barbershop_settings to authenticated;
grant update (name, description, slogan, positioning, about_title, about_text, whatsapp, instagram, email,
              address_line, city, state, country, hero_title, hero_subtitle, hero_image_path, logo_path,
              min_advance_minutes, max_advance_days, slot_interval_minutes, buffer_minutes, max_open_per_phone,
              cancellation_policy, privacy_contact)
  on public.barbershop_settings to authenticated;
create policy owner_update on public.barbershop_settings for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- Lançamentos: o painel cria apenas lançamentos manuais; os automáticos vêm dos gatilhos.
grant select, insert, update on public.financial_transactions to authenticated;
create policy owner_select on public.financial_transactions for select to authenticated using ((select public.is_owner()));
create policy owner_insert on public.financial_transactions for insert to authenticated
  with check ((select public.is_owner()) and source = 'manual' and source_id is null and deleted_at is null);
create policy owner_update on public.financial_transactions for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
-- Sem DELETE: exclusão é lógica (deleted_at), preservando o histórico.

-- Estoque: movimentações são somente inclusão; venda só pela função que gera a receita.
grant select, insert on public.inventory_movements to authenticated;
create policy owner_select on public.inventory_movements for select to authenticated using ((select public.is_owner()));
create policy owner_insert on public.inventory_movements for insert to authenticated
  with check ((select public.is_owner()) and type <> 'venda');
-- Quantidade do produto muda apenas por movimentação.
revoke update on public.products from authenticated;
grant update (name, category_id, supplier_id, sku, min_quantity, cost_cents, price_cents, for_sale, active)
  on public.products to authenticated;

-- Fechamento de caixa: cria pela função; o proprietário pode reabrir (excluir) e consultar.
grant select, delete on public.cash_closings to authenticated;
create policy owner_select on public.cash_closings for select to authenticated using ((select public.is_owner()));
create policy owner_delete on public.cash_closings for delete to authenticated using ((select public.is_owner()));

-- Registro de ações: somente leitura.
grant select on public.audit_log to authenticated;
create policy owner_select on public.audit_log for select to authenticated using ((select public.is_owner()));

-- Perfil: cada usuário vê o próprio; só o nome é editável pelo painel.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
create policy self_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy self_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Site público: somente conteúdo ativo/publicado
-- ---------------------------------------------------------------------------
grant select on public.barbershop_settings, public.site_highlights, public.gallery_images, public.testimonials,
  public.professionals, public.service_categories, public.services, public.business_hours, public.payment_methods
  to anon;

create policy public_read on public.barbershop_settings for select to anon, authenticated using (true);
create policy public_read on public.business_hours for select to anon using (true);
create policy public_read on public.site_highlights for select to anon using (active);
create policy public_read on public.gallery_images for select to anon using (active);
create policy public_read on public.testimonials for select to anon using (published and authorized);
create policy public_read on public.professionals for select to anon using (active);
create policy public_read on public.service_categories for select to anon using (active);
create policy public_read on public.services for select to anon using (active);
create policy public_read on public.payment_methods for select to anon using (active);

-- ---------------------------------------------------------------------------
-- Funções: nada é executável por padrão; liberação explícita
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

-- Visitante (site e agendamento)
grant execute on function public.booking_readiness() to anon, authenticated;
grant execute on function public.get_available_slots(uuid, date) to anon, authenticated;
grant execute on function public.get_available_days(uuid) to anon, authenticated;
grant execute on function public.create_public_booking(uuid, timestamptz, text, text, boolean) to anon, authenticated;
grant execute on function public.owner_setup_state() to anon, authenticated;
grant execute on function public.owner_email_matches(text) to anon, authenticated;

-- Proprietário (cada função também confere is_owner internamente)
grant execute on function public.is_owner() to authenticated;
grant execute on function public.mark_password_set() to authenticated;
grant execute on function public.set_booking_enabled(boolean) to authenticated;
grant execute on function public.admin_available_slots(uuid, date) to authenticated;
grant execute on function public.close_cash_day(date, text) to authenticated;
grant execute on function public.register_product_sale(uuid, integer, integer, uuid, uuid, boolean) to authenticated;
grant execute on function public.cancel_product_sale(uuid, text) to authenticated;
grant execute on function public.adjust_stock(uuid, integer, text) to authenticated;
grant execute on function public.report_summary(date, date) to authenticated;
grant execute on function public.report_monthly(integer) to authenticated;
grant execute on function public.customer_stats(uuid) to authenticated;
grant execute on function public.anonymize_customer(uuid) to authenticated;

-- O serviço de autenticação precisa disparar a concessão do primeiro acesso.
grant usage on schema private to supabase_auth_admin;
grant execute on function private.grant_owner_on_confirm() to supabase_auth_admin;
