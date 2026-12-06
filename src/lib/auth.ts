import "server-only"
import { cache } from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type Owner = { id: string; email: string | null; fullName: string | null; passwordSet: boolean }

/** Sessão validada (JWT verificado) + perfil de proprietário. Memorizado por requisição. */
export const getOwner = cache(async (): Promise<Owner | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const sub = data?.claims?.sub
  if (!sub) return null
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, active, password_set")
    .eq("id", sub)
    .maybeSingle()
  if (!profile || profile.role !== "owner" || !profile.active) return null
  return {
    id: profile.id,
    email: (data.claims.email as string | undefined) ?? null,
    fullName: profile.full_name,
    passwordSet: profile.password_set,
  }
})

/** Para páginas do painel: exige proprietário com senha definida. */
export async function requireOwnerPage() {
  const owner = await getOwner()
  if (!owner) redirect("/admin/login?erro=acesso")
  if (!owner.passwordSet) redirect("/admin/definir-senha")
  return owner
}

/** Para Server Actions: retorna o cliente ou lança erro (nunca confiar só no proxy). */
export async function ownerClient() {
  const owner = await getOwner()
  if (!owner) throw new Error("Acesso restrito ao proprietário.")
  return createClient()
}
