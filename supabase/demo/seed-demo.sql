-- Conteúdo de DEMONSTRAÇÃO para apresentar o site antes de ter os dados reais do proprietário.
-- Tudo aqui é EXEMPLO: o site mostra um aviso enquanto demo_mode = true, e o painel remove
-- serviços, categorias, profissional, destaques e depoimentos de exemplo com um clique
-- (Configurações > Conteúdo de demonstração), via public.clear_demo_content().
-- Horários e regras de agendamento NÃO são removidos: ajuste-os em Horários e Configurações.
-- Executar como postgres (SQL Editor). Não roda de novo se já houver conteúdo de demonstração.

do $$
declare
  v_cab uuid; v_bar uuid; v_combo uuid; v_id uuid;
begin
  if exists (select 1 from private.demo_rows) then
    raise notice 'Conteúdo de demonstração já existe; nada a fazer.';
    return;
  end if;

  -- Categorias
  insert into public.service_categories (name, sort_order) values ('Cabelo', 1) returning id into v_cab;
  insert into public.service_categories (name, sort_order) values ('Barba', 2) returning id into v_bar;
  insert into public.service_categories (name, sort_order) values ('Combos', 3) returning id into v_combo;
  insert into private.demo_rows values ('service_categories', v_cab), ('service_categories', v_bar), ('service_categories', v_combo);

  -- Serviços (preços e durações de EXEMPLO)
  with s as (
    insert into public.services (name, description, price_cents, duration_minutes, category_id, sort_order) values
      ('Corte masculino', 'Corte na tesoura ou máquina, com acabamento.', 4500, 40, v_cab, 1),
      ('Corte degradê', 'Degradê na navalha com desenho e finalização.', 5000, 45, v_cab, 2),
      ('Pezinho e acabamento', 'Contorno e acabamento entre um corte e outro.', 1500, 15, v_cab, 3),
      ('Barba completa', 'Toalha quente, navalha e hidratação.', 3500, 30, v_bar, 1),
      ('Sobrancelha', 'Alinhamento na navalha.', 1500, 15, v_bar, 2),
      ('Corte + barba', 'Corte completo e barba com toalha quente.', 7500, 70, v_combo, 1)
    returning id
  )
  insert into private.demo_rows select 'services', id from s;

  -- Profissional (nome e texto editáveis em Configurações > Profissional)
  insert into public.professionals (name, bio, sort_order)
  values ('Daniel', 'Barbeiro da DB Barbearia. Texto de exemplo: conte aqui sua trajetória e especialidades.', 1)
  returning id into v_id;
  insert into private.demo_rows values ('professionals', v_id);

  -- Destaques
  with h as (
    insert into public.site_highlights (title, description, sort_order) values
      ('Hora marcada', 'Agende online em poucos toques e chegue sem fila.', 1),
      ('Atendimento individual', 'Um cliente por vez, com atenção ao detalhe.', 2),
      ('Ambiente acolhedor', 'Um lugar para cuidar de você com tranquilidade.', 3)
    returning id
  )
  insert into private.demo_rows select 'site_highlights', id from h;

  -- Depoimentos: apenas modelos identificados como exemplo (nunca avaliações inventadas)
  with t as (
    insert into public.testimonials (author_name, content, authorized, published, sort_order) values
      ('Exemplo de depoimento', 'Aqui aparecerão avaliações reais de clientes, publicadas somente com autorização.', true, true, 1),
      ('Exemplo de depoimento', 'Os depoimentos são cadastrados e aprovados pelo proprietário no painel.', true, true, 2)
    returning id
  )
  insert into private.demo_rows select 'testimonials', id from t;

  -- Horários de EXEMPLO: terça a sexta 9h–19h (almoço 12h–13h), sábado 8h–17h; domingo e segunda fechado
  update public.business_hours set is_open = false, opens_at = null, closes_at = null where weekday in (0, 1);
  update public.business_hours set is_open = true, opens_at = '09:00', closes_at = '19:00' where weekday between 2 and 5;
  update public.business_hours set is_open = true, opens_at = '08:00', closes_at = '17:00' where weekday = 6;
  delete from public.business_hour_breaks where label = 'Almoço (exemplo)';
  insert into public.business_hour_breaks (weekday, starts_at, ends_at, label)
  select g, '12:00', '13:00', 'Almoço (exemplo)' from generate_series(2, 5) g;

  -- Regras de agendamento e textos (editáveis no painel)
  update public.barbershop_settings set
    slot_interval_minutes = coalesce(slot_interval_minutes, 30),
    min_advance_minutes = coalesce(min_advance_minutes, 60),
    max_advance_days = coalesce(max_advance_days, 30),
    max_open_per_phone = coalesce(max_open_per_phone, 2),
    cancellation_policy = coalesce(cancellation_policy, 'Precisa remarcar ou cancelar? Avise pelo WhatsApp com pelo menos 2 horas de antecedência.'),
    about_title = coalesce(about_title, 'Sobre a DB Barbearia'),
    about_text = coalesce(about_text, 'Texto de exemplo: apresente aqui a história da barbearia, o estilo de atendimento e o que torna a experiência única.' || E'\n\n' || 'Este conteúdo é editável em Painel > Site.'),
    demo_mode = true,
    booking_enabled = true
  where id = 1;

  if not (public.booking_readiness() ->> 'ready')::boolean then
    raise exception 'Agendamento não ficou pronto: %', public.booking_readiness();
  end if;
end $$;
