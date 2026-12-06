-- DB Barbearia — 06: unir cadastros duplicados de clientes
-- Move agendamentos e vendas do cadastro removido para o mantido e junta as observações.
create or replace function public.merge_customers(p_keep uuid, p_remove uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_keep public.customers;
  v_remove public.customers;
begin
  perform private.assert_owner();
  if p_keep = p_remove then
    raise exception 'Selecione dois cadastros diferentes.' using errcode = 'P0001';
  end if;
  select * into v_keep from public.customers where id = p_keep for update;
  select * into v_remove from public.customers where id = p_remove for update;
  if v_keep.id is null or v_remove.id is null then
    raise exception 'Cliente não encontrado.' using errcode = 'P0001';
  end if;
  update public.appointments set customer_id = p_keep where customer_id = p_remove;
  update public.inventory_movements set customer_id = p_keep where customer_id = p_remove;
  update public.customers set
    email = coalesce(v_keep.email, v_remove.email),
    notes = nullif(left(concat_ws(E'\n', v_keep.notes, v_remove.notes), 1000), ''),
    consent_at = greatest(v_keep.consent_at, v_remove.consent_at)
  where id = p_keep;
  delete from public.customers where id = p_remove;
end;
$$;

revoke execute on function public.merge_customers(uuid, uuid) from public, anon;
grant execute on function public.merge_customers(uuid, uuid) to authenticated;
