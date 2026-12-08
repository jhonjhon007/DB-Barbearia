# Autenticação em produção — procedimento

Projeto Supabase `db-barbearia` (ref `pijzeapyunqicibjxxjj`). Tudo abaixo já foi validado na pilha
**local** com `supabase/config.jsonc` (mesmos valores) e `tests/e2e/auth.js` (22 verificações).
Nenhum passo deste guia foi aplicado em produção sem aprovação do proprietário.

## Situação em 08/12/2026

| Item | Estado |
|------|--------|
| Migration `auth_signup_gate` (função do hook) | Aplicada em produção |
| E-mail autorizado (`private.bootstrap`) | `jonathan.jpba@gmail.com` |
| Usuário proprietário | Criado pelo painel do Supabase (Add user, Auto Confirm); papel `owner`; senha definitiva ainda não definida (o painel exige a troca no 1º login) |
| Site URL / Redirect URLs | **Pendente** (passo 2) — endereço atual: `https://db-barbearia-sepia.vercel.app` |
| Hook Before User Created | **Pendente** (passo 4) |
| Desligar "Allow new users to sign up" | **Recomendado agora** (passo 9): o proprietário já existe |
| Política de senha, templates, aviso de troca de senha | **Pendentes** (passos 3, 5, 6) |
| SMTP próprio | **Pendente**: sem ele, "Esqueci a senha" provavelmente não entrega para o e-mail do proprietário |

## Como o primeiro acesso funciona

1. O e-mail do proprietário é gravado em `private.bootstrap` (só via SQL pelo responsável técnico).
2. Em `/admin/primeiro-acesso` a pessoa informa o e-mail. A resposta é sempre a mesma
   ("Se este e-mail estiver autorizado…"), para não revelar qual é o e-mail correto.
3. Só o e-mail autorizado recebe o link. Ao confirmar, o gatilho do banco cria o perfil `owner`
   (uma única vez: se já existir proprietário, ninguém mais recebe o papel).
4. A pessoa define a senha (mín. 10 caracteres, letras e números) e entra no painel.
5. Depois disso `/admin/primeiro-acesso` mostra "Acesso já configurado".

Camadas de proteção contra cadastros indevidos:
- **Hook `Before User Created`** (`public.hook_before_user_created`): o Auth recusa criar qualquer
  usuário, exceto o e-mail autorizado e somente antes de existir proprietário. Vale também para quem
  chama a API do Auth diretamente com a chave pública.
- **Gatilho de primeiro acesso**: mesmo que um usuário exista, só o e-mail autorizado e confirmado vira `owner`.
- **RLS**: sem papel `owner`, nenhuma tabela administrativa é acessível.
- Usuários criados pelo painel do Supabase (Authentication > Users) não passam pelo hook — é a via de
  emergência, restrita a quem tem acesso à conta do Supabase.

## Pré-requisito: envio de e-mail (SMTP)

O SMTP padrão do Supabase **só entrega para membros da equipe da organização Supabase** e tem limite
baixo por hora. Escolha uma opção:

- **A. Provisória:** o e-mail do proprietário é o mesmo de um membro da organização Supabase. Funciona
  para o primeiro acesso e para recuperar senha, mas sem garantia de entrega.
- **B. Recomendada antes do lançamento:** SMTP próprio (Authentication > Emails > SMTP Settings), por
  exemplo Brevo (remetente verificado, sem domínio próprio) ou Resend (exige domínio). Configurar SPF/DKIM
  do domínio. As credenciais ficam só no painel do Supabase — nunca no repositório.

## Passos no painel do Supabase (nível 2: executar só após aprovação)

| # | Onde | O que configurar |
|---|------|------------------|
| 1 | Banco (migration) | Aplicar `supabase/migrations/*_auth_signup_gate.sql` (cria a função do hook; sem efeito até o passo 4) |
| 2 | Authentication > URL Configuration | **Site URL** = `https://db-barbearia-sepia.vercel.app` (trocar pelo domínio próprio quando houver). **Redirect URLs**: `https://db-barbearia-sepia.vercel.app/auth/callback`, `http://localhost:3000/auth/callback` e as prévias da Vercel `https://db-barbearia-*-jonathanjpba-5639s-projects.vercel.app/**` |
| 3 | Authentication > Sign In / Providers > Email | Confirm email **ligado**; Secure password change **ligado**; tamanho mínimo da senha **10**; requisitos **letras e números** |
| 4 | Authentication > Hooks | **Before User Created** → Postgres → schema `public`, função `hook_before_user_created` |
| 5 | Authentication > Emails > Templates | Copiar assunto e HTML de `supabase/templates/` (confirmation, magic_link, recovery, invite, email_change) — os modelos usam `token_hash` e funcionam mesmo se o link for aberto em outro aparelho |
| 6 | Authentication > Emails > Notifications | Ativar "Password changed" com `password_changed_notification.html` |
| 7 | Authentication > Rate Limits | Manter os padrões (envio de e-mail limitado por hora) |
| 8 | SQL (após receber o e-mail do proprietário) | `update private.bootstrap set owner_email = '<e-mail informado pelo proprietário>' where id = 1;` |
| 9 | Após o primeiro acesso concluído | Opcional (redundante com o hook): desligar "Allow new users to sign up". Login e recuperação de senha continuam funcionando |

> Importante: o Site URL é usado nos links dos e-mails. Enquanto o site não tiver endereço público
> definitivo, use a URL da prévia aprovada e atualize quando o domínio for publicado.

## Verificação depois de configurar

1. Em `/admin/primeiro-acesso`, informar um e-mail qualquer → mensagem neutra, nenhum e-mail chega.
2. Informar o e-mail autorizado → chega "Confirme seu acesso ao painel — DB Barbearia".
3. Abrir o link (pode ser no celular) → tela "Definir senha" → painel.
4. `select count(*) from public.profiles where role = 'owner'` → 1.
5. "Esqueci a senha" no login → chega "Redefinir senha — DB Barbearia" → nova senha funciona.

## Reverter

- Hook: Authentication > Hooks > desativar (o restante continua funcionando).
- Função: nova migration com `drop function public.hook_before_user_created(jsonb);` (desativar o hook antes).
- Templates/URLs: voltar aos valores anteriores no painel.

## Risco conhecido

Alguns e-mails corporativos (ex.: verificação de links do Outlook/Microsoft 365) abrem links
automaticamente e podem consumir o link de uso único. Se acontecer, basta pedir um novo link.
Com Gmail isso não ocorre.
