-- "Sobre o proprietário": biografia do dono da barbearia, editada no painel (Site e conteúdo).
-- Rascunho e versão publicada são separados: o proprietário pode editar e salvar sem afetar o site;
-- "Publicar" copia o rascunho validado para `published`; "Despublicar" só oculta a seção.
-- Todos os campos começam VAZIOS (nada é presumido sobre o proprietário).

create table public.owner_profile (
  id smallint primary key default 1 check (id = 1),
  -- rascunho
  name text check (char_length(name) between 2 and 80),
  professional_title text check (char_length(professional_title) <= 80),
  photo_path text check (photo_path ~ '^proprietario/[0-9a-f-]{36}\.(jpg|png|webp|avif)$'),
  photo_alt text check (char_length(photo_alt) <= 160),
  -- início na profissão e a precisão informada: 'year' (só o ano), 'month' (mês/ano) ou 'day' (data completa)
  career_start date check (career_start >= date '1950-01-01'),
  career_start_precision text check (career_start_precision in ('year', 'month', 'day')),
  how_started text check (char_length(how_started) <= 2000),
  trajectory text check (char_length(trajectory) <= 3000),
  biography text check (char_length(biography) <= 6000),
  specialties text[] not null default '{}' check (
    cardinality(specialties) <= 12
    and not ('' = any (specialties))
    and array_to_string(specialties, E'\n') !~ '[^\n]{61}' -- nenhuma especialidade com mais de 60 caracteres
  ),
  quote text check (char_length(quote) <= 240),
  -- publicação
  published jsonb,
  is_published boolean not null default false,
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint owner_profile_start_precision check ((career_start is null) = (career_start_precision is null)),
  constraint owner_profile_published_has_content check (not is_published or published is not null)
);

comment on table public.owner_profile is 'Seção "Conheça o proprietário" do site. Rascunho nas colunas; versão pública em published.';

-- Linha única, vazia.
insert into public.owner_profile (id) values (1) on conflict (id) do nothing;

-- Data de início nunca no futuro; ano/mês normalizados para o primeiro dia (a precisão guarda o que foi informado).
create or replace function private.owner_profile_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.career_start is not null then
    if new.career_start > (now() at time zone 'America/Sao_Paulo')::date then
      raise exception 'A data de início não pode estar no futuro.';
    end if;
    if new.career_start_precision = 'year' then
      new.career_start := make_date(extract(year from new.career_start)::int, 1, 1);
    elsif new.career_start_precision = 'month' then
      new.career_start := date_trunc('month', new.career_start)::date;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger owner_profile_before_write before insert or update on public.owner_profile
  for each row execute function private.owner_profile_before_write();

-- RLS: somente o proprietário lê e edita (rascunho nunca é público). Sem insert/delete pelo painel.
alter table public.owner_profile enable row level security;
grant select, update on public.owner_profile to authenticated;
create policy owner_select on public.owner_profile for select to authenticated using ((select public.is_owner()));
create policy owner_update on public.owner_profile for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- Publicar: valida o rascunho e copia para a versão pública.
create or replace function public.publish_owner_profile()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.owner_profile;
  v jsonb;
begin
  if not public.is_owner() then
    raise exception 'Acesso restrito ao proprietário.' using errcode = '42501';
  end if;
  select * into p from public.owner_profile where id = 1 for update;
  if p.name is null then
    raise exception 'Informe o nome antes de publicar.';
  end if;
  if coalesce(p.biography, p.how_started, p.trajectory) is null then
    raise exception 'Escreva a biografia (ou como começou / trajetória) antes de publicar.';
  end if;
  if p.photo_path is not null and p.photo_alt is null then
    raise exception 'Descreva a fotografia (texto alternativo) antes de publicar.';
  end if;
  v := jsonb_build_object(
    'name', p.name,
    'professional_title', p.professional_title,
    'photo_path', p.photo_path,
    'photo_alt', p.photo_alt,
    'career_start', p.career_start,
    'career_start_precision', p.career_start_precision,
    'how_started', p.how_started,
    'trajectory', p.trajectory,
    'biography', p.biography,
    'specialties', to_jsonb(p.specialties),
    'quote', p.quote
  );
  update public.owner_profile set published = v, is_published = true, published_at = now() where id = 1;
  return v;
end;
$$;

create or replace function public.unpublish_owner_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Acesso restrito ao proprietário.' using errcode = '42501';
  end if;
  update public.owner_profile set is_published = false where id = 1;
end;
$$;

-- Leitura pública: somente a versão publicada e visível (null quando oculta).
create or replace function public.public_owner_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select published from public.owner_profile where id = 1 and is_published
$$;

revoke execute on function public.publish_owner_profile(), public.unpublish_owner_profile(), public.public_owner_profile() from public, anon, authenticated;
grant execute on function public.publish_owner_profile(), public.unpublish_owner_profile() to authenticated;
grant execute on function public.public_owner_profile() to anon, authenticated;
