# Testes ponta a ponta (locais)

Rodam contra uma pilha Supabase **local** (Docker) com as mesmas migrations de produção.
Nenhum dado de produção é lido ou alterado.

```bash
npx supabase start -x studio,imgproxy,realtime,edge-runtime,logflare,vector,supavisor,postgres-meta
tests/e2e/reset-local.sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY de `npx supabase status`> \
NEXT_PUBLIC_SITE_URL=http://localhost:3200 npx next dev -p 3200
node tests/e2e/flow.js          # 32 verificações: auth, configuração, reserva, pagamento, estoque, financeiro, caixa, relatórios
STATE=tests/e2e/.out/owner.json BASE=http://localhost:3200 PAGES="/,/admin,/admin/financeiro" node tests/e2e/responsive.js
```

`responsive.js` testa 360, 390, 430, 768, 1024 e 1440 px. `flow.js` precisa de um banco recém-criado (`reset-local.sh`).
Testes SQL das regras de negócio: `supabase/tests/business_rules.test.sql` (rodam numa transação e desfazem tudo).
