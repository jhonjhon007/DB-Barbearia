"use client"

import * as React from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/brand/logo"

export type NavItem = { href: string; label: string }

export function SiteHeader({ nav, cta, logo }: { nav: NavItem[]; cta: { href: string; label: string; external?: boolean } | null; logo?: string | null }) {
  const [open, setOpen] = React.useState(false)
  const [scrolled, setScrolled] = React.useState(false)
  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener("scroll", on, { passive: true })
    return () => window.removeEventListener("scroll", on)
  }, [])
  const ctaEl = cta && (
    <Button asChild size="sm">
      {cta.external ? <a href={cta.href} target="_blank" rel="noopener">{cta.label}</a> : <Link href={cta.href}>{cta.label}</Link>}
    </Button>
  )
  return (
    <header className={cn("fixed inset-x-0 top-0 z-40 transition-colors", scrolled || open ? "border-b border-border bg-background/90 backdrop-blur-md" : "bg-transparent")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="DB Barbearia, início" onClick={() => setOpen(false)} className="flex min-h-10 items-center"><Logo src={logo} /></Link>
        <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex" aria-label="Principal">
          {nav.map((n) => <a key={n.href} href={n.href} className="transition-colors hover:text-foreground">{n.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">{ctaEl}</div>
          {nav.length > 0 && (
            <Button size="icon" variant="ghost" className="md:hidden" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? <X /> : <Menu />}
            </Button>
          )}
        </div>
      </div>
      {open && (
        <nav className="border-t border-border px-4 pb-5 md:hidden" aria-label="Menu">
          <ul className="grid py-2">
            {nav.map((n) => (
              <li key={n.href}><a href={n.href} onClick={() => setOpen(false)} className="block py-3 text-base">{n.label}</a></li>
            ))}
          </ul>
          {cta && <div className="grid [&_a]:w-full">{ctaEl}</div>}
        </nav>
      )}
    </header>
  )
}
