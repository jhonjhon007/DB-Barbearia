"use server"

import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { fmt, onlyDigits } from "@/lib/format"

const id = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export async function availableDays(serviceId: string): Promise<string[]> {
  if (!id.safeParse(serviceId).success) return []
  const supabase = await createClient()
  const { data } = await supabase.rpc("get_available_days", { p_service_id: serviceId })
  return (data ?? []).map((d) => d.day)
}

export async function availableSlots(serviceId: string, day: string): Promise<{ iso: string; label: string }[]> {
  if (!id.safeParse(serviceId).success || !date.safeParse(day).success) return []
  const supabase = await createClient()
  const { data } = await supabase.rpc("get_available_slots", { p_service_id: serviceId, p_date: day })
  return (data ?? []).map((s) => ({ iso: s.starts_at, label: fmt(s.starts_at, "HH:mm") }))
}

export type BookingResult =
  | { ok: true; id: string; startsAt: string; serviceName: string; priceCents: number | null }
  | { ok: false; message: string; field?: "name" | "phone" | "consent" | "slot" }

const schema = z.object({
  service_id: id,
  starts_at: z.string().datetime({ offset: true }),
  name: z.string().trim().min(3, "Informe seu nome completo.").max(80, "Nome muito longo."),
  phone: z.string(),
  consent: z.literal(true, { message: "É necessário aceitar a política de privacidade." }),
  website: z.string().max(0).optional(), // armadilha para robôs
})

export async function book(input: { service_id: string; starts_at: string; name: string; phone: string; consent: boolean; website?: string }): Promise<BookingResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue.path[0]
    if (field === "website") return { ok: false, message: "Não foi possível concluir. Tente novamente." }
    return { ok: false, message: issue.message, field: field === "name" || field === "consent" ? field : field === "starts_at" ? "slot" : undefined }
  }
  let phone = onlyDigits(parsed.data.phone)
  if (phone.length > 11 && phone.startsWith("55")) phone = phone.slice(2)
  if (!/^\d{2}9?\d{8}$/.test(phone)) return { ok: false, message: "Informe um celular válido com DDD.", field: "phone" }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc("create_public_booking", {
    p_service_id: parsed.data.service_id,
    p_starts_at: parsed.data.starts_at,
    p_name: parsed.data.name.replace(/\s+/g, " "),
    p_phone: phone,
    p_consent: true,
  })
  if (error) {
    // Mensagens P0001 são escritas para o cliente; outras ficam genéricas.
    const msg = error.code === "P0001" ? error.message : "Não foi possível concluir o agendamento. Tente novamente em instantes."
    return { ok: false, message: msg, field: /horário/i.test(msg) ? "slot" : undefined }
  }
  const r = data as { id: string; starts_at: string; service_name: string; price_cents: number | null }
  return { ok: true, id: r.id, startsAt: r.starts_at, serviceName: r.service_name, priceCents: r.price_cents }
}
