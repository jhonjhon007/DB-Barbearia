// Fluxo REAL de autenticação contra a pilha Supabase LOCAL (nunca produção): e-mails lidos no Mailpit.
// Pré-requisito: banco recém-resetado SEM usuários e com o e-mail autorizado definido:
//   npx supabase db reset --local
//   psql ... -c "update private.bootstrap set owner_email='dono@exemplo.test'"
// Cobre: primeiro acesso por link de e-mail (aberto em OUTRO navegador), definição de senha,
// bloqueio de cadastros não autorizados (hook), login/logout e recuperação de senha.
const { chromium } = require('playwright')
const { execSync } = require('child_process')
const BASE = process.env.BASE || 'http://localhost:3000'
const API = 'http://127.0.0.1:54321/auth/v1'
const MAIL = 'http://127.0.0.1:54324/api/v1'
const KEY = process.env.PUBLISHABLE_KEY
const OWNER = 'dono@exemplo.test'
const sql = (q) => execSync('PGPASSWORD=postgres psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -tA', { input: q }).toString().trim()
let step = 0
const ok = (msg) => console.log(`✔ ${++step}. ${msg}`)
const expectEq = (a, b, msg) => { if (String(a) !== String(b)) throw new Error(`${msg}: esperado ${b}, obtido ${a}`); ok(msg) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function mailTo(addr, { timeout = 20000 } = {}) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    const r = await (await fetch(`${MAIL}/search?query=${encodeURIComponent('to:' + addr)}`)).json()
    if (r.messages?.length) {
      const m = await (await fetch(`${MAIL}/message/${r.messages[0].ID}`)).json()
      return m
    }
    await sleep(500)
  }
  return null
}
const linkFrom = (m) => {
  const href = (m.HTML || '').match(/href="([^"]+)"/)?.[1] ?? (m.Text || '').match(/https?:\/\/\S+/)?.[0]
  return href?.replace(/&amp;/g, '&')
}
const clearMail = () => fetch(`${MAIL}/messages`, { method: 'DELETE' })

async function apiSignup(email) {
  const r = await fetch(`${API}/signup`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'Qualquer12345' }) })
  return r.status
}

