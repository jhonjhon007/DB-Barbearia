"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { localDateISO, localToISO, parseMoneyToCents } from "@/lib/format"

const id = z.string().uuid()
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")

function done(msg: string) {
  revalidatePath("/admin/financeiro")
  revalidatePath("/admin/caixa")
  revalidatePath("/admin/relatorios")
  revalidatePath("/admin")
  return ok(msg)
}

/** Soma meses a uma data YYYY-MM-DD, mantendo o dia (ajusta para o último dia do mês quando necessário). */
function addMonths(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = total % 12
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate()
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`
}

/** Pago "hoje" usa o instante atual; uma data passada vira meio-dia local daquele dia. */
function paidAtFor(day: string) {
  return day === localDateISO() ? new Date().toISOString() : localToISO(day, "12:00")
}

const txSchema = z.object({
  id: id.optional(),
  type: z.enum(["receita", "despesa"]),
  category_id: id.or(z.literal("")),
  description: z.string().trim().min(2, "Descreva o lançamento.").max(200),
  due_date: date,
  paid: z.boolean(),
  paid_on: z.union([date, z.literal("")]).optional(),
  payment_method_id: z.union([id, z.literal("")]).optional(),
  notes: z.string().trim().max(1000).optional(),
  repeat: z.coerce.number().int().min(1).max(24).optional(),
})

export async function saveTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = txSchema.safeParse({
    id: fd.get("id") || undefined,
    type: fd.get("type"),
    category_id: fd.get("category_id") ?? "",
    description: fd.get("description"),
    due_date: fd.get("due_date"),
    paid: fd.get("paid") === "on",
    paid_on: fd.get("paid_on") ?? "",
    payment_method_id: fd.get("payment_method_id") ?? "",
    notes: fd.get("notes") ?? "",
    repeat: fd.get("repeat") || 1,
  })
  if (!parsed.success) return zodFail(parsed.error)
  const d = parsed.data
  if (!d.category_id) return fail("Revise os campos destacados.", { category_id: "Escolha a categoria." })
  const amount = parseMoneyToCents(String(fd.get("amount") ?? ""))
  if (!amount || amount <= 0) return fail("Revise os campos destacados.", { amount: "Informe um valor maior que zero." })
  const paidOn = d.paid ? d.paid_on || localDateISO() : null
  if (paidOn && paidOn > localDateISO()) return fail("Revise os campos destacados.", { paid_on: "A data de pagamento não pode ser futura." })

  const base = {
    type: d.type,
    category_id: d.category_id,
    description: d.description,
    amount_cents: amount,
    notes: d.notes || null,
    payment_method_id: d.payment_method_id || null,
  }
  const supabase = await ownerClient()
  if (d.id) {
    const { data: cur } = await supabase.from("financial_transactions").select("source, deleted_at, paid_at").eq("id", d.id).maybeSingle()
    if (!cur || cur.deleted_at) return fail("Lançamento não encontrado.")
    if (cur.source === "atendimento" && !d.paid) return fail("Pagamento de atendimento: para desfazer, estorne o pagamento no agendamento.")
    // Mantém o horário original quando a data de pagamento não mudou.
    const paidAt = paidOn ? (cur.paid_at && localDateISO(cur.paid_at) === paidOn ? cur.paid_at : paidAtFor(paidOn)) : null
    // Lançamentos automáticos: apenas quitação, vencimento, forma e observações.
    const patch =
      cur.source === "manual"
        ? { ...base, due_date: d.due_date, status: d.paid ? ("pago" as const) : ("pendente" as const), paid_at: paidAt }
        : { due_date: d.due_date, notes: base.notes, payment_method_id: base.payment_method_id, status: d.paid ? ("pago" as const) : ("pendente" as const), paid_at: paidAt }
    const { error } = await supabase.from("financial_transactions").update(patch).eq("id", d.id)
    if (error) return fail(dbMessage(error))
    return done("Lançamento atualizado.")
  }
  const n = d.repeat ?? 1
  const rows = Array.from({ length: n }, (_, i) => ({
    ...base,
    description: n > 1 ? `${d.description} (${i + 1}/${n})` : d.description,
    due_date: addMonths(d.due_date, i),
    // Só a primeira parcela pode nascer paga.
    status: i === 0 && d.paid ? ("pago" as const) : ("pendente" as const),
    paid_at: i === 0 && paidOn ? paidAtFor(paidOn) : null,
  }))
  const { error } = await supabase.from("financial_transactions").insert(rows)
  if (error) return fail(dbMessage(error))
  return done(n > 1 ? `${n} lançamentos mensais criados.` : "Lançamento criado.")
}

export async function markPaid(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ id, paid_on: date, payment_method_id: z.union([id, z.literal("")]) })
    .safeParse({ id: fd.get("id"), paid_on: fd.get("paid_on") || localDateISO(), payment_method_id: fd.get("payment_method_id") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  if (parsed.data.paid_on > localDateISO()) return fail("Revise os campos destacados.", { paid_on: "A data não pode ser futura." })
  const supabase = await ownerClient()
  const { error } = await supabase
    .from("financial_transactions")
    .update({ status: "pago", paid_at: paidAtFor(parsed.data.paid_on), payment_method_id: parsed.data.payment_method_id || null })
    .eq("id", parsed.data.id)
    .eq("status", "pendente")
  if (error) return fail(dbMessage(error))
  return done("Marcado como pago.")
}

export async function markPending(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { data: cur } = await supabase.from("financial_transactions").select("source").eq("id", parsed.data).maybeSingle()
  if (cur?.source === "atendimento") return fail("Pagamento de atendimento: para desfazer, estorne o pagamento no agendamento.")
  const { error } = await supabase.from("financial_transactions").update({ status: "pendente", paid_at: null }).eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Voltou para pendente.")
}

export async function deleteTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { data: cur } = await supabase.from("financial_transactions").select("source").eq("id", parsed.data).maybeSingle()
  if (!cur) return fail("Lançamento não encontrado.")
  if (cur.source !== "manual") return fail("Lançamento automático: estorne o pagamento no agendamento ou a venda no estoque.")
  // Exclusão lógica: o registro some das listas e totais, mas continua auditável.
  const { error } = await supabase.from("financial_transactions").update({ deleted_at: new Date().toISOString() }).eq("id", parsed.data).eq("source", "manual")
  if (error) return fail(dbMessage(error))
  return done("Lançamento excluído.")
}

export async function restoreTransaction(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("financial_transactions").update({ deleted_at: null }).eq("id", parsed.data).eq("source", "manual")
  if (error) return fail(dbMessage(error))
  return done("Lançamento restaurado.")
}

export async function saveFinCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ id: id.optional(), name: z.string().trim().min(2, "Informe o nome.").max(60), type: z.enum(["receita", "despesa"]), active: z.boolean() })
    .safeParse({ id: fd.get("id") || undefined, name: fd.get("name"), type: fd.get("type"), active: fd.has("id") ? fd.get("active") === "on" : true })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { id: cid, ...row } = parsed.data
  if (cid) {
    const { data: cur } = await supabase.from("financial_categories").select("system_key").eq("id", cid).maybeSingle()
    if (cur?.system_key) return fail("Categoria reservada ao sistema: não pode ser alterada.")
  }
  const { error } = cid
    ? await supabase.from("financial_categories").update({ name: row.name, active: row.active }).eq("id", cid)
    : await supabase.from("financial_categories").insert(row)
  if (error) return fail(dbMessage(error))
  return done("Categoria salva.")
}

export async function deleteFinCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("financial_categories").delete().eq("id", parsed.data)
  if (error) {
    if (error.code === "23503") return fail("Categoria com lançamentos não pode ser excluída. Desative-a para não aparecer em novos lançamentos.")
    return fail(dbMessage(error))
  }
  return done("Categoria excluída.")
}
