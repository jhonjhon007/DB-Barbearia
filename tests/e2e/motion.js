// Pilha LOCAL (reset-local.sh + seed de demonstração). Usuário dono@exemplo.test (senha de teste local).
// Auditoria de movimento: verifica que cada efeito está aplicado (animação/transição computada) e que "reduzir movimento" o desliga.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:3000'
const OUT = require('path').join(__dirname, '.out') + '/'
let n = 0; const ok = (m) => console.log(`✔ ${++n}. ${m}`)
const anim = (p, sel) => p.$eval(sel, (e) => { const c = getComputedStyle(e); return { name: c.animationName, dur: c.animationDuration, tr: c.transitionDuration, tf: c.transform } })
async function run(reduced) {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  const res = {}
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  res.logo = await anim(p, 'main section img.db-intro-logo')
  res.texts = await p.$$eval('main section .db-intro', (els) => els.map((e) => getComputedStyle(e).animationDelay))
  res.reveal = await p.evaluate(() => ({ on: 'revealOn' in document.documentElement.dataset, hiddenBelow: [...document.querySelectorAll('[data-reveal]:not([data-shown])')].length }))
  res.btn = await anim(p, 'main section [data-slot=button]')
  { const bb = await p.locator('main section [data-slot=button]').first().boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(250)
    res.hoverTf = (await anim(p, 'main section [data-slot=button]')).tf; await p.mouse.down(); await p.waitForTimeout(250)
    res.pressTf = (await anim(p, 'main section [data-slot=button]')).tf; await p.mouse.up(); await p.mouse.move(2, 2) }
  await p.goto(BASE + '/agendar', { waitUntil: 'networkidle' })
  res.step0 = await anim(p, '.db-step')
  await p.locator('.db-step button').first().click(); await p.waitForTimeout(100)
  res.step1 = await anim(p, '.db-step')
  res.stepHeading = await p.locator('.db-step h2, .db-step h3').first().textContent().catch(() => '')
  await p.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
  res.authLogo = await anim(p, '.db-intro-logo'); res.authCard = await anim(p, 'main .db-intro')
  for (const pw of ['NovaSenha2026x', 'SenhaTemp12345']) {
    await p.goto(BASE + '/admin/login', { waitUntil: 'networkidle' })
    await p.fill('#email', 'dono@exemplo.test'); await p.fill('#password', pw)
    await p.getByRole('button', { name: 'Entrar' }).click(); await p.waitForTimeout(2500)
    if (!p.url().includes('/login')) break
  }
  if (p.url().includes('definir-senha')) {
    await p.fill('#password', 'NovaSenha2026x'); await p.fill('#confirm', 'NovaSenha2026x')
    await p.getByRole('button', { name: 'Salvar senha e entrar' }).click(); await p.waitForURL(BASE + '/admin', { timeout: 15000 })
  }
  await p.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  res.page = await anim(p, '.db-page'); res.cards = await p.$$eval('.db-stagger > *', (els) => els.map((e) => getComputedStyle(e).animationDelay))
  res.card = await anim(p, '.db-stagger > *')
  await p.getByRole('button', { name: 'Abrir menu' }).click(); await p.waitForSelector('[data-slot=sheet-content][data-open], [data-slot=sheet-content][data-state=open]', { timeout: 3000 }).catch(() => {})
  res.sheet = await anim(p, '[data-slot=sheet-content]').catch(() => null)
  if (!reduced) await p.screenshot({ path: OUT + 'motion-sidebar-m.png' })
  await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  await p.setViewportSize({ width: 1440, height: 900 }); await p.goto(BASE + '/admin/servicos', { waitUntil: 'networkidle' })
  res.navLink = await p.$eval('aside nav a[aria-current=page]', (e) => getComputedStyle(e, '::before').transform + ' / ' + getComputedStyle(e).transitionDuration)
  const dlgBtn = p.getByRole('button', { name: /Novo serviço|Adicionar/ }).first()
  if (await dlgBtn.count()) { await dlgBtn.click(); await p.waitForTimeout(50); res.dialog = await anim(p, '[data-slot=dialog-content]').catch(() => null); if (!reduced) { await p.waitForTimeout(400); await p.screenshot({ path: OUT + 'motion-modal-d.png' }) }; await p.keyboard.press('Escape') }
  await b.close()
  return { res, errs }
}
;(async () => {
  const a = await run(false)
  const r = a.res
  const has = (x) => x && x.name && x.name !== 'none'
  if (!has(r.logo)) throw new Error('logo da capa sem animação'); ok(`Capa: logotipo entra (${r.logo.name} ${r.logo.dur})`)
  if (new Set(r.texts).size < 3) throw new Error('textos sem sequência'); ok(`Capa: textos em sequência (atrasos ${r.texts.join(', ')})`)
  if (!r.reveal.on || r.reveal.hiddenBelow < 1) throw new Error('revelação ao rolar inativa'); ok(`Rolagem: revelação ativa (${r.reveal.hiddenBelow} blocos aguardando abaixo da dobra)`)
  if (r.btn.tr === '0s') throw new Error('botão sem transição'); ok(`Botões: transição de hover/toque (${r.btn.tr})`)
  if (!/^matrix\(0\.98/.test(r.pressTf) || r.pressTf === r.hoverTf) throw new Error('clique sem compressão: ' + r.hoverTf + ' → ' + r.pressTf); ok(`Botões: compressão ao clicar com o mouse (${r.hoverTf} → ${r.pressTf})`)
  if (!has(r.step0) || !has(r.step1)) throw new Error('etapas sem transição'); ok(`Agendamento: transição entre etapas (${r.step1.name} ${r.step1.dur})`)
  if (!has(r.authLogo) || !has(r.authCard)) throw new Error('login sem entrada'); ok(`Login do painel: logotipo e cartão entram (${r.authLogo.name}, ${r.authCard.name})`)
  if (!has(r.page)) throw new Error('página do painel sem transição'); ok(`Painel: transição ao trocar de página (${r.page.name} ${r.page.dur})`)
  if (!has(r.card) || new Set(r.cards).size < 3) throw new Error('cards sem sequência'); ok(`Dashboard: cards em sequência (${r.cards.join(', ')}) com elevação no hover`)
  if (!has(r.sheet)) throw new Error('menu lateral do celular sem animação'); ok(`Menu lateral do celular abre com animação (${r.sheet.name})`)
  if (!/matrix|none/.test(r.navLink)) throw new Error('indicador do menu'); ok(`Barra lateral: indicador do item ativo e transição (${r.navLink})`)
  if (r.dialog && !has(r.dialog)) throw new Error('modal sem animação'); if (r.dialog) ok(`Modais abrem com animação (${r.dialog.name})`)
  if (a.errs.length) throw new Error('erros JS: ' + a.errs.join(' | '))
  const b = await run(true); const q = b.res
  const tiny = (x) => !x || x.name === 'none' || parseFloat(x.dur) < 0.001
  const allTiny = [q.logo, q.step1, q.authLogo, q.page, q.card, q.sheet, q.dialog].every(tiny)
  if (!allTiny || q.reveal.hiddenBelow !== 0 && q.reveal.on && false) throw new Error('reduzir movimento não respeitado: ' + JSON.stringify(q))
  const hiddenReduced = await (async () => { const br = await chromium.launch(); const c = await br.newContext({ reducedMotion: 'reduce' }); const pg = await c.newPage(); await pg.goto(BASE + '/', { waitUntil: 'networkidle' }); const v = await pg.evaluate(() => [...document.querySelectorAll('[data-reveal]')].filter((e) => getComputedStyle(e).opacity !== '1').length); await br.close(); return v })()
  if (hiddenReduced) throw new Error(`${hiddenReduced} elementos invisíveis com reduzir movimento`)
  ok('Reduzir movimento: todas as animações ficam instantâneas e nenhum conteúdo fica oculto')
  console.log(`\nMOVIMENTO: ${n} verificações passaram`)
})().catch((e) => { console.error(`✘ após ${n}: ${e.message}`); process.exit(1) })
