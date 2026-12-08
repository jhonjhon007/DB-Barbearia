// Auditoria de navegação do site público: todo link e botão leva a algum lugar válido.
// Rodar contra a pilha LOCAL com o conteúdo de demonstração (supabase/demo/seed-demo.sql) aplicado.
// Uso: BASE=http://localhost:3000 node tests/e2e/navigation.js
// Contra PRODUÇÃO use SKIP_BOOKING=1: percorre o agendamento até a revisão, mas não confirma (não grava nada).
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:3000'
const PAGES = ['/', '/agendar', '/privacidade']
const EXTERNAL_OK = [/^https:\/\/wa\.me\/55\d{10,11}(\?text=.+)?$/, /^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?$/, /^https:\/\/www\.google\.com\/maps\//, /^https:\/\/calendar\.google\.com\/calendar\/render\?/]
let step = 0
const ok = (m) => console.log(`✔ ${++step}. ${m}`)

;(async () => {
  const browser = await chromium.launch()
  const errors = []
  try {
    for (const width of [390, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(`${width}px ${e.message}`))
      for (const path of PAGES) {
        await page.goto(BASE + path, { waitUntil: 'networkidle' })
        const links = await page.$$eval('a[href]', (as) => as.filter((a) => a.getClientRects().length || a.closest('header')).map((a) => ({ href: a.getAttribute('href'), abs: a.href, text: (a.textContent || a.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40), blank: a.target === '_blank' })))
        const bad = []
        for (const l of links) {
          if (l.abs.startsWith(BASE)) {
            const u = new URL(l.abs)
            const r = await page.request.get(u.origin + u.pathname)
            if (r.status() >= 400) bad.push(`${l.text} → ${u.pathname} (${r.status()})`)
            if (u.hash) {
              const doc = await (await page.request.get(u.origin + u.pathname)).text()
              if (!doc.includes(`id="${u.hash.slice(1)}"`)) bad.push(`${l.text} → âncora ${u.hash} inexistente`)
            }
          } else if (!EXTERNAL_OK.some((re) => re.test(l.abs))) bad.push(`${l.text} → externo inesperado ${l.abs}`)
          else if (!l.blank) bad.push(`${l.text} → externo sem nova aba`)
        }
        if (bad.length) throw new Error(`${width}px ${path}: ${bad.join(' | ')}`)
        ok(`${width}px ${path}: ${links.length} links válidos (internos respondem, âncoras existem, externos conhecidos em nova aba)`)
        const dead = await page.$$eval('button', (bs) => bs.filter((b) => b.getClientRects().length && !b.disabled && !b.type?.match(/submit/) && !b.onclick && !b.getAttribute('aria-controls') && !b.getAttribute('aria-expanded') && !b.closest('form')).map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim()).filter((t) => !t))
        if (dead.length) throw new Error(`${width}px ${path}: botões sem rótulo: ${dead.length}`)
      }

      // Menu e âncoras da home
      await page.goto(BASE + '/', { waitUntil: 'networkidle' })
      for (const label of ['Trabalhos', 'Serviços', 'Sobre', 'Contato']) {
        if (width < 768) await page.getByRole('button', { name: /abrir menu|menu/i }).click()
        await page.getByRole('link', { name: label, exact: true }).first().click()
        await page.waitForTimeout(700)
        const id = { Trabalhos: 'trabalhos', Serviços: 'servicos', Sobre: 'sobre', Contato: 'contato' }[label]
        const top = await page.$eval(`#${id}`, (el) => el.getBoundingClientRect().top)
        if (top < -5 || top > 200) throw new Error(`${width}px menu "${label}" não levou à seção (top=${top})`)
      }
      ok(`${width}px menu leva a Trabalhos, Serviços, Sobre e Contato${width < 768 ? ' (menu do celular abre e fecha)' : ''}`)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.getByRole('link', { name: /Conhecer nossos trabalhos/ }).click()
      await page.waitForTimeout(700)
      const ptop = await page.$eval('#trabalhos', (el) => el.getBoundingClientRect().top)
      if (ptop < -5 || ptop > 200) throw new Error(`${width}px "Conhecer nossos trabalhos" não levou ao portfólio (top=${ptop})`)
      await page.getByRole('main').getByRole('link', { name: /Agendar meu horário/ }).first().click()
      await page.waitForURL('**/agendar')
      ok(`${width}px capa: "Conhecer nossos trabalhos" leva ao portfólio e "Agendar meu horário" abre o agendamento`)
      await ctx.close()
    }

    // Portfólio: ampliação das fotos (abre, navega com a seta, fecha com Esc)
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(BASE + '/', { waitUntil: 'networkidle' })
      const photos = page.locator('#trabalhos button[aria-label^="Ampliar"]')
      const n = await photos.count()
      if (n) {
        await photos.first().click()
        await page.locator('dialog[open]').waitFor()
        const first = await page.locator('dialog[open] p').first().textContent()
        await page.keyboard.press('ArrowRight')
        const second = await page.locator('dialog[open] p').first().textContent()
        if (first === second) throw new Error('Seta não avançou a foto ampliada')
        await page.keyboard.press('Escape')
        if (await page.locator('dialog[open]').count()) throw new Error('Esc não fechou a foto ampliada')
        ok(`Portfólio: ${n} fotos; ampliação abre, avança com a seta e fecha com Esc`)
      }
      await ctx.close()
    }

    // Agendamento completo no celular, como um cliente
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(BASE + '/agendar', { waitUntil: 'networkidle' })
    await p.getByRole('button', { name: /Corte \+ barba/ }).click()
    await p.getByRole('heading', { name: 'Escolha a data' }).waitFor()
    await p.locator('ul button').first().click()
    await p.getByRole('heading', { name: 'Escolha o horário' }).waitFor()
    await p.locator('ul button').first().waitFor()
    const slot = (await p.locator('ul button').first().innerText()).trim()
    await p.locator('ul button').first().click()
    await p.fill('#bk-name', 'Visitante Demonstração')
    await p.fill('#bk-phone', '13999990000')
    await p.getByRole('button', { name: 'Continuar' }).click()
    if (!(await p.getByText('Aceite a política', { exact: false }).count()) && !(await p.locator('[aria-invalid=true]').count())) throw new Error('Consentimento não exigido')
    await p.locator('input[type=checkbox]').check()
    await p.getByRole('button', { name: 'Continuar' }).click()
    await p.getByRole('heading', { name: 'Confira e confirme' }).waitFor()
    if (process.env.SKIP_BOOKING) {
      ok(`Agendamento no celular até a revisão (Corte + barba, ${slot}); confirmação não enviada (SKIP_BOOKING)`)
      await ctx.close()
      if (errors.length) throw new Error('Erros de página: ' + errors.join(' | '))
      console.log(`\nNAVEGAÇÃO: ${step} verificações passaram`)
      return
    }
    await p.getByRole('button', { name: /Confirmar agendamento/ }).click()
    await p.getByRole('heading', { name: 'Agendamento recebido!' }).waitFor({ timeout: 15000 })
    const success = await p.$$eval('a[href]', (as) => as.map((a) => a.href))
    for (const re of [EXTERNAL_OK[0], EXTERNAL_OK[3]]) if (!success.some((h) => re.test(h))) throw new Error('Tela de sucesso sem link ' + re)
    ok(`Agendamento completo no celular (Corte + barba, ${slot}), com links de WhatsApp e Google Agenda na confirmação`)
    await p.getByRole('link', { name: 'Voltar ao site' }).click()
    await p.waitForURL(BASE + '/')
    ok('"Voltar ao site" retorna à home')
    await ctx.close()

    if (errors.length) throw new Error('Erros de página: ' + errors.join(' | '))
    console.log(`\nNAVEGAÇÃO: ${step} verificações passaram`)
  } catch (e) {
    console.error(`✘ FALHOU após ${step} verificações: ${e.message}`)
    process.exitCode = 1
  } finally {
    await browser.close()
  }
})()
