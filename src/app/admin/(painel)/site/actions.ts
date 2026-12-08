"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { onlyDigits } from "@/lib/format"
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
    .object({ id, table: z.enum(["site_highlights", "gallery_images", "testimonials"]) })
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

export async function saveTestimonial(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: id.optional(),
      author_name: z.string().trim().min(2, "Informe o nome do cliente.").max(80),
      content: z.string().trim().min(5, "Escreva o depoimento.").max(600),
      authorized: z.boolean(),
      published: z.boolean(),
      sort_order: z.coerce.number().int().min(0).max(999).default(0),
    })
    .refine((v) => !v.published || v.authorized, { path: ["published"], message: "Só é possível publicar com autorização do cliente." })
    .safeParse({
      id: fd.get("id") || undefined,
      author_name: fd.get("author_name"),
      content: fd.get("content"),
      authorized: fd.get("authorized") === "on",
      published: fd.get("published") === "on",
      sort_order: fd.get("sort_order") || 0,
    })
  if (!parsed.success) return zodFail(parsed.error)
  const { id: tid, ...row } = parsed.data
  const supabase = await ownerClient()
  const { error } = tid ? await supabase.from("testimonials").update(row).eq("id", tid) : await supabase.from("testimonials").insert(row)
  if (error) return fail(dbMessage(error))
  return done("Depoimento salvo.")
}
