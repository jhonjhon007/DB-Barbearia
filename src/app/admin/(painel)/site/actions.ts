"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { localDateISO, onlyDigits } from "@/lib/format"
import { removeReplacedImage, sanitizeImagePath } from "@/lib/storage"

function done(msg: string) {
  revalidatePath("/admin/site")
  revalidatePath("/", "layout")
  return ok(msg)
}

const opt = (max: number) => z.string().trim().max(max, `Máximo de ${max} caracteres.`).optional()
const id = z.string().uuid()

export async function saveSiteSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Informe o nome.").max(80),
      slogan: opt(120),
      positioning: opt(120),
      description: opt(300),
      hero_title: opt(120),
      hero_subtitle: opt(240),
      about_title: opt(120),
      about_text: opt(2000),
      whatsapp: z.string().optional(),
      instagram: z.string().trim().max(60).optional(),
      email: z.union([z.literal(""), z.string().trim().email("E-mail inválido.")]).optional(),
      address_line: opt(160),
      city: opt(80),
      state: opt(40),
      country: opt(60),
      privacy_contact: opt(200),
    })
    .safeParse(Object.fromEntries(fd))
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  let whatsapp = onlyDigits(v.whatsapp)
  if (whatsapp && whatsapp.length <= 11) whatsapp = `55${whatsapp}`
  if (whatsapp && !/^55\d{10,11}$/.test(whatsapp)) return fail("Revise os campos destacados.", { whatsapp: "Use DDD + número. Ex.: (13) 98136-8024" })
  const instagram = (v.instagram ?? "").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "")
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) return fail("Revise os campos destacados.", { instagram: "Informe só o usuário, sem @." })

  const hero = sanitizeImagePath(fd.get("hero_image_path"), "site")
  const logo = sanitizeImagePath(fd.get("logo_path"), "marca")
  const supabase = await ownerClient()
  const { data: old } = await supabase.from("barbershop_settings").select("hero_image_path, logo_path").eq("id", 1).single()
  const nul = (s?: string) => (s ? s : null)
  const { error } = await supabase
    .from("barbershop_settings")
    .update({
      name: v.name,
      slogan: nul(v.slogan),
      positioning: nul(v.positioning),
      description: nul(v.description),
      hero_title: nul(v.hero_title),
      hero_subtitle: nul(v.hero_subtitle),
      about_title: nul(v.about_title),
      about_text: nul(v.about_text),
      whatsapp: whatsapp || null,
      instagram: instagram || null,
      email: nul(v.email),
      address_line: nul(v.address_line),
      city: nul(v.city),
      state: nul(v.state),
      country: nul(v.country),
      privacy_contact: nul(v.privacy_contact),
      hero_image_path: hero,
      logo_path: logo,
    })
    .eq("id", 1)
  if (error) return fail(dbMessage(error))
  await removeReplacedImage(supabase, old?.hero_image_path, hero)
  await removeReplacedImage(supabase, old?.logo_path, logo)
  return done("Conteúdo do site salvo.")
}

export async function saveHighlight(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: id.optional(),
      title: z.string().trim().min(2, "Informe o título.").max(80),
      description: opt(300),
      sort_order: z.coerce.number().int().min(0).max(999).default(0),
      active: z.boolean(),
    })
    .safeParse({ id: fd.get("id") || undefined, title: fd.get("title"), description: fd.get("description") ?? "", sort_order: fd.get("sort_order") || 0, active: fd.get("active") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const { id: hid, ...row } = parsed.data
  const supabase = await ownerClient()
  const payload = { ...row, description: row.description || null }
  const { error } = hid ? await supabase.from("site_highlights").update(payload).eq("id", hid) : await supabase.from("site_highlights").insert(payload)
  if (error) return fail(dbMessage(error))
  return done("Destaque salvo.")
}

export async function deleteRow(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ id, table: z.enum(["site_highlights", "gallery_images"]) })
    .safeParse({ id: fd.get("id"), table: fd.get("table") })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  if (parsed.data.table === "gallery_images") {
    const { data: old } = await supabase.from("gallery_images").select("image_path").eq("id", parsed.data.id).single()
    const { error } = await supabase.from("gallery_images").delete().eq("id", parsed.data.id)
    if (error) return fail(dbMessage(error))
    await removeReplacedImage(supabase, old?.image_path, null)
  } else {
    const { error } = await supabase.from(parsed.data.table).delete().eq("id", parsed.data.id)
    if (error) return fail(dbMessage(error))
  }
  return done("Removido.")
}

