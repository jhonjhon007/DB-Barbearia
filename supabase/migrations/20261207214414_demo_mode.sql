-- Modo demonstração: permite apresentar o site com conteúdo de EXEMPLO claramente identificado,
-- sem misturá-lo com dados reais. Cada linha de exemplo é registrada em private.demo_rows e
-- o proprietário remove tudo pelo painel (public.clear_demo_content) quando tiver os dados reais.
-- Enquanto demo_mode = true, o site exibe um aviso de que serviços, preços e horários são exemplos.

alter table public.barbershop_settings
  add column if not exists demo_mode boolean not null default false;

create table if not exists private.demo_rows (
  entity text not null check (entity in ('services', 'service_categories', 'professionals', 'site_highlights', 'testimonials')),
  row_id uuid not null,
  primary key (entity, row_id)
);
revoke all on private.demo_rows from public, anon, authenticated;

create or replace function public.clear_demo_content()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_removed int := 0;
  v_kept int := 0;
  r record;
begin
  if not public.is_owner() then
    raise exception 'Acesso restrito ao proprietário.' using errcode = '42501';
  end if;

  for r in select entity, row_id from private.demo_rows order by case entity when 'services' then 1 when 'service_categories' then 2 else 3 end loop
    if r.entity = 'services' then
      -- Serviço que já recebeu agendamento fica no histórico, apenas desativado.
      if exists (select 1 from public.appointments where service_id = r.row_id) then
        update public.services set active = false where id = r.row_id;
        v_kept := v_kept + 1;
      else
        delete from public.services where id = r.row_id;
        v_removed := v_removed + 1;
      end if;
    elsif r.entity = 'service_categories' then
      update public.services set category_id = null where category_id = r.row_id;
      delete from public.service_categories where id = r.row_id;
      v_removed := v_removed + 1;
    elsif r.entity = 'professionals' then
      if exists (select 1 from public.appointments where professional_id = r.row_id)
         or exists (select 1 from public.blocked_times where professional_id = r.row_id) then
        v_kept := v_kept + 1; -- mantido (com histórico); o proprietário edita nome, foto e bio
      else
        delete from public.professionals where id = r.row_id;
        v_removed := v_removed + 1;
      end if;
    elsif r.entity = 'site_highlights' then
      delete from public.site_highlights where id = r.row_id;
      v_removed := v_removed + 1;
    elsif r.entity = 'testimonials' then
      delete from public.testimonials where id = r.row_id;
      v_removed := v_removed + 1;
    end if;
  end loop;

  delete from private.demo_rows where true; -- a API do Supabase (safeupdate) recusa DELETE sem WHERE
  -- Sem os serviços de exemplo o agendamento online fica sem prontidão: desliga para o site mostrar "em breve".
  update public.barbershop_settings set demo_mode = false, booking_enabled = false where id = 1;
  return jsonb_build_object('removed', v_removed, 'kept', v_kept);
end;
$$;

revoke execute on function public.clear_demo_content() from public, anon;
grant execute on function public.clear_demo_content() to authenticated;
