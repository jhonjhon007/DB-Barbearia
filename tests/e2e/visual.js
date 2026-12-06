// Auditoria visual mobile-first (além de overflow): legibilidade, alvos de toque, cortes e erros.
// Uso: STATE=tests/e2e/.out/owner.json BASE=http://localhost:3000 node tests/e2e/visual.js
// Critérios (por página × largura):
//  - overflow horizontal: nenhum;
//  - texto visível < 12 px: nenhum (rótulos e números incluídos);
//  - em telas ≤ 430 px, controles interativos com altura < 40 px (meta prática para dedo; WCAG 2.5.8 exige 24 px)
//    — links dentro de parágrafos ficam de fora;
//  - texto cortado sem reticências (scrollWidth > clientWidth em elemento sem overflow visível): relatado.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:3000'
const widths = (process.env.WIDTHS || '360,390,430,768,1024,1440').split(',').map(Number)
const pages = (process.env.PAGES ||
  '/,/agendar,/privacidade,/admin/login,/admin,/admin/agenda,/admin/agendamentos,/admin/clientes,/admin/servicos,/admin/horarios,/admin/estoque,/admin/financeiro,/admin/financeiro?aba=fluxo,/admin/caixa,/admin/relatorios,/admin/site,/admin/configuracoes').split(',')

;(async () => {
  const browser = await chromium.launch()
  const summary = {}
  let fails = 0
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, storageState: process.env.STATE || undefined })
    for (const p of pages) {
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
      await page.goto(BASE + p, { waitUntil: 'networkidle' })
      const m = await page.evaluate((mobile) => {
        const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[aria-hidden=true], .sr-only') }
        const label = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('name') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
        const small = new Set(); const tiny = []; const clipped = []
        for (const e of document.querySelectorAll('body *')) {
          if (!vis(e)) continue
          const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
          if (own) {
            const fs = parseFloat(getComputedStyle(e).fontSize)
            if (fs < 12) small.add(`${fs}px "${label(e)}"`)
            const s = getComputedStyle(e)
            if (e.scrollWidth > e.clientWidth + 1 && s.overflow === 'hidden' && s.textOverflow !== 'ellipsis') clipped.push(label(e))
          }
        }
        if (mobile) {
          for (const e of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]')) {
            if (!vis(e) || e.closest('p, footer small')) continue
            if (e.matches('input[type=checkbox], input[type=radio]')) continue // o rótulo é o alvo
            const r = e.getBoundingClientRect()
            if (r.height < 40) tiny.push(`${Math.round(r.height)}px ${e.tagName.toLowerCase()} "${label(e)}"`)
          }
        }
        return { overflow: document.documentElement.scrollWidth > innerWidth, small: [...small], tiny: [...new Set(tiny)], clipped: [...new Set(clipped)] }
      }, w <= 430)
      const bad = m.overflow || m.small.length || m.tiny.length || errors.length
      if (bad) fails++
      const key = p
      summary[key] ??= []
      summary[key].push({ w, ...m, errors })
      console.log(`${bad ? 'REVER' : 'OK   '} ${String(w).padStart(4)}px ${p}${m.overflow ? ' OVERFLOW' : ''}${m.small.length ? ` texto<12px:${m.small.length}` : ''}${m.tiny.length ? ` toque<40px:${m.tiny.length}` : ''}${m.clipped.length ? ` cortado:${m.clipped.length}` : ''}${errors.length ? ' ERROS:' + errors.join('|') : ''}`)
      if (process.env.VERBOSE && bad) for (const k of ['small', 'tiny', 'clipped']) if (m[k].length) console.log(`        ${k}: ${m[k].slice(0, 12).join(' · ')}`)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${(p.replace(/[/?=]/g, '_') || 'home')}-${w}.png`, fullPage: true })
      await page.close()
    }
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `\nPONTOS A REVER: ${fails} combinações` : '\nTODAS AS COMBINAÇÕES OK')
  process.exitCode = fails ? 1 : 0
})()
