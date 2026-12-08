"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { SITE_URL } from "@/lib/supabase/env"
import { fail, zodFail, type ActionState } from "@/lib/action"

const emailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(254)

function safeNext(next: FormDataEntryValue | null) {
  const v = typeof next === "string" ? next : ""
  return v.startsWith("/admin") && !v.startsWith("//") ? v : "/admin"
}

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z
    .object({ email: emailSchema, password: z.string().min(1, "Informe a senha.").max(200) })
    .safeParse({ email: formData.get("email"), password: formData.get("password") })
  if (!parsed.success) return zodFail(parsed.error)

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error || !data.user) return fail("E-mail ou senha incorretos.")

  const { data: profile } = await supabase.from("profiles").select("role, active").eq("id", data.user.id).maybeSingle()
  if (!profile || profile.role !== "owner" || !profile.active) {
    await supabase.auth.signOut()
    return fail("Esta conta não tem acesso ao painel.")
  }
  redirect(safeNext(formData.get("next")))
}

const SENT = "Se este e-mail estiver autorizado, você receberá um link de acesso em instantes. Verifique também a caixa de spam."

export async function requestFirstAccess(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"))
  if (!parsed.success) return fail("Informe um e-mail válido.", { email: "Informe um e-mail válido." })

  const supabase = await createClient()
  const { data: allowed } = await supabase.rpc("owner_email_matches", { p_email: parsed.data })
  // Mesma resposta em qualquer caso: não revela qual e-mail é o autorizado.
  if (allowed) {
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data,
      options: { shouldCreateUser: true, emailRedirectTo: `${SITE_URL}/auth/callback?next=/admin/definir-senha` },
    })
    if (error) {
      console.error("[auth] otp", error.status, error.code)
      if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos e tente de novo.")
      return fail("Não foi possível enviar o e-mail agora. Tente novamente em instantes.")
    }
  }
  return { ok: true, message: SENT, ts: Date.now() }
}

export async function requestPasswordReset(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"))
  if (!parsed.success) return fail("Informe um e-mail válido.", { email: "Informe um e-mail válido." })
  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${SITE_URL}/auth/callback?next=/admin/definir-senha`,
  })
  if (error?.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos e tente de novo.")
  return { ok: true, message: "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha.", ts: Date.now() }
}

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10, "Use pelo menos 10 caracteres.")
      .max(72, "Use no máximo 72 caracteres.")
      .regex(/[A-Za-z]/, "Inclua pelo menos uma letra.")
      .regex(/\d/, "Inclua pelo menos um número."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem." })

export async function setPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = passwordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") })
  if (!parsed.success) return zodFail(parsed.error)

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims?.sub) return fail("Sua sessão expirou. Solicite um novo link de acesso.")

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if (error.code === "same_password") return fail("A nova senha deve ser diferente da atual.")
    if (error.code === "weak_password") return fail("Senha fraca. Use uma combinação mais forte.")
    // Troca de senha protegida: login antigo (mais de 24 h) exige entrar de novo antes de trocar.
    if (error.code === "reauthentication_needed" || error.code === "reauthentication_not_valid")
      return fail("Por segurança, saia e entre novamente (ou use \"Esqueci a senha\") para alterar a senha.")
    return fail("Não foi possível salvar a senha. Tente novamente.")
  }
  const { error: markError } = await supabase.rpc("mark_password_set")
  if (markError) return fail("Senha salva, mas não foi possível concluir o acesso. Recarregue a página.")
  redirect("/admin")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/admin/login")
}
