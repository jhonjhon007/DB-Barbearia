"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { parseMoneyToCents } from "@/lib/format"
import { removeReplacedImage, sanitizeImagePath } from "@/lib/storage"

function done(msg: string) {
  revalidatePath("/admin/servicos")
  revalidatePath("/admin")
  revalidatePath("/")
  revalidatePath("/agendar")
  return ok(msg)
}

const id = z.string().uuid()

const serviceSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2, "Informe o nome (mín. 2 letras).").max(80),
  description: z.string().trim().max(500, "Máximo de 500 caracteres.").optional(),
  category_id: z.union([id, z.literal("")]).optional(),
  price: z.string(),
  duration_minutes: z.coerce.number({ message: "Informe a duração." }).int().min(5, "Mínimo de 5 minutos.").max(480, "Máximo de 8 horas."),
  active: z.boolean(),
})

export async function saveService(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = serviceSchema.safeParse({
    id: fd.get("id") || undefined,
    name: fd.get("name"),
    description: fd.get("description") ?? "",
    category_id: fd.get("category_id") ?? "",
    price: String(fd.get("price") ?? ""),
    duration_minutes: fd.get("duration_minutes"),
    active: fd.get("active") === "on",
  })
  if (!parsed.success) return zodFail(parsed.error)
  const price = parseMoneyToCents(parsed.data.price)
  if (price == null) return fail("Revise os campos destacados.", { price: "Informe um preço válido (ex.: 45,00)." })

  const supabase = await ownerClient()
  const image = sanitizeImagePath(fd.get("image_path"), "servicos")
  const row = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    category_id: parsed.data.category_id || null,
    price_cents: price,
    duration_minutes: parsed.data.duration_minutes,
    active: parsed.data.active,
    image_path: image,
  }
  if (parsed.data.id) {
    const { data: old } = await supabase.from("services").select("image_path").eq("id", parsed.data.id).single()
    const { error } = await supabase.from("services").update(row).eq("id", parsed.data.id)
    if (error) return fail(dbMessage(error))
    await removeReplacedImage(supabase, old?.image_path, image)
    return done("Serviço atualizado.")
  }
  const { data: last } = await supabase.from("services").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle()
  const { error } = await supabase.from("services").insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1 })
  if (error) return fail(dbMessage(error))
  return done("Serviço cadastrado.")
}

export async function toggleService(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id, active: z.enum(["true", "false"]) }).safeParse({ id: fd.get("id"), active: fd.get("active") })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("services").update({ active: parsed.data.active === "true" }).eq("id", parsed.data.id)
  if (error) return fail(dbMessage(error))
  return done(parsed.data.active === "true" ? "Serviço ativado." : "Serviço desativado.")
}

export async function deleteService(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { data: old } = await supabase.from("services").select("image_path").eq("id", parsed.data).single()
  const { error } = await supabase.from("services").delete().eq("id", parsed.data)
  if (error) {
    if (error.code === "23503") return fail("Este serviço já tem agendamentos no histórico. Desative-o em vez de excluir.")
    return fail(dbMessage(error))
  }
  await removeReplacedImage(supabase, old?.image_path, null)
  return done("Serviço excluído.")
}

/** Troca a posição com o vizinho (para cima/baixo) dentro da lista completa. */
export async function moveService(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id, dir: z.enum(["up", "down"]) }).safeParse({ id: fd.get("id"), dir: fd.get("dir") })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { data: list, error } = await supabase.from("services").select("id, sort_order").order("sort_order").order("created_at")
  if (error || !list) return fail(dbMessage(error))
  const i = list.findIndex((s) => s.id === parsed.data.id)
  const j = parsed.data.dir === "up" ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= list.length) return ok()
  ;[list[i], list[j]] = [list[j], list[i]]
  for (let k = 0; k < list.length; k++) {
    if (list[k].sort_order !== k + 1) {
      const { error: e } = await supabase.from("services").update({ sort_order: k + 1 }).eq("id", list[k].id)
      if (e) return fail(dbMessage(e))
    }
  }
  return done("")
}

const categorySchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2, "Informe o nome (mín. 2 letras).").max(60),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  active: z.boolean(),
})

export async function saveCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = categorySchema.safeParse({
    id: fd.get("id") || undefined,
    name: fd.get("name"),
    sort_order: fd.get("sort_order") || 0,
    active: fd.get("active") === "on",
  })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { id: cid, ...row } = parsed.data
  const { error } = cid ? await supabase.from("service_categories").update(row).eq("id", cid) : await supabase.from("service_categories").insert(row)
  if (error) return fail(error.code === "23505" ? "Já existe uma categoria com esse nome." : dbMessage(error))
  return done(cid ? "Categoria atualizada." : "Categoria criada.")
}

export async function deleteCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  // Serviços da categoria ficam sem categoria (on delete set null), não são apagados.
  const { error } = await supabase.from("service_categories").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Categoria excluída. Os serviços dela ficaram sem categoria.")
}