;(async () => {
  if (!KEY) throw new Error('Defina PUBLISHABLE_KEY (chave publishable da pilha local).')
  const browser = await chromium.launch()
  const errors = []
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    return p
  }
  try {
    await clearMail()
    expectEq(sql('select count(*) from auth.users'), 0, 'Banco começa sem usuários')

    // 1. Cadastro direto pela API pública é recusado (hook)
    expectEq(await apiSignup('intruso@exemplo.test'), 403, 'Cadastro direto na API com e-mail não autorizado é recusado')

    // 2. Primeiro acesso com e-mail errado: mesma resposta, nenhum e-mail, nenhum usuário
    const a = await newPage()
    await a.goto(BASE + '/admin/primeiro-acesso')
    await a.fill('#email', 'intruso@exemplo.test')
    await a.getByRole('button', { name: 'Receber link de acesso' }).click()
    await a.getByText('Se este e-mail estiver autorizado').waitFor({ timeout: 15000 })
    await sleep(2000)
    expectEq((await (await fetch(`${MAIL}/messages`)).json()).total, 0, 'E-mail não autorizado: resposta neutra e nenhum e-mail enviado')
    expectEq(sql('select count(*) from auth.users'), 0, 'E-mail não autorizado: nenhum usuário criado')

    // 3. Primeiro acesso com o e-mail autorizado (maiúsculas/espaços tolerados)
    await a.goto(BASE + '/admin/primeiro-acesso')
    await a.fill('#email', '  Dono@Exemplo.test ')
    await a.getByRole('button', { name: 'Receber link de acesso' }).click()
    await a.getByText('Se este e-mail estiver autorizado').waitFor({ timeout: 15000 })
    const m1 = await mailTo(OWNER)
    if (!m1) throw new Error('E-mail de primeiro acesso não chegou')
    ok(`E-mail de primeiro acesso recebido: "${m1.Subject}"`)
    expectEq(sql("select count(*) from public.profiles where role='owner'"), 0, 'Papel só é concedido após confirmar o e-mail')

    // 4. Link aberto em OUTRO navegador (ex.: pediu no computador, abriu no celular)
    const link1 = linkFrom(m1)
    if (!link1) throw new Error('Link não encontrado no e-mail')
    const b = await newPage()
    await b.goto(link1)
    await b.waitForURL('**/admin/definir-senha', { timeout: 20000 }).catch(() => {})
    if (!b.url().includes('/admin/definir-senha')) throw new Error('Link do e-mail não abriu em outro navegador: ' + b.url())
    ok('Link de primeiro acesso funciona em outro navegador/dispositivo')
    expectEq(sql("select count(*) from public.profiles where role='owner'"), 1, 'Proprietário criado ao confirmar o e-mail')

    // 5. Senha: fraca recusada, forte aceita
    await b.fill('#password', 'semnumeros'); await b.fill('#confirm', 'semnumeros')
    await b.getByRole('button', { name: 'Salvar senha e entrar' }).click()
    await b.getByText('Inclua pelo menos um número').waitFor({ timeout: 10000 })
    ok('Senha sem números é recusada')
    await b.fill('#password', 'Barbearia2026'); await b.fill('#confirm', 'Barbearia2026')
    await b.getByRole('button', { name: 'Salvar senha e entrar' }).click()
    await b.waitForURL(BASE + '/admin', { timeout: 20000 })
    expectEq(sql("select password_set from public.profiles where role='owner'"), 't', 'Senha definida e painel liberado')

    // 6. Depois do primeiro acesso: tela informa, cadastro direto continua bloqueado (inclusive o e-mail autorizado)
    const c = await newPage()
    await c.goto(BASE + '/admin/primeiro-acesso')
    await c.getByText('Acesso já configurado').waitFor({ timeout: 10000 })
    ok('Tela de primeiro acesso fica desativada após configurar o proprietário')
    expectEq(await apiSignup('outro@exemplo.test'), 403, 'Cadastro de terceiros continua recusado')
    expectEq(await apiSignup(OWNER), 422, 'E-mail do proprietário não pode ser recadastrado') // usuário já existe
    expectEq(sql('select count(*) from auth.users'), 1, 'Apenas um usuário existe no Auth')

    // 7. Logout e login
    await b.getByRole('button', { name: /sair/i }).first().click().catch(async () => {
      await b.getByRole('button', { name: /menu/i }).click(); await b.getByRole('button', { name: /sair/i }).click()
    })
    await b.waitForURL('**/admin/login**', { timeout: 15000 })
    ok('Logout encerra a sessão')
    await b.goto(BASE + '/admin')
    if (!b.url().includes('/admin/login')) throw new Error('Painel acessível após logout')
    ok('Painel volta a exigir login')

    // 8. Recuperação de senha (link aberto em outro navegador)
    await clearMail()
    await c.goto(BASE + '/admin/login')
    await c.getByRole('button', { name: 'Esqueci a senha' }).click()
    await c.fill('#email', OWNER)
    await c.getByRole('button', { name: 'Enviar link' }).click()
    await c.getByText('Se o e-mail estiver cadastrado').waitFor({ timeout: 15000 })
    const m2 = await mailTo(OWNER)
    if (!m2) throw new Error('E-mail de recuperação não chegou')
    ok(`E-mail de recuperação recebido: "${m2.Subject}"`)
    const d = await newPage()
    await d.goto(linkFrom(m2))
    await d.waitForURL('**/admin/definir-senha', { timeout: 20000 }).catch(() => {})
    if (!d.url().includes('/admin/definir-senha')) throw new Error('Link de recuperação falhou: ' + d.url())
    ok('Link de recuperação abre a tela de nova senha (outro navegador)')
    await d.fill('#password', 'NovaSenha2027'); await d.fill('#confirm', 'NovaSenha2027')
    await d.getByRole('button', { name: 'Salvar senha e entrar' }).click()
    await d.waitForURL(BASE + '/admin', { timeout: 20000 })
    ok('Nova senha salva e painel liberado')

    // 9. Senha antiga deixa de funcionar; nova funciona
    const e = await newPage()
    await e.goto(BASE + '/admin/login')
    await e.fill('#email', OWNER); await e.fill('#password', 'Barbearia2026')
    await e.getByRole('button', { name: 'Entrar' }).click()
    await e.getByText('E-mail ou senha incorretos').waitFor({ timeout: 15000 })
    ok('Senha antiga recusada')
    await e.fill('#password', 'NovaSenha2027')
    await e.getByRole('button', { name: 'Entrar' }).click()
    await e.waitForURL(BASE + '/admin', { timeout: 20000 })
    ok('Login com a nova senha')

    // 10. Link de e-mail reutilizado não funciona de novo
    const f = await newPage()
    await f.goto(linkFrom(m2))
    await f.waitForLoadState('networkidle').catch(() => {})
    if (f.url().includes('/admin/definir-senha')) throw new Error('Link de recuperação reutilizável')
    ok('Link de recuperação é de uso único')

    if (errors.length) throw new Error('Erros de página: ' + errors.join(' | '))
    console.log(`\nAUTENTICAÇÃO: ${step} verificações passaram`)
  } catch (err) {
    console.error('✘ FALHOU após ' + step + ' verificações:', err.message)
    process.exitCode = 1
  } finally {
    await browser.close()
  }
})()
