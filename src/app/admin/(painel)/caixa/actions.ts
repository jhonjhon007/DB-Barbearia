"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"

function done(msg: string) {
  revalidatePath("/admin/caixa")
  revalidatePath("/admin/financeiro")
  revalidatePath("/admin")
  return ok(msg)
}

export async function closeDay(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."), notes: z.string().trim().max(500).optional() })
    .safeParse({ date: fd.get("date"), notes: fd.get("notes") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("close_cash_day", { p_date: parsed.data.date, p_notes: parsed.data.notes || undefined })
  if (error) return fail(dbMessage(error))
  return done("Caixa fechado. Os lançamentos pagos neste dia ficam travados.")
}

export async function reopenDay(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.string().uuid().safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("cash_closings").delete().eq("id", parsed.data)
  if (error) return fail(dbMessage(error))
  return done("Caixa reaberto. Feche novamente após as correções.")
}
