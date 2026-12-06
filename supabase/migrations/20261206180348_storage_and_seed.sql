-- DB Barbearia — 04: armazenamento de imagens e dados iniciais oficiais
-- Somente dados confirmados pelo proprietário. Serviços, preços, horários,
-- depoimentos e dados financeiros NÃO são criados aqui: começam vazios.

-- ---------------------------------------------------------------------------
-- Storage: imagens do site (leitura pública por URL, escrita só do proprietário)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-media', 'public-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Sem política de SELECT para anônimos: as imagens abrem pela URL pública, mas o bucket não pode ser listado.
create policy public_media_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'public-media' and (select public.is_owner()));
create policy public_media_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (select public.is_owner()));
create policy public_media_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and (select public.is_owner()))
  with check (bucket_id = 'public-media' and (select public.is_owner()));
create policy public_media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (select public.is_owner()));

-- ---------------------------------------------------------------------------
-- Informações oficiais da barbearia (editáveis no painel)
-- ---------------------------------------------------------------------------
insert into public.barbershop_settings (id, name, slogan, positioning, whatsapp, instagram, address_line, city, state, country)
values (1, 'DB Barbearia', 'Construindo sua melhor versão', 'Cristo é o Centro', '5513981368024', 'barbeariaoficial_db',
        'Rua Professor Francisco Meira, 163', 'Santos', 'SP', 'Brasil')
on conflict (id) do nothing;

-- Formas de pagamento (editáveis/desativáveis no painel)
insert into public.payment_methods (name, sort_order) values
  ('Dinheiro', 1), ('Pix', 2), ('Cartão de débito', 3), ('Cartão de crédito', 4)
on conflict (name) do nothing;

-- Categorias financeiras. As marcadas com system_key são usadas pelos lançamentos automáticos.
insert into public.financial_categories (name, type, system_key, sort_order) values
  ('Atendimentos', 'receita', 'atendimentos', 1),
  ('Venda de produtos', 'receita', 'venda_produtos', 2),
  ('Outras receitas', 'receita', null, 3),
  ('Aluguel', 'despesa', null, 1),
  ('Água', 'despesa', null, 2),
  ('Energia', 'despesa', null, 3),
  ('Internet', 'despesa', null, 4),
  ('Produtos', 'despesa', null, 5),
  ('Materiais', 'despesa', null, 6),
  ('Manutenção', 'despesa', null, 7),
  ('Outras despesas', 'despesa', null, 8)
on conflict (name, type) do nothing;

-- Categorias do sistema não podem ser desativadas nem renomeadas para outro tipo.
create or replace function private.protect_system_categories()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.system_key is not null then
    if tg_op = 'DELETE' or new.type is distinct from old.type or not new.active or new.system_key is distinct from old.system_key then
      raise exception 'Categoria usada pelo sistema: pode ser renomeada, mas não removida ou desativada.' using errcode = 'P0001';
    end if;
  elsif tg_op = 'UPDATE' and new.system_key is not null then
    raise exception 'Operação não permitida.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger financial_categories_protect
before update or delete on public.financial_categories
for each row execute function private.protect_system_categories();

revoke execute on function private.protect_system_categories() from public, anon, authenticated;
