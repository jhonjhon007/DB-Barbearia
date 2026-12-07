"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { removeReplacedImage, sanitizeImagePath } from "@/lib/storage"

function done(msg: string) {
  revalidatePath("/admin", "layout")
  revalidatePath("/")
  revalidatePath("/agendar")
  return ok(msg)
}

const optInt = (min: number, max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number({ message: msg }).int(msg).min(min, msg).max(max, msg).nullable())

export async function saveBookingPrefs(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      slot_interval_minutes: optInt(5, 240, "Entre 5 e 240 minutos."),
      min_advance_minutes: optInt(0, 10080, "Entre 0 e 10080 minutos."),
      max_advance_days: optInt(1, 365, "Entre 1 e 365 dias."),
      buffer_minutes: optInt(0, 240, "Entre 0 e 240 minutos."),
      max_open_per_phone: optInt(1, 20, "Entre 1 e 20."),
      cancellation_policy: z.string().trim().max(1000).optional(),
    })
    .safeParse(Object.fromEntries(fd))
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = await supabase
    .from("barbershop_settings")
    .update({
      ...parsed.data,
      buffer_minutes: parsed.data.buffer_minutes ?? 0,
      cancellation_policy: parsed.data.cancellation_policy || null,
    })
    .eq("id", 1)
  if (error) return fail(dbMessage(error))
  return done("Preferências de agendamento salvas.")
}

export async function setBookingEnabled(_: ActionState, fd: FormData): Promise<ActionState> {
  const enabled = fd.get("enabled") === "true"
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("set_booking_enabled", { p_enabled: enabled })
  if (error) return fail(dbMessage(error))
  return done(enabled ? "Agendamento online ativado. O site já aceita reservas." : "Agendamento online desativado.")
}

export async function saveProfessional(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: z.string().uuid().optional(),
      name: z.string().trim().min(2, "Informe o nome.").max(80),
      bio: z.string().trim().max(600, "Máximo de 600 caracteres.").optional(),
      active: z.boolean(),
    })
    .safeParse({ id: fd.get("id") || undefined, name: fd.get("name"), bio: fd.get("bio") ?? "", active: fd.get("active") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const photo = sanitizeImagePath(fd.get("photo_path"), "profissionais")
  const supabase = await ownerClient()
  const row = { name: parsed.data.name, bio: parsed.data.bio || null, active: parsed.data.active, photo_path: photo }
  if (parsed.data.id) {
    const { data: old } = await supabase.from("professionals").select("photo_path").eq("id", parsed.data.id).single()
    const { error } = await supabase.from("professionals").update(row).eq("id", parsed.data.id)
    if (error) return fail(dbMessage(error))
    await removeReplacedImage(supabase, old?.photo_path, photo)
  } else {
    const { error } = await supabase.from("professionals").insert(row)
    if (error) return fail(dbMessage(error))
  }
  return done("Profissional salvo.")
}

export async function savePaymentMethod(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ id: z.string().uuid().optional(), name: z.string().trim().min(2, "Informe o nome.").max(40), active: z.boolean() })
    .safeParse({ id: fd.get("id") || undefined, name: fd.get("name"), active: fd.get("active") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { id, ...row } = parsed.data
  const { error } = id ? await supabase.from("payment_methods").update(row).eq("id", id) : await supabase.from("payment_methods").insert(row)
  if (error) return fail(error.code === "23505" ? "Já existe uma forma de pagamento com esse nome." : dbMessage(error))
  return done("Forma de pagamento salva.")
}

export async function saveAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().trim().max(100).safeParse(fd.get("full_name") ?? "")
  if (!parsed.success) return fail("Nome inválido.")
  const supabase = await ownerClient()
  const { data } = await supabase.auth.getClaims()
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data || null }).eq("id", String(data?.claims?.sub))
  if (error) return fail(dbMessage(error))
  return done("Dados da conta salvos.")
}

export async function clearDemoContent(): Promise<ActionState> {
  const supabase = await ownerClient()
  const { data, error } = await supabase.rpc("clear_demo_content")
  if (error) return fail(dbMessage(error))
  const r = (data ?? {}) as { removed?: number; kept?: number }
  return done(
    `Conteúdo de demonstração removido (${r.removed ?? 0} itens).` +
      (r.kept ? ` ${r.kept} item(ns) com histórico de agendamento foram mantidos e desativados.` : "") +
      " Cadastre os dados reais e reative o agendamento online.",
  )
}
