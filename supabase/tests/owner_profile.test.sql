-- Testes de "Sobre o proprietário" (rascunho x publicado, RLS, validações). Transação com rollback.
-- Uso: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/owner_profile.test.sql
-- Pré-condição: existe um proprietário (ex.: tests/e2e/reset-local.sh).
begin;

create temp table t_ctx (k text primary key, v text);
grant all on t_ctx to anon, authenticated;
insert into t_ctx select 'owner', id::text from public.profiles where role = 'owner' limit 1;
do $$ begin assert (select count(*) from t_ctx) = 1, 'pré-condição: nenhum proprietário'; end $$;

create or replace function pg_temp.expect_error(p_sql text, p_like text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'ESPERAVA ERRO (%), mas executou: %', p_like, p_sql;
exception when others then
  if sqlerrm not ilike '%' || p_like || '%' then
    raise exception 'Erro diferente do esperado (%): %', p_like, sqlerrm;
  end if;
end $$;

-- 1. Começa vazio e oculto
do $$ begin
  assert (select count(*) from public.owner_profile) = 1, 'deve existir exatamente uma linha';
  assert (select name is null and biography is null and photo_path is null and career_start is null and cardinality(specialties) = 0 and not is_published
          from public.owner_profile), 'campos devem começar vazios e a seção oculta';
  assert public.public_owner_profile() is null, 'seção não publicada não pode ser pública';
end $$;

-- 2. Visitante não lê o rascunho nem publica
set local role anon;
select pg_temp.expect_error('select * from public.owner_profile', 'permission denied');
select pg_temp.expect_error('select public.publish_owner_profile()', 'permission denied');
do $$ begin assert public.public_owner_profile() is null, 'anon: deve ver null'; end $$;
reset role;

-- 3. Usuário autenticado sem papel de proprietário: não vê, não altera, não publica
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000dead', true);
do $$ begin assert (select count(*) from public.owner_profile) = 0, 'não proprietário viu o rascunho'; end $$;
update public.owner_profile set name = 'Invasor' where id = 1;
select pg_temp.expect_error('select public.publish_owner_profile()', 'restrito ao proprietário');
reset role;
do $$ begin assert (select name from public.owner_profile) is null, 'não proprietário alterou o rascunho'; end $$;

-- 4. Proprietário: validações
set local role authenticated;
select set_config('request.jwt.claim.sub', (select v from t_ctx where k = 'owner'), true);
select pg_temp.expect_error('select public.publish_owner_profile()', 'Informe o nome');
update public.owner_profile set name = 'Fulano Teste' where id = 1;
select pg_temp.expect_error('select public.publish_owner_profile()', 'biografia');
select pg_temp.expect_error($q$update public.owner_profile set career_start = (now() + interval '40 days')::date, career_start_precision = 'day' where id = 1$q$, 'futuro');
select pg_temp.expect_error($q$update public.owner_profile set career_start = date '2010-05-05' where id = 1$q$, 'owner_profile_start_precision');
select pg_temp.expect_error($q$update public.owner_profile set photo_path = '../x.png' where id = 1$q$, 'owner_profile_photo_path_check');
select pg_temp.expect_error($q$update public.owner_profile set specialties = array[repeat('x', 61)] where id = 1$q$, 'owner_profile_specialties_check');

-- Precisão: ano vira 01/01, mês vira dia 1
update public.owner_profile set career_start = date '2012-08-17', career_start_precision = 'year' where id = 1;
do $$ begin assert (select career_start from public.owner_profile) = date '2012-01-01', 'ano não normalizado'; end $$;
update public.owner_profile set career_start = date '2012-08-17', career_start_precision = 'month' where id = 1;
do $$ begin assert (select career_start from public.owner_profile) = date '2012-08-01', 'mês não normalizado'; end $$;

-- Foto exige texto alternativo para publicar
update public.owner_profile set biography = 'Texto de teste.', photo_path = 'proprietario/00000000-0000-0000-0000-000000000001.webp' where id = 1;
select pg_temp.expect_error('select public.publish_owner_profile()', 'texto alternativo');
update public.owner_profile set photo_alt = 'Foto de teste', specialties = array['Degradê'] where id = 1;

-- 5. Publicar copia o rascunho; editar depois não muda o site até publicar de novo
select public.publish_owner_profile();
do $$ begin
  assert public.public_owner_profile() ->> 'name' = 'Fulano Teste', 'publicação não refletiu';
  assert public.public_owner_profile() -> 'specialties' = '["Degradê"]'::jsonb, 'especialidades não publicadas';
end $$;
update public.owner_profile set name = 'Nome Rascunho' where id = 1;
do $$ begin assert public.public_owner_profile() ->> 'name' = 'Fulano Teste', 'rascunho vazou para o site'; end $$;

-- 6. Despublicar oculta; visitante passa a ver null
select public.unpublish_owner_profile();
reset role;
set local role anon;
do $$ begin assert public.public_owner_profile() is null, 'seção despublicada continuou pública'; end $$;
reset role;

rollback;
\echo 'OWNER_PROFILE: todos os testes passaram'
