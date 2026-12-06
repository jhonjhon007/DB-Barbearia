import type { Metadata } from "next"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { FirstAccessForm } from "../forms"

export const metadata: Metadata = { title: "Primeiro acesso", robots: { index: false } }

export default async function FirstAccessPage() {
  const supabase = await createClient()
  const { data } = await supabase.rpc("owner_setup_state")
  const state = (data ?? {}) as { owner_exists?: boolean; email_authorized?: boolean }

  if (state.owner_exists) {
    return (
      <div className="grid gap-4">
        <h1 className="text-xl font-semibold">Acesso já configurado</h1>
        <p className="text-sm text-muted-foreground">O painel já possui um proprietário. Entre com seu e-mail e senha.</p>
        <Link href="/admin/login" className="text-sm text-gold hover:underline">Ir para o login →</Link>
      </div>
    )
  }
  if (!state.email_authorized) {
    return (
      <div className="grid gap-3">
        <h1 className="text-xl font-semibold">Primeiro acesso</h1>
        <p className="text-sm text-muted-foreground">
          O e-mail do proprietário ainda não foi autorizado no sistema. Solicite a liberação ao responsável técnico.
        </p>
      </div>
    )
  }
  return (
    <>
      <h1 className="text-xl font-semibold">Primeiro acesso</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Informe o e-mail autorizado. Você receberá um link para confirmar e criar sua senha.
      </p>
      <FirstAccessForm />
    </>
  )
}
