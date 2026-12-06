import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getOwner } from "@/lib/auth"
import { LoginForm } from "../forms"

export const metadata: Metadata = { title: "Entrar", robots: { index: false } }

const ERRORS: Record<string, string> = {
  link: "O link expirou ou já foi usado. Solicite um novo.",
  acesso: "Faça login com a conta do proprietário.",
}

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { erro, next } = await searchParams
  const owner = await getOwner()
  if (owner) redirect(owner.passwordSet ? "/admin" : "/admin/definir-senha")
  const error = typeof erro === "string" ? ERRORS[erro] : undefined
  return (
    <>
      <h1 className="text-xl font-semibold">Entrar no painel</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">Gestão da DB Barbearia.</p>
      {error && <p className="mb-4 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">{error}</p>}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  )
}
