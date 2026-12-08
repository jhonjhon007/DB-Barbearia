// Pilha LOCAL (reset-local.sh + seed de demonstração + fotos). Verifica os ajustes de interface:
// capa sem sobreposição em todas as resoluções, botões de agendamento → /agendar, depoimentos fora do site,
// seção "Conheça o proprietário" (rascunho/publicar/despublicar) e o link de acesso de uso único.
// Uso: BASE=http://localhost:3000 SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=<chave local> node tests/e2e/ajustes.js
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const path = require('path')
const BASE = process.env.BASE || 'http://localhost:3000'
const OUT = path.join(__dirname, '.out') + '/'
const DB = (sql) => execFileSync('psql', ['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres', '-tAqc', sql], { env: { ...process.env, PGPASSWORD: 'postgres' } }).toString().trim()
let n = 0; const ok = (m) => console.log(`✔ ${++n}. ${m}`)
const SIZES = [[320, 568], [360, 640], [375, 667], [390, 844], [414, 896], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]]

;(async () => {
  // estado inicial: seção do proprietário vazia e oculta (fotos de execuções anteriores contam como linha de base)
  DB("update public.owner_profile set name=null, professional_title=null, photo_path=null, photo_alt=null, career_start=null, career_start_precision=null, how_started=null, trajectory=null, biography=null, specialties='{}', quote=null, published=null, is_published=false, published_at=null where id=1")
  const baseFotos = DB("select count(*) from storage.objects where bucket_id='public-media' and name like 'proprietario/%'")
  const b = await chromium.launch(); const errs = []
  const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message))

  // 1. Capa: sem indicador de rolagem, sem sobreposição e sem nada interceptando os botões
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1600)
    const r = await p.evaluate(() => {
      const hero = document.querySelector('main section')
      const btns = [...hero.querySelectorAll('[data-slot=button]')]
      const role = [...hero.querySelectorAll('*')].some((e) => /^\s*role\s*$/i.test(e.textContent) && e.children.length <= 1)
      const out = { role, btns: [], overlaps: [] }
      for (const btn of btns) {
        btn.scrollIntoView({ block: 'center' })
        const bb = btn.getBoundingClientRect()
        const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.5, 0.15], [0.5, 0.85]]
        const blocked = pts.map(([x, y]) => document.elementFromPoint(bb.left + bb.width * x, bb.top + bb.height * y)).filter((el) => !el || !btn.contains(el))
        out.btns.push({ text: btn.textContent.trim(), top: Math.round(bb.top + window.scrollY), left: Math.round(bb.left), w: Math.round(bb.width), h: Math.round(bb.height), blocked: blocked.map((e) => e ? e.tagName + '.' + e.className.toString().slice(0, 40) : 'null') })
        // nenhum outro elemento visível da capa (exceto ancestrais, o próprio botão e decorações sem clique) sobre o botão
        for (const el of hero.querySelectorAll('*')) {
          if (el.contains(btn) || btn.contains(el) || getComputedStyle(el).pointerEvents === 'none' || el.closest('[aria-hidden=true]')) continue
          if (btns.some((o) => o.contains(el) || el.contains(o))) continue
          const eb = el.getBoundingClientRect(); if (!eb.width || !eb.height) continue
          const ix = Math.min(eb.right, bb.right) - Math.max(eb.left, bb.left), iy = Math.min(eb.bottom, bb.bottom) - Math.max(eb.top, bb.top)
          if (ix > 1 && iy > 1) out.overlaps.push(`${el.tagName}:${el.textContent.trim().slice(0, 20)} sobre ${btn.textContent.trim()}`)
        }
      }
      return out
    })
    if (r.role) throw new Error(`${w}x${h}: indicador "Role" ainda presente`)
    if (r.btns.length !== 2) throw new Error(`${w}x${h}: esperava 2 botões na capa, achou ${r.btns.length}`)
    const blocked = r.btns.filter((x) => x.blocked.length); if (blocked.length) throw new Error(`${w}x${h}: clique interceptado ${JSON.stringify(blocked)}`)
    if (r.overlaps.length) throw new Error(`${w}x${h}: sobreposição ${r.overlaps.join('; ')}`)
    const [a, c] = r.btns
    const row = Math.abs(a.top - c.top) <= 1, col = Math.abs(a.left - c.left) <= 1 && Math.abs(a.w - c.w) <= 1
    if (!row && !col) throw new Error(`${w}x${h}: botões desalinhados ${JSON.stringify(r.btns)}`)
    const gap = row ? c.left - (a.left + a.w) : c.top - (a.top + a.h)
    if (gap < 8) throw new Error(`${w}x${h}: espaçamento ${gap}px entre os botões`)
    if (w === 1366 || w === 390) await p.screenshot({ path: OUT + `ajustes-capa-${w}.png` })
  }
  ok(`Capa: sem "Role", sem sobreposição nem bloqueio de clique, botões alinhados e espaçados em ${SIZES.length} resoluções (320 a 1920 px)`)

  // 2. Botões de agendamento → /agendar (agendamento ligado e desligado); WhatsApp continua WhatsApp
  for (const booking of [true, false]) {
    DB(`update public.barbershop_settings set booking_enabled = ${booking} where id = 1`)
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h }); await p.goto(BASE + '/', { waitUntil: 'networkidle' })
      if (w < 768) { await p.getByRole('button', { name: /abrir menu|menu/i }).click(); await p.waitForTimeout(300) }
      const links = await p.$$eval('a', (as) => as.filter((a) => a.offsetParent !== null || a.closest('[data-slot=sheet-content]')).map((a) => ({ t: a.textContent.trim().replace(/\s+/g, ' '), href: a.getAttribute('href') })))
      const agendar = links.filter((l) => /agendar/i.test(l.t) && !/whatsapp/i.test(l.t))
      const wrong = agendar.filter((l) => l.href !== '/agendar'); if (wrong.length) throw new Error(`booking=${booking} ${w}px: ${JSON.stringify(wrong)}`)
      if (agendar.length < (w < 768 ? 5 : 5)) throw new Error(`poucos botões de agendamento (${agendar.length}) ${JSON.stringify(agendar)}`)
      const wa = links.filter((l) => /whatsapp/i.test(l.t)); if (!wa.length || wa.some((l) => !/^https:\/\/wa\.me\//.test(l.href))) throw new Error('botões de WhatsApp: ' + JSON.stringify(wa))
      if (w === 1440) ok(`Agendamento ${booking ? 'LIGADO' : 'DESLIGADO'}: ${agendar.length} botões de agendamento visíveis levam a /agendar (${[...new Set(agendar.map((l) => l.t))].join(' | ')}); ${wa.length} de WhatsApp levam ao WhatsApp`)
    }
    await p.setViewportSize({ width: 390, height: 844 }); await p.goto(BASE + '/', { waitUntil: 'networkidle' })
    await p.locator('main section').first().getByRole('link', { name: /Agendar meu horário/ }).click(); await p.waitForURL('**/agendar')
    if (booking) { await p.getByRole('button', { name: /Corte \+ barba/ }).waitFor(); ok('Com agendamento ligado, o botão da capa abre o fluxo interno (serviços listados)') }
    else {
      await p.getByText('As reservas online ainda não estão disponíveis').waitFor()
      const wa = await p.getByRole('link', { name: /Agendar pelo WhatsApp/ }).getAttribute('href'); if (!/^https:\/\/wa\.me\//.test(wa)) throw new Error('fallback sem WhatsApp')
      await p.screenshot({ path: OUT + 'ajustes-agendar-desligado.png' })
      ok('Com agendamento desligado, o botão da capa abre /agendar com o aviso "reservas online ainda não disponíveis" + WhatsApp')
    }
  }
  DB('update public.barbershop_settings set booking_enabled = true where id = 1')

  // 3. Depoimentos fora do site (dados preservados)
  await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  const html = await p.content()
  if (/Quem já passou por aqui|Depoimentos/i.test(html)) throw new Error('seção de depoimentos ainda aparece')
  const kept = DB('select count(*) from public.testimonials')
  ok(`Seção "Quem já passou por aqui" removida do site; ${kept} depoimento(s) de exemplo preservados no banco`)
  if (await p.locator('#proprietario').count()) throw new Error('seção do proprietário visível sem publicação')
  ok('"Conheça o proprietário" fica oculta enquanto não for publicada (todos os campos começam vazios)')

  // 4. Painel: Sobre o proprietário
  const a = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); a.on('pageerror', (e) => errs.push(e.message))
  for (const pw of ['NovaSenha2026x', 'SenhaDoLink2026', 'SenhaTemp12345']) {
    await a.goto(BASE + '/admin/login'); await a.fill('#email', 'dono@exemplo.test'); await a.fill('#password', pw)
    await a.getByRole('button', { name: 'Entrar' }).click(); await a.waitForTimeout(2500); if (!a.url().includes('/login')) break
  }
  if (a.url().includes('definir-senha')) { await a.fill('#password', 'NovaSenha2026x'); await a.fill('#confirm', 'NovaSenha2026x'); await a.getByRole('button', { name: /Salvar senha/ }).click(); await a.waitForURL(BASE + '/admin') }
  await a.goto(BASE + '/admin/site', { waitUntil: 'networkidle' })
  const panel = a.locator('section', { has: a.getByRole('heading', { name: 'Sobre o proprietário' }) })
  await panel.waitFor(); if (await a.getByRole('heading', { name: /Depoimentos/ }).count()) throw new Error('painel de depoimentos ainda no Site e conteúdo')
  await panel.getByText('Não publicada').waitFor()
  await panel.getByRole('button', { name: 'Publicar no site' }).click()
  await a.getByText(/Informe o nome antes de publicar/).waitFor({ timeout: 10000 })
  ok('Publicar sem conteúdo é recusado com a mensagem "Informe o nome antes de publicar"')

  await panel.locator('#name').fill('Nome de Teste'); await panel.locator('#professional_title').fill('Título de teste')
  await panel.locator('#career_start_precision').selectOption('year'); await panel.locator('#career_start').fill('2015')
  const expText = await panel.getByText(/Tempo de experiência/).textContent()
  if (!/Mais de \d+ anos de profissão — desde 2015/.test(expText)) throw new Error('experiência: ' + expText)
  await panel.locator('#career_start_precision').selectOption('month'); await panel.locator('#career_start').fill('2015-03')
  const exp2 = await panel.getByText(/Tempo de experiência/).textContent(); if (!/\d+ anos de profissão — desde março de 2015/.test(exp2)) throw new Error('experiência mês: ' + exp2)
  await panel.locator('#career_start_precision').selectOption('year'); await panel.locator('#career_start').fill('2015')
  ok(`Tempo de experiência calculado ao vivo conforme a precisão ("${expText.split(':')[1].trim()}" / "${exp2.split(':')[1].trim()}")`)

  // foto (imagem gerada localmente só para o teste)
  const img = OUT + 'teste-foto.png'
  const g = await (await b.newContext({ viewport: { width: 400, height: 500 } })).newPage(); await g.setContent('<div style="width:400px;height:500px;background:linear-gradient(135deg,#333,#777)"></div>'); await g.screenshot({ path: img })
  await panel.locator('input[type=file]').setInputFiles(img); await panel.locator('#photo_alt').waitFor({ timeout: 15000 })
  await panel.locator('#how_started').fill('Texto de teste sobre como começou.'); await panel.locator('#biography').fill('Primeiro parágrafo de teste.\n\nSegundo parágrafo de teste.')
  await panel.locator('#specialties').fill('Especialidade A\nEspecialidade B'); await panel.locator('#quote').fill('Frase de teste.')
  await panel.getByRole('button', { name: 'Publicar no site' }).click()
  await a.getByText(/Descreva a fotografia/).waitFor({ timeout: 10000 })
  ok('Foto sem descrição (texto alternativo) não é publicada')
  await panel.locator('#photo_alt').fill('Foto de teste')

  await panel.getByRole('button', { name: 'Pré-visualizar' }).click()
  const dlg = a.locator('[data-slot=dialog-content]'); await dlg.getByRole('heading', { name: 'Nome de Teste' }).waitFor()
  for (const t of ['Conheça o Nome', 'Título de teste', 'Frase de teste.', 'Como começou', 'Especialidade A', 'desde 2015']) if (!(await dlg.getByText(t, { exact: false }).count())) throw new Error('prévia sem: ' + t)
  await a.waitForTimeout(600); await a.screenshot({ path: OUT + 'ajustes-previa.png' }); await a.keyboard.press('Escape')
  ok('Pré-visualização mostra a seção com o conteúdo ainda não salvo (nome, título, frase, blocos, especialidades, experiência)')

  await panel.getByRole('button', { name: 'Salvar rascunho' }).click(); await a.getByText(/Rascunho salvo/).first().waitFor()
  await p.goto(BASE + '/', { waitUntil: 'networkidle' }); if (await p.locator('#proprietario').count()) throw new Error('rascunho apareceu no site')
  ok('Salvar rascunho não altera o site')

  await panel.getByRole('button', { name: 'Publicar no site' }).click(); await a.getByText(/Seção publicada no site/).first().waitFor()
  await a.reload({ waitUntil: 'networkidle' }); await panel.getByText('Publicada no site').waitFor()
  await p.setViewportSize({ width: 1440, height: 900 }); await p.goto(BASE + '/', { waitUntil: 'networkidle' })
  const sec = p.locator('#proprietario'); await sec.waitFor()
  await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(1200)
  const photoOk = await sec.locator('img').first().evaluate((i) => i.complete && i.naturalWidth > 0 && i.alt)
  if (photoOk !== 'Foto de teste') throw new Error('foto publicada: ' + photoOk)
  if (!(await p.locator('header').getByRole('link', { name: 'Nome' }).count())) throw new Error('item "Nome" no menu ausente')
  const order = await p.$$eval('main > section, main > *', (els) => els.map((e) => e.id).filter(Boolean))
  if (order.indexOf('proprietario') > order.indexOf('contato')) throw new Error('ordem das seções: ' + order)
  await sec.screenshot({ path: OUT + 'ajustes-proprietario-desktop.png' })
  await p.setViewportSize({ width: 390, height: 844 }); await p.reload({ waitUntil: 'networkidle' }); await p.locator('#proprietario').scrollIntoViewIfNeeded(); await p.waitForTimeout(1200)
  if ((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) > 1) throw new Error('estouro horizontal no celular')
  await p.locator('#proprietario').screenshot({ path: OUT + 'ajustes-proprietario-celular.png' })
  ok('Publicar mostra a seção no site (antes do Contato), com foto + texto alternativo, item no menu e sem estouro no celular')

  await panel.locator('#name').fill('Nome Alterado'); await panel.getByRole('button', { name: 'Salvar rascunho' }).click(); await a.getByText(/Rascunho salvo/).first().waitFor()
  await a.reload({ waitUntil: 'networkidle' }); await panel.getByText('há alterações não publicadas').waitFor()
  await p.goto(BASE + '/', { waitUntil: 'networkidle' }); if (await p.getByText('Nome Alterado').count()) throw new Error('alteração em rascunho vazou para o site')
  ok('Editar depois de publicar: o site mantém a versão publicada e o painel avisa "há alterações não publicadas"')

  await panel.getByRole('button', { name: 'Despublicar' }).click(); await a.getByRole('alertdialog').getByRole('button', { name: 'Despublicar' }).click()
  await a.getByText(/Seção ocultada do site/).first().waitFor()
  await p.goto(BASE + '/', { waitUntil: 'networkidle' }); if (await p.locator('#proprietario').count()) throw new Error('despublicar não ocultou')
  if (DB("select name from public.owner_profile") !== 'Nome Alterado') throw new Error('despublicar apagou o conteúdo')
  ok('Despublicar oculta a seção e mantém o conteúdo salvo')

  // Troca e remoção de foto: a foto antiga sai do Storage
  const before = DB('select photo_path from public.owner_profile')
  await panel.locator('input[type=file]').setInputFiles(img); await a.waitForFunction((old) => { const v = document.querySelector('input[name=photo_path]')?.value; return v && !v.endsWith(old.split('/')[1]) }, before, { timeout: 15000 })
  await panel.getByRole('button', { name: 'Salvar rascunho' }).click(); await a.getByText(/Rascunho salvo/).first().waitFor(); await a.waitForTimeout(500)
  const gone = DB(`select count(*) from storage.objects where bucket_id='public-media' and name='${before}'`)
  await panel.getByRole('button', { name: 'Remover' }).click(); await panel.getByRole('button', { name: 'Salvar rascunho' }).click(); await a.getByText(/Rascunho salvo/).first().waitFor(); await a.waitForTimeout(500)
  const left = DB("select count(*) from storage.objects where bucket_id='public-media' and name like 'proprietario/%'")
  if (gone !== '0' || left !== baseFotos || DB('select coalesce(photo_path, \'\') from public.owner_profile') !== '') throw new Error(`limpeza de fotos: antiga=${gone} restantes=${left}`)
  ok('Substituir e remover a fotografia funcionam e não deixam arquivos órfãos no Storage')

  // 5. Link de acesso de uso único (Admin API) → /admin/acesso → definir senha
  // (só na pilha local) senha conhecida antes do teste, para o link poder definir uma senha diferente
  const uid = DB("select id from auth.users where email='dono@exemplo.test'")
  const put = await fetch(`${process.env.SUPABASE_URL}/auth/v1/admin/users/${uid}`, { method: 'PUT', headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'NovaSenha2026x' }) })
  if (!put.ok) throw new Error('reset local da senha: ' + put.status)
  const link = execFileSync('node', [path.join(__dirname, '../../scripts/link-de-acesso.mjs'), 'dono@exemplo.test', BASE], { env: process.env }).toString().trim()
  if (!link.startsWith(BASE + '/admin/acesso?token_hash=')) throw new Error('link: ' + link)
  const u = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  await u.goto(link, { waitUntil: 'networkidle' }); await u.reload({ waitUntil: 'networkidle' }) // abrir/pré-visualizar não consome
  await u.screenshot({ path: OUT + 'ajustes-acesso.png' })
  await u.getByRole('button', { name: 'Continuar' }).click(); await u.waitForURL('**/admin/definir-senha')
  await u.fill('#password', 'SenhaDoLink2026'); await u.fill('#confirm', 'SenhaDoLink2026'); await u.getByRole('button', { name: /Salvar senha/ }).click(); await u.waitForURL(BASE + '/admin').catch(async (e) => { await u.screenshot({ path: OUT + 'ajustes-fail.png' }); throw e })
  const u2 = await (await b.newContext()).newPage(); await u2.goto(link); await u2.getByRole('button', { name: 'Continuar' }).click(); await u2.waitForURL('**/admin/login?erro=link')
  const u3 = await (await b.newContext()).newPage(); await u3.goto(BASE + '/admin/login'); await u3.fill('#email', 'dono@exemplo.test'); await u3.fill('#password', 'SenhaDoLink2026'); await u3.getByRole('button', { name: 'Entrar' }).click(); await u3.waitForURL(BASE + '/admin')
  if (DB("select p.role from public.profiles p join auth.users u on u.id=p.id where u.email='dono@exemplo.test'") !== 'owner') throw new Error('papel de proprietário perdido')
  await u3.goto(BASE + '/admin/acesso?token_hash=x&type=recovery'); await u3.getByText('Link inválido').waitFor()
  ok('Link de uso único: abrir a página não gasta o token; "Continuar" leva a definir a senha; o link não funciona 2ª vez; login com a nova senha; papel de proprietário preservado')

  if (errs.length) throw new Error('Erros JS: ' + errs.join(' | '))
  console.log(`\nAJUSTES: ${n} verificações passaram`)
  await b.close()
})().catch((e) => { console.error(`✘ após ${n}: ${e.message}`); process.exit(1) })