export async function saveGalleryImage(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ id: id.optional(), caption: opt(140), sort_order: z.coerce.number().int().min(0).max(999).default(0), active: z.boolean() })
    .safeParse({ id: fd.get("id") || undefined, caption: fd.get("caption") ?? "", sort_order: fd.get("sort_order") || 0, active: fd.get("active") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const path = sanitizeImagePath(fd.get("image_path"), "galeria")
  if (!path) return fail("Envie a imagem.", { image_path: "Envie a imagem." })
  const supabase = await ownerClient()
  const row = { image_path: path, caption: parsed.data.caption || null, sort_order: parsed.data.sort_order, active: parsed.data.active }
  if (parsed.data.id) {
    const { data: old } = await supabase.from("gallery_images").select("image_path").eq("id", parsed.data.id).single()
    const { error } = await supabase.from("gallery_images").update(row).eq("id", parsed.data.id)
    if (error) return fail(dbMessage(error))
    await removeReplacedImage(supabase, old?.image_path, path)
  } else {
    const { error } = await supabase.from("gallery_images").insert(row)
    if (error) return fail(dbMessage(error))
  }
  return done("Imagem salva na galeria.")
}

// ---------------------------------------------------------------------------
// Sobre o proprietário (rascunho → publicar / despublicar)
// ---------------------------------------------------------------------------

/** Converte o campo de início conforme a precisão: "2015" | "2015-03" | "2015-03-12" → AAAA-MM-DD. */
function careerStart(precision: string, raw: string): { date: string | null; error?: string } {
  const v = raw.trim()
  if (!precision) return { date: null }
  const today = localDateISO()
  let date: string | null = null
  if (precision === "year" && /^\d{4}$/.test(v)) date = `${v}-01-01`
  if (precision === "month" && /^\d{4}-\d{2}$/.test(v)) date = `${v}-01`
  if (precision === "day" && /^\d{4}-\d{2}-\d{2}$/.test(v)) date = v
  if (!date) return { date: null, error: precision === "year" ? "Informe o ano com 4 dígitos." : "Informe a data." }
  const [y, m, d] = date.split("-").map(Number)
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return { date: null, error: "Data inválida." }
  if (y < 1950) return { date: null, error: "Informe uma data a partir de 1950." }
  // Ano/mês corrente são válidos (contam a partir do início do período informado).
  if (date > today) return { date: null, error: "A data de início não pode estar no futuro." }
  return { date }
}

export async function saveOwnerProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const intent = fd.get("intent") === "publish" ? "publish" : "draft"
  const parsed = z
    .object({
      name: z.union([z.literal(""), z.string().trim().min(2, "Informe o nome completo ou como prefere ser chamado.").max(80, "Máximo de 80 caracteres.")]),
      professional_title: opt(80),
      photo_alt: opt(160),
      career_start_precision: z.enum(["", "year", "month", "day"]),
      how_started: opt(2000),
      trajectory: opt(3000),
      biography: opt(6000),
      quote: opt(240),
      specialties: z.string().max(2000).optional(),
    })
    .safeParse({
      name: String(fd.get("name") ?? "").trim(),
      professional_title: fd.get("professional_title") ?? "",
      photo_alt: fd.get("photo_alt") ?? "",
      career_start_precision: fd.get("career_start_precision") ?? "",
      how_started: fd.get("how_started") ?? "",
      trajectory: fd.get("trajectory") ?? "",
      biography: fd.get("biography") ?? "",
      quote: fd.get("quote") ?? "",
      specialties: fd.get("specialties") ?? "",
    })
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  const start = careerStart(v.career_start_precision, String(fd.get(`career_start_${v.career_start_precision || "none"}`) ?? ""))
  if (start.error) return fail("Revise os campos destacados.", { career_start: start.error })
  // Uma especialidade por linha (ou separadas por vírgula); sem repetição.
  const specialties = [...new Map((v.specialties ?? "").split(/[\n,;]+/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean).map((x) => [x.toLocaleLowerCase("pt-BR"), x])).values()]
  if (specialties.length > 12) return fail("Revise os campos destacados.", { specialties: "Informe no máximo 12 especialidades." })
  if (specialties.some((x) => x.length > 60)) return fail("Revise os campos destacados.", { specialties: "Cada especialidade pode ter até 60 caracteres." })
  const photo = sanitizeImagePath(fd.get("photo_path"), "proprietario")
  const nul = (x?: string) => (x ? x : null)

  const supabase = await ownerClient()
  const { data: old } = await supabase.from("owner_profile").select("photo_path, published, is_published").eq("id", 1).single()
  const publishedPhoto = (old?.published as { photo_path?: string | null } | null)?.photo_path ?? null
  // Só a foto da versão VISÍVEL no site é protegida; despublicada, a cópia antiga nunca volta (publicar recopia o rascunho).
  const livePhoto = old?.is_published ? publishedPhoto : null
  const { error } = await supabase
    .from("owner_profile")
    .update({
      name: nul(v.name),
      professional_title: nul(v.professional_title),
      photo_path: photo,
      photo_alt: photo ? nul(v.photo_alt) : null,
      career_start: start.date,
      career_start_precision: start.date ? v.career_start_precision || null : null,
      how_started: nul(v.how_started),
      trajectory: nul(v.trajectory),
      biography: nul(v.biography),
      specialties,
      quote: nul(v.quote),
    })
    .eq("id", 1)
  if (error) return fail(dbMessage(error))
  // A foto antiga do rascunho só é apagada se não estiver em uso pela versão publicada.
  if (old?.photo_path !== livePhoto) await removeReplacedImage(supabase, old?.photo_path, photo)
  if (!old?.is_published && publishedPhoto && publishedPhoto !== old?.photo_path) await removeReplacedImage(supabase, publishedPhoto, photo)

  if (intent === "publish") {
    const { error: pubError } = await supabase.rpc("publish_owner_profile")
    if (pubError) {
      revalidatePath("/admin/site")
      return fail(`Rascunho salvo, mas não publicado: ${dbMessage(pubError)}`)
    }
    // A foto da publicação anterior deixa de ser usada ao publicar outra.
    if (publishedPhoto && publishedPhoto !== photo) await removeReplacedImage(supabase, publishedPhoto, photo)
    return done("Seção publicada no site.")
  }
  return done("Rascunho salvo. O site só muda quando você publicar.")
}

export async function unpublishOwnerProfile(): Promise<ActionState> {
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("unpublish_owner_profile")
  if (error) return fail(dbMessage(error))
  return done("Seção ocultada do site. O conteúdo continua salvo.")
}
