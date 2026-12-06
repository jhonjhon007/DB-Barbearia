#!/usr/bin/env bash
# Recria o banco LOCAL (supabase start já rodando), aplica as migrations e cria dois usuários de teste:
# dono@exemplo.test (e-mail autorizado → vira proprietário) e intruso@exemplo.test (sem papel).
# As chaves abaixo são as chaves públicas de demonstração da pilha local do Supabase, não de produção.
set -euo pipefail
cd "$(dirname "$0")/../.."
npx -y supabase@latest db reset --local >/dev/null
export PGPASSWORD=postgres
DB="psql -h 127.0.0.1 -p 54322 -U postgres -d postgres"
$DB -qc "update private.bootstrap set owner_email='dono@exemplo.test'"
K=$(npx -y supabase@latest status -o json 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).SECRET_KEY))')
for e in dono intruso; do
  curl -s -o /dev/null -X POST http://127.0.0.1:54321/auth/v1/admin/users -H "apikey: $K" -H "Authorization: Bearer $K" \
    -H "Content-Type: application/json" -d "{\"email\":\"$e@exemplo.test\",\"password\":\"SenhaTemp12345\",\"email_confirm\":true}"
done
$DB -tAc "select 'proprietários: '||count(*) from public.profiles where role='owner'"
