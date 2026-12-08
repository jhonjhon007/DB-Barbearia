import Link from "next/link"
import { Logo } from "@/components/brand/logo"
import { loadBrandLogo } from "@/lib/queries/brand"

export default async function AuthLayout({ children }: LayoutProps<"/admin">) {
  const logo = await loadBrandLogo()
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full max-w-sm">
        <Link href="/" className="db-intro-logo mx-auto mb-8 flex min-h-10 w-fit items-center justify-center" aria-label="Voltar ao site">
          <Logo src={logo} size={56} />
        </Link>
        <div className="db-intro rounded-2xl border border-border bg-card/80 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-7" style={{ "--intro-delay": "150ms" } as React.CSSProperties}>{children}</div>
        <p className="db-intro mt-6 text-center text-xs text-muted-foreground" style={{ "--intro-delay": "300ms" } as React.CSSProperties}>Área restrita ao proprietário.</p>
      </div>
    </main>
  )
}
