import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getOwner } from "@/lib/auth"
import { SetPasswordForm } from "../forms"

export const metadata: Metadata = { title: "Definir senha", robots: { index: false } }

export default async function SetPasswordPage() {
  const owner = await getOwner()
  if (!owner) redirect("/admin/login?erro=link")
  return (
    <>
      <h1 className="text-xl font-semibold">{owner.passwordSet ? "Nova senha" : "Crie sua senha"}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {owner.passwordSet ? "Defina uma nova senha de acesso." : "Último passo: defina a senha que você usará para entrar no painel."}
      </p>
      <SetPasswordForm />
    </>
  )
}
