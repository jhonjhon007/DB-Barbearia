// Varredura de responsividade: sem rolagem horizontal, sem erros de console. Ver README.md.
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:3100'
const widths = [360, 390, 430, 768, 1024, 1440]
const pages = (process.env.PAGES || '/,/agendar,/privacidade,/admin/login,/admin/primeiro-acesso').split(',')
;(async () => {
  const browser = await chromium.launch()
  let fails = 0
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, storageState: process.env.STATE || undefined })
    for (const p of pages) {
      const page = await ctx.newPage()
      const errors = []
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)))
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 160)))
      const res = await page.goto(BASE + p, { waitUntil: 'networkidle' })
      const m = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth, iw = window.innerWidth
        const offenders = sw > iw ? [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.right > iw + 1 && r.width > 0 }).slice(0, 5).map(e => e.tagName + '.' + String(e.className).slice(0, 60)) : []
        return { sw, iw, offenders }
      })
      const ok = res.status() < 400 && m.sw <= m.iw && errors.length === 0
      if (!ok) fails++
      console.log(`${ok ? 'OK  ' : 'FAIL'} ${w}px ${p} status=${res.status()} scroll=${m.sw}/${m.iw} ${m.offenders.join(' ')} ${errors.join(' | ')}`)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${p.replace(/\//g, '_') || 'home'}-${w}.png`, fullPage: true })
      await page.close()
    }
    await ctx.close()
  }
  await browser.close()
  console.log(fails ? `FALHAS: ${fails}` : 'TODAS AS PÁGINAS OK')
})()
