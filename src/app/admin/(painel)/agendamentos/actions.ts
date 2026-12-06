"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { localToISO, onlyDigits, parseMoneyToCents } from "@/lib/format"

function done(msg: string) {
  revalidatePath("/admin", "layout")
  return ok(msg)
}

const id = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data.")
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe o horário.")

function normalizePhone(v: string) {
  let d = onlyDigits(v)
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2)
  return d
}

export async function createAppointment(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      customer_id: z.union([id, z.literal("")]),
      new_name: z.string().trim().max(100).optional(),
      new_phone: z.string().optional(),
      service_id: id.or(z.literal("")).refine((v) => v !== "", "Selecione o serviço."),
      date,
      time,
      duration: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(5).max(480).nullable()),
      status: z.enum(["pendente", "confirmado"]),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse(Object.fromEntries(fd))
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  const supabase = await ownerClient()

  let customerId = v.customer_id
  let createdCustomerId: string | null = null
  if (!customerId) {
    const name = (v.new_name ?? "").replace(/\s+/g, " ")
    const phone = normalizePhone(v.new_phone ?? "")
    const errors: Record<string, string> = {}
    if (name.length < 2) errors.new_name = "Informe o nome do cliente."
    if (!/^\d{10,11}$/.test(phone)) errors.new_phone = "Telefone com DDD (10 ou 11 dígitos)."
    if (Object.keys(errors).length) return fail("Selecione um cliente ou cadastre um novo.", errors)
    // Mesmo nome + telefone de um cadastro existente: reaproveita (mesmo critério do agendamento online).
    const { data: existing } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", phone)
      .ilike("full_name", name.replace(/[\\%_]/g, (m) => `\\${m}`))
      .is("anonymized_at", null)
      .limit(1)
      .maybeSingle()
    if (existing) {
      customerId = existing.id
    } else {
      const { data: c, error } = await supabase.from("customers").insert({ full_name: name, phone }).select("id").single()
      if (error) return fail(dbMessage(error))
      customerId = c.id
      createdCustomerId = c.id
    }
  }

  const startsAt = localToISO(v.date, v.time)
  const endsAt = v.duration ? new Date(new Date(startsAt).getTime() + v.duration * 60000).toISOString() : null
  const { error } = await supabase.from("appointments").insert({
    customer_id: customerId,
    service_id: v.service_id,
    starts_at: startsAt,
    ends_at: endsAt,
    status: v.status,
    source: "manual",
    notes: v.notes || null,
  })
  if (error) {
    // Sem agendamento, o cadastro criado agora ficaria órfão (e duplicaria a cada nova tentativa).
    if (createdCustomerId) await supabase.from("customers").delete().eq("id", createdCustomerId)
    return fail(dbMessage(error))
  }
  return done("Agendamento criado.")
}

export async function setStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id,
      status: z.enum(["pendente", "confirmado", "concluido", "cancelado", "nao_compareceu"]),
      cancel_reason: z.string().trim().max(300).optional(),
    })
    .safeParse({ id: fd.get("id"), status: fd.get("status"), cancel_reason: fd.get("cancel_reason") ?? "" })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase
    .from("appointments")
    .update({ status: parsed.data.status, ...(parsed.data.status === "cancelado" ? { cancel_reason: parsed.data.cancel_reason || null } : {}) })
    .eq("id", parsed.data.id)
  if (error) return fail(dbMessage(error))
  const msg = { pendente: "Marcado como pendente.", confirmado: "Agendamento confirmado.", concluido: "Atendimento concluído.", cancelado: "Agendamento cancelado.", nao_compareceu: "Registrado: não compareceu." }
  return done(msg[parsed.data.status])
}

export async function reschedule(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id, date, time }).safeParse({ id: fd.get("id"), date: fd.get("date"), time: fd.get("time") })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { data: a, error: e1 } = await supabase.from("appointments").select("starts_at, ends_at, status").eq("id", parsed.data.id).single()
  if (e1 || !a) return fail(dbMessage(e1))
  if (!["pendente", "confirmado"].includes(a.status)) return fail("Só é possível remarcar agendamentos pendentes ou confirmados.")
  const duration = new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()
  const startsAt = localToISO(parsed.data.date, parsed.data.time)
  const endsAt = new Date(new Date(startsAt).getTime() + duration).toISOString()
  const { error } = await supabase.from("appointments").update({ starts_at: startsAt, ends_at: endsAt }).eq("id", parsed.data.id)
  if (error) return fail(dbMessage(error))
  return done("Agendamento remarcado.")
}

export async function saveNotes(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id, notes: z.string().trim().max(1000) }).safeParse({ id: fd.get("id"), notes: fd.get("notes") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = await supabase.from("appointments").update({ notes: parsed.data.notes || null }).eq("id", parsed.data.id)
  if (error) return fail(dbMessage(error))
  return done("Observações salvas.")
}

export async function addPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ appointment_id: id, amount: z.string(), payment_method_id: id.or(z.literal("")).refine((v) => v !== "", "Selecione a forma de pagamento."), date, complete: z.boolean() })
    .safeParse({ appointment_id: fd.get("appointment_id"), amount: String(fd.get("amount") ?? ""), payment_method_id: fd.get("payment_method_id") ?? "", date: fd.get("date"), complete: fd.get("complete") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const cents = parseMoneyToCents(parsed.data.amount)
  if (!cents) return fail("Revise os campos destacados.", { amount: "Informe o valor recebido." })
  const supabase = await ownerClient()
  const { data: appt } = await supabase.from("appointments").select("status").eq("id", parsed.data.appointment_id).single()
  // Hora atual no dia escolhido (permite lançar pagamento de um dia anterior).
  const now = new Date()
  const hhmm = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(now)
  const paidAt = localToISO(parsed.data.date, hhmm)
  const { error } = await supabase.from("appointment_payments").insert({
    appointment_id: parsed.data.appointment_id,
    amount_cents: cents,
    payment_method_id: parsed.data.payment_method_id,
    paid_at: paidAt,
  })
  if (error) return fail(dbMessage(error))
  if (parsed.data.complete && appt && ["pendente", "confirmado"].includes(appt.status)) {
    const { error: e2 } = await supabase.from("appointments").update({ status: "concluido" }).eq("id", parsed.data.appointment_id)
    if (e2) return fail(`Pagamento registrado, mas não foi possível concluir: ${dbMessage(e2)}`)
  }
  return done("Pagamento registrado. A receita entrou no financeiro.")
}

export async function deletePayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("appointment_payments").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Pagamento estornado. A receita correspondente foi cancelada.")
}

/** Busca rápida de clientes para o formulário de agendamento. */
export async function searchCustomers(q: string) {
  const supabase = await ownerClient()
  const term = q.trim()
  if (term.length < 2) return []
  const digits = onlyDigits(term)
  const query = supabase.from("customers").select("id, full_name, phone").is("anonymized_at", null).limit(8)
  const { data } = digits.length >= 4 ? await query.ilike("phone", `%${digits}%`) : await query.ilike("full_name", `%${term.replace(/[%_]/g, "")}%`)
  return data ?? []
}

/** Horários livres para o painel (ignora a trava do site e a antecedência mínima). */
export async function adminSlots(serviceId: string, day: string) {
  if (!id.safeParse(serviceId).success || !date.safeParse(day).success) return []
  const supabase = await ownerClient()
  const { data } = await supabase.rpc("admin_available_slots", { p_service_id: serviceId, p_date: day })
  return (data ?? []).map((r) => r.starts_at)
}
