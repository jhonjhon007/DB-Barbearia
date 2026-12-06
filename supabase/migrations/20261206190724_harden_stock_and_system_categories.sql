-- Endurecimento aprovado pelo proprietário (2026-12-06):
-- 1) Produto nasce com saldo zero; toda quantidade entra por movimentação registrada.
-- 2) Categorias financeiras reservadas ao sistema não podem ser criadas, alteradas nem excluídas pelo painel.
-- Duas camadas: permissões por coluna (API) + gatilhos (qualquer caminho de escrita).
-- Impacto: nenhum dado é alterado. O painel já não envia `quantity` nem `system_key`.

-- ---------------------------------------------------------------------------
-- 1. Estoque
-- ---------------------------------------------------------------------------
revoke insert on public.products from authenticated;
grant insert (name, category_id, supplier_id, sku, min_quantity, cost_cents, price_cents, for_sale, active)
  on public.products to authenticated;

create or replace function private.guard_product_quantity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.quantity <> 0 then
      raise exception 'O estoque inicial deve ser registrado como movimentação de entrada.' using errcode = 'P0001';
    end if;
  elsif new.quantity is distinct from old.quantity and pg_trigger_depth() < 2 then
    -- Só o gatilho das movimentações (aninhado) pode mudar o saldo.
    raise exception 'A quantidade só muda por movimentação de estoque (entrada, saída, venda ou ajuste).' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger products_guard_quantity
before insert or update of quantity on public.products
for each row execute function private.guard_product_quantity();

revoke execute on function private.guard_product_quantity() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Categorias reservadas ao sistema
-- ---------------------------------------------------------------------------
revoke insert, update on public.financial_categories from authenticated;
grant insert (name, type, active, sort_order) on public.financial_categories to authenticated;
grant update (name, active, sort_order) on public.financial_categories to authenticated;

create or replace function private.protect_system_categories()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_api boolean := current_user in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if new.system_key is not null and v_api then
      raise exception 'Categorias do sistema não podem ser criadas pelo painel.' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if old.system_key is not null then
    if v_api then
      raise exception 'Categoria reservada ao sistema: não pode ser alterada nem excluída pelo painel.' using errcode = 'P0001';
    end if;
    -- Manutenção direta no banco: ainda proibido remover, desativar ou mudar tipo/chave.
    if tg_op = 'DELETE' or new.type is distinct from old.type or not new.active
       or new.system_key is distinct from old.system_key then
      raise exception 'Categoria usada pelo sistema não pode ser removida, desativada ou ter o tipo alterado.' using errcode = 'P0001';
    end if;
  elsif tg_op = 'UPDATE' and new.system_key is not null then
    raise exception 'Operação não permitida.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists financial_categories_protect on public.financial_categories;
create trigger financial_categories_protect
before insert or update or delete on public.financial_categories
for each row execute function private.protect_system_categories();

revoke execute on function private.protect_system_categories() from public, anon, authenticated;
