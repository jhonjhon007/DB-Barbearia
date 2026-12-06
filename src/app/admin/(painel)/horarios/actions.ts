"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { localToISO } from "@/lib/format"

function done(msg: string) {
  revalidatePath("/admin/horarios")
  revalidatePath("/admin")
  revalidatePath("/")
  return ok(msg)
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida.")
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")

export async function saveWeek(_: ActionState, fd: FormData): Promise<ActionState> {
  const rows = []
  const fieldErrors: Record<string, string> = {}
  for (let d = 0; d < 7; d++) {
    const isOpen = fd.get(`open_${d}`) === "on"
    const opens = String(fd.get(`opens_${d}`) ?? "")
    const closes = String(fd.get(`closes_${d}`) ?? "")
    if (isOpen) {
      if (!time.safeParse(opens).success || !time.safeParse(closes).success) {
        fieldErrors[`day_${d}`] = "Informe abertura e fechamento."
        continue
      }
      if (closes <= opens) {
        fieldErrors[`day_${d}`] = "O fechamento deve ser depois da abertura."
        continue
      }
    }
    rows.push({ weekday: d, is_open: isOpen, opens_at: isOpen ? opens : null, closes_at: isOpen ? closes : null })
  }
  if (Object.keys(fieldErrors).length) return fail("Revise os dias destacados.", fieldErrors)
  const supabase = await ownerClient()
  for (const r of rows) {
    const { error } = await supabase.from("business_hours").update(r).eq("weekday", r.weekday)
    if (error) return fail(dbMessage(error))
  }
  return done("Horários de funcionamento salvos.")
}

export async function addBreak(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Selecione ao menos um dia."),
      starts_at: time,
      ends_at: time,
      label: z.string().trim().max(60).optional(),
    })
    .refine((v) => v.ends_at > v.starts_at, { path: ["ends_at"], message: "O fim deve ser depois do início." })
    .safeParse({ weekdays: fd.getAll("weekdays"), starts_at: fd.get("starts_at"), ends_at: fd.get("ends_at"), label: fd.get("label") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = await supabase.from("business_hour_breaks").insert(
    parsed.data.weekdays.map((w) => ({ weekday: w, starts_at: parsed.data.starts_at, ends_at: parsed.data.ends_at, label: parsed.data.label || null })),
  )
  if (error) return fail(dbMessage(error))
  return done("Intervalo adicionado.")
}

export async function deleteBreak(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().uuid().safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("business_hour_breaks").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Intervalo removido.")
}

export async function saveException(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: z.string().uuid().optional(),
      date,
      kind: z.enum(["fechado", "horario_especial"]),
      opens_at: z.string().optional(),
      closes_at: z.string().optional(),
      label: z.string().trim().max(80).optional(),
    })
    .superRefine((v, ctx) => {
      if (v.kind === "horario_especial") {
        if (!time.safeParse(v.opens_at).success) ctx.addIssue({ code: "custom", path: ["opens_at"], message: "Informe a abertura." })
        if (!time.safeParse(v.closes_at).success) ctx.addIssue({ code: "custom", path: ["closes_at"], message: "Informe o fechamento." })
        else if ((v.closes_at ?? "") <= (v.opens_at ?? "")) ctx.addIssue({ code: "custom", path: ["closes_at"], message: "Deve ser depois da abertura." })
      }
    })
    .safeParse({
      id: fd.get("id") || undefined,
      date: fd.get("date"),
      kind: fd.get("kind"),
      opens_at: fd.get("opens_at") ?? "",
      closes_at: fd.get("closes_at") ?? "",
      label: fd.get("label") ?? "",
    })
  if (!parsed.success) return zodFail(parsed.error)
  const v = parsed.data
  const row = {
    date: v.date,
    kind: v.kind,
    opens_at: v.kind === "horario_especial" ? v.opens_at! : null,
    closes_at: v.kind === "horario_especial" ? v.closes_at! : null,
    label: v.label || null,
  }
  const supabase = await ownerClient()
  const { error } = v.id ? await supabase.from("schedule_exceptions").update(row).eq("id", v.id) : await supabase.from("schedule_exceptions").insert(row)
  if (error) return fail(error.code === "23505" ? "Já existe uma exceção nesta data. Edite a existente." : dbMessage(error))
  return done("Exceção salva.")
}

export async function deleteException(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().uuid().safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("schedule_exceptions").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Exceção removida.")
}

export async function addBlock(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ date, start: time, end_date: date, end: time, reason: z.string().trim().max(140).optional() })
    .safeParse({ date: fd.get("date"), start: fd.get("start"), end_date: fd.get("end_date") || fd.get("date"), end: fd.get("end"), reason: fd.get("reason") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const startsAt = localToISO(parsed.data.date, parsed.data.start)
  const endsAt = localToISO(parsed.data.end_date, parsed.data.end)
  if (endsAt <= startsAt) return fail("Revise os campos destacados.", { end: "O fim deve ser depois do início." })
  const supabase = await ownerClient()
  // Aviso: agendamentos ativos no período não são cancelados automaticamente.
  const { count } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .in("status", ["pendente", "confirmado"])
    .lt("starts_at", endsAt)
    .gt("ends_at", startsAt)
  const { error } = await supabase.from("blocked_times").insert({ starts_at: startsAt, ends_at: endsAt, reason: parsed.data.reason || null })
  if (error) return fail(dbMessage(error))
  return done(count ? `Bloqueio criado. Atenção: há ${count} agendamento(s) ativo(s) nesse período — remarque ou cancele na agenda.` : "Bloqueio criado.")
}

export async function deleteBlock(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().uuid().safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("blocked_times").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Bloqueio removido.")
}
