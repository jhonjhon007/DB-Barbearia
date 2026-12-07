-- Trava de cadastro no próprio Supabase Auth (hook "Before User Created").
-- Com o cadastro aberto, a chave publishable permite chamar /auth/v1/signup e /auth/v1/otp
-- diretamente. O gatilho de primeiro acesso já impede que esses usuários ganhem papel, mas eles
-- ainda seriam criados (poluindo auth.users e gastando a cota de e-mails).
-- Este hook recusa a criação de QUALQUER usuário, exceto:
--   o e-mail autorizado em private.bootstrap, e somente enquanto ainda não existe proprietário.
-- Só tem efeito depois de ativado em Authentication > Hooks (no remoto) ou no config.jsonc (local).

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(event -> 'user' ->> 'email'));
begin
  if v_email is not null and v_email <> ''
     and not exists (select 1 from public.profiles where role = 'owner')
     and exists (select 1 from private.bootstrap where id = 1 and lower(owner_email) = v_email) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Cadastro desativado.'
  ));
end;
$$;

-- Só o serviço de Auth chama o hook; a API pública não pode.
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
