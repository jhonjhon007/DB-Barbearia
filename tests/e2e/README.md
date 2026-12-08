# Testes ponta a ponta (locais)

Rodam contra uma pilha Supabase **local** (Docker) com as mesmas migrations de produção.
Nenhum dado de produção é lido ou alterado.

```bash
npx supabase start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,supavisor,postgres-meta
tests/e2e/reset-local.sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY de `npx supabase status`> \
NEXT_PUBLIC_SITE_URL=http://localhost:3000 npx next dev -p 3000
BASE=http://localhost:3000 node tests/e2e/flow.js          # 32 verificações
BASE=http://localhost:3000 node tests/e2e/modules.js  # 34 verificações em 390 px (rodar após flow.js): serviços, horários, folgas, bloqueios, clientes, agenda manual, liga/desliga
STATE=tests/e2e/.out/owner.json node tests/e2e/visual.js   # 17 páginas × 6 larguras: overflow, texto < 12 px, toque < 40 px no celular, erros
API=http://127.0.0.1:54321 PUBLISHABLE_KEY=<chave local> node tests/e2e/concurrency.js  # 15 reservas simultâneas no mesmo horário → 1; limite por telefone; sem clientes órfãos (requer seed de demonstração)
BASE=http://localhost:3000 node tests/e2e/motion.js  # 12 verificações: entrada da capa, rolagem, botões, etapas do agendamento, login, páginas e cards do painel, menu, modais e "reduzir movimento"
node tests/e2e/navigation.js                                # links/botões de /, /agendar, /privacidade (390 e 1440 px) e agendamento completo; requer supabase/demo/seed-demo.sql aplicado
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=<chave secreta LOCAL> node tests/e2e/ajustes.js  # 17 verificações: capa sem sobreposição (11 resoluções), botões → /agendar com agendamento ligado/desligado, sem depoimentos, "Sobre o proprietário" (rascunho, publicar, despublicar, fotos, prévia) e link de acesso de uso único
STATE=tests/e2e/.out/owner.json BASE=http://localhost:3000 PAGES="/,/admin,/admin/financeiro" node tests/e2e/responsive.js
```

`responsive.js` testa 360, 390, 430, 768, 1024 e 1440 px. `flow.js` precisa de um banco recém-criado (`reset-local.sh`).
Testes SQL das regras de negócio: `supabase/tests/business_rules.test.sql` (rodam numa transação e desfazem tudo).

## Autenticação real (e-mails no Mailpit)

Use a porta 3000: o Site URL local (`supabase/config.jsonc`) é `http://localhost:3000` e os links dos e-mails apontam para ele.

```bash
npx supabase db reset --local
PGPASSWORD=postgres psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -c "update private.bootstrap set owner_email='dono@exemplo.test'"
BASE=http://localhost:3000 PUBLISHABLE_KEY=<PUBLISHABLE_KEY local> node tests/e2e/auth.js   # 22 verificações
```

Cobre: cadastro direto na API recusado (hook), resposta neutra para e-mail não autorizado, link de primeiro acesso
aberto em outro navegador, política de senha, logout, recuperação de senha e link de uso único.
Procedimento de produção: `docs/AUTH-PRODUCAO.md`.
