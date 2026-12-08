// Concorrência do agendamento público (pilha LOCAL, com supabase/demo/seed-demo.sql aplicado e agendamento ligado).
// 1) 15 visitantes disputam o MESMO horário ao mesmo tempo → exatamente 1 reserva.
// 2) Um mesmo telefone dispara 5 reservas simultâneas em horários diferentes → no máximo `max_open_per_phone`.
// Uso: API=http://127.0.0.1:54321 PUBLISHABLE_KEY=<chave local> node tests/e2e/concurrency.js
// Nunca rodar contra produção: cria agendamentos.
const { execSync } = require('child_process')
const API = process.env.API || 'http://127.0.0.1:54321'
const KEY = process.env.PUBLISHABLE_KEY
if (!KEY) throw new Error('Defina PUBLISHABLE_KEY (chave publishable da pilha local).')
if (!/127\.0\.0\.1|localhost/.test(API)) throw new Error('Somente contra a pilha local.')
const sql = (q) => execSync(`psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -tAc "${q}"`, { env: { ...process.env, PGPASSWORD: 'postgres' } }).toString().trim()
const rpc = async (fn, body) => {
  const r = await fetch(`${API}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return { ok: r.ok, body: await r.json() }
}
let step = 0
const ok = (m) => console.log(`✔ ${++step}. ${m}`)

;(async () => {
  try {
    const service = sql("select id from public.services where active order by duration_minutes desc limit 1")
    if (!service) throw new Error('Sem serviço ativo: aplique o seed de demonstração.')
    const days = (await rpc('get_available_days', { p_service_id: service })).body
    const dates = (Array.isArray(days) ? days : []).map((d) => (typeof d === 'string' ? d : Object.values(d)[0]))
    let slots = []
    let date
    for (date of dates) {
      slots = ((await rpc('get_available_slots', { p_service_id: service, p_date: date })).body || []).map((s) => s.starts_at)
      if (slots.length >= 6) break
    }
    if (slots.length < 6) throw new Error('Não há horários suficientes livres para o teste.')
    const before = Number(sql('select count(*) from public.appointments'))

    // 1) Mesmo horário, 15 pessoas diferentes ao mesmo tempo
    const target = slots[0]
    const race = await Promise.all(Array.from({ length: 15 }, (_, i) => rpc('create_public_booking', { p_service_id: service, p_starts_at: target, p_name: `Concorrente ${i + 1}`, p_phone: `1399990${String(1000 + i)}`, p_consent: true })))
    const wins = race.filter((r) => r.ok).length
    const msgs = [...new Set(race.filter((r) => !r.ok).map((r) => r.body.message))]
    if (wins !== 1) throw new Error(`Esperava 1 reserva no mesmo horário, obtive ${wins}`)
    const inDb = Number(sql(`select count(*) from public.appointments where starts_at = '${target}' and status in ('pendente','confirmado')`))
    if (inDb !== 1) throw new Error(`Banco tem ${inDb} reservas no mesmo horário`)
    ok(`15 reservas simultâneas no mesmo horário (${date}): 1 aceita, 14 recusadas com aviso claro (${msgs.join(' | ')})`)

    // 2) Mesmo telefone, 5 horários diferentes ao mesmo tempo
    const limit = Number(sql('select coalesce(max_open_per_phone, 99) from public.barbershop_settings where id = 1'))
    const spam = await Promise.all(slots.slice(1, 6).map((s) => rpc('create_public_booking', { p_service_id: service, p_starts_at: s, p_name: 'Mesmo Cliente', p_phone: '13988887777', p_consent: true })))
    const spamWins = spam.filter((r) => r.ok).length
    if (spamWins > limit) throw new Error(`Limite por telefone furado: ${spamWins} > ${limit}`)
    ok(`Mesmo telefone em 5 reservas simultâneas: ${spamWins} aceitas (limite ${limit}), demais recusadas`)

    const after = Number(sql('select count(*) from public.appointments'))
    if (after - before !== wins + spamWins) throw new Error('Contagem de agendamentos divergente')
    const orphans = Number(sql('select count(*) from public.customers c where not exists (select 1 from public.appointments a where a.customer_id = c.id)'))
    if (orphans) throw new Error(`${orphans} cliente(s) sem agendamento criado(s) pelas tentativas recusadas`)
    ok('Nenhum cadastro de cliente órfão criado pelas tentativas recusadas')
    console.log(`\nCONCORRÊNCIA: ${step} verificações passaram`)
  } catch (e) {
    console.error(`✘ FALHOU após ${step} verificações: ${e.message}`)
    process.exitCode = 1
  }
})()
