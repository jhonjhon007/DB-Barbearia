# Autenticação em produção — procedimento

Projeto Supabase `db-barbearia` (ref `pijzeapyunqicibjxxjj`). Tudo abaixo já foi validado na pilha
**local** com `supabase/config.jsonc` (mesmos valores) e `tests/e2e/auth.js` (22 verificações).
Nenhum passo deste guia foi aplicado em produção sem aprovação do proprietário.

## Situação em 08/12/2026 (aplicado via Management API, com autorização do responsável)

| Item | Estado |
|------|--------|
| Migration `auth_signup_gate` (função do hook) | Aplicada |
| E-mail autorizado (`private.bootstrap`) | `jonathan.jpba@gmail.com` (provisório até a entrega ao Daniel) |
| Usuário proprietário | Existe, confirmado, papel `owner`; o painel exige trocar a senha provisória no 1º login |
| Site URL | `https://db-barbearia-sepia.vercel.app` |
| Redirect URLs | `https://db-barbearia-sepia.vercel.app/auth/callback`, `https://db-barbearia-*-jonathanjpba-5639s-projects.vercel.app/**`, `http://localhost:3000/auth/callback` |
| Hook Before User Created | **Ligado** (`pg-functions://postgres/public/hook_before_user_created`) |
| "Allow new users to sign up" | **Desligado** (login, recuperação e troca de senha continuam funcionando) |
| Política de senha | Mínimo 10, letras e números; troca de senha exige login recente |
| SMTP próprio (Brevo) | Host/porta/remetente configurados; usuário corrigido para o login de relay do Brevo (`…@smtp-brevo.com`) em 08/12. **Pendente**: a senha salva é recusada pelo Brevo (`535 Authentication failed`) — gerar uma **chave SMTP** (`xsmtpsib-…`, não a chave de API nem a senha da conta) e colar no Supabase |
| Modelos de e-mail pt-BR + aviso de senha alterada | **Aplicados** em 08/12 via Management API (conferidos campo a campo; links com `token_hash` → `/auth/callback`) |

Backup da configuração anterior: guardado fora do repositório (valores padrão do Supabase: Site URL `http://localhost:3000`,
sem Redirect URLs, cadastro aberto, senha mínima 6, hook desligado).

### Configurar o SMTP do Brevo (gratuito, 300 e-mails/dia)

1. Brevo → menu do perfil → **SMTP & API** → aba **SMTP** → **Generate a new SMTP key** (nome: `supabase-db-barbearia`). Copie a chave.
2. Supabase → projeto `db-barbearia` → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP**:
   - Sender email: `jonathanpintobarbosa@gmail.com` (remetente já verificado no Brevo) · Sender name: `DB Barbearia`
   - Host: `smtp-relay.brevo.com` · Port: `587` · Username: login SMTP mostrado na mesma tela do Brevo (formato `xxxxxxx@smtp-brevo.com`, não o seu e-mail) · Password: a chave do passo 1 (começa com `xsmtpsib-`)
   - Teste: Painel → login → "Esqueci a senha". Se o e-mail não chegar, Supabase → Logs → Auth mostra o motivo (`535` = usuário/chave SMTP errados)
   - Minimum interval between emails: 60 s
3. Salve. Em seguida o responsável técnico aplica os modelos de `supabase/templates/` (o JSON é montado a partir dos arquivos).

Observação: remetente `@gmail.com` enviado por terceiros pode cair no spam. Com domínio próprio, verifique o domínio no
Brevo (SPF/DKIM) e troque o remetente.

### Acesso sem e-mail: link de uso único (procedimento oficial, produção e demonstração)

Para o primeiro acesso, ou se a senha for perdida enquanto o e-mail não funciona. Usa a API oficial de administração
do Supabase Auth (`generate_link`, tipo `recovery`): **não** altera tabelas internas, **não** desliga nenhuma proteção,
**não** cria senha (quem define a senha é a própria pessoa) e preserva o usuário e o papel `owner`.

1. O responsável técnico, com a chave **secreta** do projeto apenas em variável de ambiente (nunca no código, no git ou em mensagens):
   ```bash
   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=<chave secreta> \
     node scripts/link-de-acesso.mjs <email-do-proprietário> <endereço-do-site>
   ```
   - Produção: ref `pijzeapyunqicibjxxjj`, site `https://db-barbearia-sepia.vercel.app`.
   - Demonstração: ref `lqapeowrgpmgvjfqipbf`, site `https://db-barbearia-git-demo-jonathanjpba-5639s-projects.vercel.app`.
   - A chave secreta fica em Supabase → Project Settings → API Keys (aba "Secret keys").
2. O script imprime `…/admin/acesso?token_hash=…&type=recovery`. Entregue o link **somente** ao proprietário, por canal pessoal.
3. Ao abrir, a página **não** consome o link (pré-visualizações de mensageiros e antivírus não o gastam). O token só é usado
   ao clicar em **Continuar**, que leva a **Definir senha** (mínimo 10 caracteres, letras e números) e depois ao painel.
4. Validade: 1 hora, uso único. Gerar um novo link invalida o anterior. Link vencido ou usado → "Link inválido" com botão para o login.

Alternativa sem o script (usuário já com senha): Painel → Configurações → **Alterar senha**.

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
