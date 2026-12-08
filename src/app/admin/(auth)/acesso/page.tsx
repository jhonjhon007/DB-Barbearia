import type { Metadata } from "next"
import Link from "next/link"
import { KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Acesso ao painel", robots: { index: false, follow: false } }

const TYPES = new Set(["recovery", "invite", "magiclink", "email"])

/**
 * Página intermediária dos links de acesso (link de uso único gerado pelo administrador do Supabase Auth
 * ou enviado por e-mail). O token só é consumido quando a pessoa clica em "Continuar":
 * pré-visualizações de links e verificadores de e-mail que apenas abrem a página não gastam o link.
 */
export default async function AcessoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const tokenHash = typeof sp.token_hash === "string" ? sp.token_hash : ""
  const type = typeof sp.type === "string" ? sp.type : ""
  const valid = /^[A-Za-z0-9_-]{16,200}$/.test(tokenHash) && TYPES.has(type)

  if (!valid)
    return (
      <>
        <h1 className="text-xl font-semibold">Link inválido</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Este link de acesso está incompleto. Solicite um novo.</p>
        <Button asChild variant="outline" className="w-full"><Link href="/admin/login">Ir para o login</Link></Button>
      </>
    )

  return (
    <>
      <h1 className="text-xl font-semibold">Acesso ao painel</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Clique em continuar para validar seu link de uso único. Em seguida você define a sua senha — ela nunca é enviada por e-mail ou mensagem.
      </p>
      <form action="/auth/callback" method="get" className="grid gap-3">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value="/admin/definir-senha" />
        <Button type="submit" size="lg" className="w-full"><KeyRound /> Continuar</Button>
      </form>
      <p className="mt-4 text-xs text-muted-foreground">O link vale por 1 hora e funciona uma única vez.</p>
    </>
  )
}
