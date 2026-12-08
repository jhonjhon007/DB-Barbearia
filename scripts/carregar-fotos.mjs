// Carrega fotos reais na galeria (e, opcionalmente, a capa) usando a MESMA estrutura do painel:
// bucket `public-media` (pastas galeria/ e site/) + tabela gallery_images + barbershop_settings.hero_image_path.
// Depois o proprietário edita, reordena ou remove tudo em Painel > Site, sem mexer no código.
//
// Uso:  SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/carregar-fotos.mjs manifesto.json
// Manifesto: [{ "file": "/caminho/foto.webp", "caption": "Legenda", "hero": true }, ...]  (ordem = ordem na galeria)
// As fotos NÃO ficam no repositório (direitos de imagem). Em produção, só rodar com autorização de uso das imagens.
import { readFile } from "node:fs/promises"
import { randomUUID } from "node:crypto"
import { extname } from "node:path"

const URL_ = process.env.SUPABASE_URL
const KEY = process.env.SUPABASE_SECRET_KEY
if (!URL_ || !KEY || !process.argv[2]) {
  console.error("Defina SUPABASE_URL, SUPABASE_SECRET_KEY e informe o manifesto JSON.")
  process.exit(1)
}
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}` }
const MIME = { ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".avif": "image/avif" }

async function upload(file, folder) {
  const ext = extname(file).toLowerCase()
  if (!MIME[ext]) throw new Error(`Formato não aceito: ${file}`)
  const path = `${folder}/${randomUUID()}${ext === ".jpeg" ? ".jpg" : ext}`
  const r = await fetch(`${URL_}/storage/v1/object/public-media/${path}`, {
    method: "POST",
    headers: { ...headers, "Content-Type": MIME[ext], "cache-control": "max-age=31536000", "x-upsert": "false" },
    body: await readFile(file),
  })
  if (!r.ok) throw new Error(`Upload ${file}: ${r.status} ${await r.text()}`)
  return path
}

async function rest(method, path, body) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${await r.text()}`)
}

const items = JSON.parse(await readFile(process.argv[2], "utf8"))
let order = 1
for (const it of items) {
  const path = await upload(it.file, "galeria")
  await rest("POST", "gallery_images", { image_path: path, caption: it.caption ?? null, sort_order: order++, active: true })
  console.log(`galeria: ${it.caption ?? "(sem legenda)"} → ${path}`)
  if (it.hero) {
    // Cópia própria para a capa: remover a foto da galeria não apaga a capa.
    const hero = await upload(it.file, "site")
    await rest("PATCH", "barbershop_settings?id=eq.1", { hero_image_path: hero })
    console.log(`capa → ${hero}`)
  }
}
