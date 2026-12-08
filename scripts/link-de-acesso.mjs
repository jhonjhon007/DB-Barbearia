#!/usr/bin/env node
// Gera um LINK DE ACESSO DE USO ÚNICO para o proprietário definir a senha, sem depender de e-mail (SMTP).
// Usa a API oficial de administração do Supabase Auth (generateLink, tipo "recovery"): não altera tabelas
// internas, não desativa nenhuma proteção e não define senha — quem define é a própria pessoa, no painel.
//
// Uso (a chave secreta vem do ambiente; nunca a coloque no código, no git ou em mensagens):
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=... \
//     node scripts/link-de-acesso.mjs <email> <url-do-site>
//
// O link abre /admin/acesso (só consome o token quando a pessoa clica em "Continuar"), vale 1 hora
// e funciona uma única vez. Gerar outro invalida o anterior.
const [email, site] = process.argv.slice(2)
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY
if (!email || !site || !url || !key) {
  console.error("Uso: SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/link-de-acesso.mjs <email> <url-do-site>")
  process.exit(2)
}
const res = await fetch(`${url.replace(/\/$/, "")}/auth/v1/admin/generate_link`, {
  method: "POST",
  headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify({ type: "recovery", email }),
})
const body = await res.json().catch(() => ({}))
const hashed = body?.hashed_token ?? body?.properties?.hashed_token
if (!res.ok || !hashed) {
  console.error(`Falha ao gerar o link (${res.status}): ${body?.msg ?? body?.error_description ?? body?.message ?? "sem detalhes"}`)
  process.exit(1)
}
const link = new URL("/admin/acesso", site)
link.searchParams.set("token_hash", hashed)
link.searchParams.set("type", "recovery")
console.log(link.toString())
