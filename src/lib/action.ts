import type { PostgrestError } from "@supabase/supabase-js"
import type { ZodError } from "zod"

export type ActionState = {
  ok: boolean
  message?: string
  fieldErrors?: Record<string, string>
  /** muda a cada envio para os formulários reagirem (toast, fechar diálogo) */
  ts?: number
}

export const initialState: ActionState = { ok: false }

export function ok(message?: string): ActionState {
  return { ok: true, message, ts: Date.now() }
}

export function fail(message: string, fieldErrors?: Record<string, string>): ActionState {
  return { ok: false, message, fieldErrors, ts: Date.now() }
}

export function zodFail(error: ZodError): ActionState {
  const fieldErrors: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".")
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message
  }
  return fail("Revise os campos destacados.", fieldErrors)
}

/** Traduz erros do banco em mensagens claras, sem expor detalhes internos. */
export function dbMessage(error: PostgrestError | { code?: string; message?: string } | null | undefined): string {
  if (!error) return "Erro desconhecido."
  const code = error.code ?? ""
  const msg = error.message ?? ""
  // Mensagens de regra de negócio do banco já vêm em português (P0001).
  if (code === "P0001") return msg
  if (code === "23P01") return "Conflito de horário: já existe um agendamento nesse período."
  if (code === "23505") return "Já existe um registro com esses dados."
  if (code === "23503") return "Este registro está em uso e não pode ser removido. Desative-o em vez de excluir."
  if (code === "23514") return "Algum valor está fora do permitido. Revise os campos."
  if (code === "42501" || /permission denied|row-level security/i.test(msg)) return "Você não tem permissão para esta ação."
  if (code === "22P02") return "Valor em formato inválido."
  console.error("[db]", code, msg)
  return "Não foi possível concluir. Tente novamente."
}
