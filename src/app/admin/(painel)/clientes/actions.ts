"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { onlyDigits } from "@/lib/format"

const id = z.string().uuid()

export async function saveCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: id.optional(),
      full_name: z.string().trim().min(2, "Informe o nome.").max(100),
      phone: z.string(),
      email: z.union([z.literal(""), z.string().trim().email("E-mail inválido.")]).optional(),
      notes: z.string().trim().max(1000).optional(),
    })
    .safeParse({ id: fd.get("id") || undefined, full_name: fd.get("full_name"), phone: fd.get("phone") ?? "", email: fd.get("email") ?? "", notes: fd.get("notes") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  let phone = onlyDigits(parsed.data.phone)
  if (phone.length > 11 && phone.startsWith("55")) phone = phone.slice(2)
  if (!/^\d{10,11}$/.test(phone)) return fail("Revise os campos destacados.", { phone: "Telefone com DDD (10 ou 11 dígitos)." })
  const row = { full_name: parsed.data.full_name.replace(/\s+/g, " "), phone, email: parsed.data.email || null, notes: parsed.data.notes || null }
  const supabase = await ownerClient()
  const { error } = parsed.data.id ? await supabase.from("customers").update(row).eq("id", parsed.data.id) : await supabase.from("customers").insert(row)
  if (error) return fail(dbMessage(error))
  revalidatePath("/admin/clientes", "layout")
  return ok(parsed.data.id ? "Cliente atualizado." : "Cliente cadastrado.")
}

export async function mergeCustomers(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ keep: id, remove: id }).safeParse({ keep: fd.get("keep"), remove: fd.get("remove") })
  if (!parsed.success) return fail("Selecione o cadastro duplicado.")
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("merge_customers", { p_keep: parsed.data.keep, p_remove: parsed.data.remove })
  if (error) return fail(dbMessage(error))
  revalidatePath("/admin", "layout")
  return ok("Cadastros unidos. O histórico foi transferido.")
}

export async function anonymizeCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("anonymize_customer", { p_customer_id: parsed.data })
  if (error) return fail(dbMessage(error))
  revalidatePath("/admin", "layout")
  return ok("Dados pessoais removidos. Os números do histórico foram mantidos.")
}

export async function deleteCustomer(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("customers").delete().eq("id", parsed.data)
  if (error) {
    if (error.code === "23503") return fail("Cliente com histórico de agendamentos não pode ser excluído. Use “Anonimizar” para atender a um pedido de exclusão de dados.")
    return fail(dbMessage(error))
  }
  revalidatePath("/admin/clientes")
  redirect("/admin/clientes")
}
