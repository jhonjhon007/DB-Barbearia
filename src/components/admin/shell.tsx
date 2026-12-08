"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ExternalLink, LogOut, Menu } from "lucide-react"
import { cn } from "cn"
import { Logo } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { NAV, isActive } from "./nav"

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="grid gap-6" aria-label="Menu do painel">
      {NAV.map((group) => (
        <div key={group.label} className="grid gap-1">
          <p className="px-3 pb-1 text-xs font-medium tracking-[0.16em] text-muted-foreground/70 uppercase">{group.label}</p>
          {group.items.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-[background-color,color,padding] duration-200",
                  "before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:origin-center before:rounded-full before:bg-gold before:transition-transform before:duration-300",
                  active ? "bg-gold/12 font-medium text-gold-light before:scale-y-100" : "text-muted-foreground before:scale-y-0 hover:bg-accent hover:pl-4 hover:text-foreground",
                )}
              >
                <item.icon className={cn("size-4", active ? "text-gold" : "")} />
                {item.label}
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

function Footer({ email, signOut }: { email: string | null; signOut: () => Promise<void> }) {
  return (
    <div className="grid gap-2 border-t border-border pt-4">
      <Link href="/" target="_blank" className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
        <ExternalLink className="size-4" /> Ver site
      </Link>
      <form action={signOut}>
        <button className="flex h-9 w-full items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
          <LogOut className="size-4" /> Sair
        </button>
      </form>
      {email && <p className="truncate px-3 text-xs text-muted-foreground/70" title={email}>{email}</p>}
    </div>
  )
}

export function AdminShell({
  children,
  email,
  signOut,
  logo,
}: {
  children: React.ReactNode
  email: string | null
  signOut: () => Promise<void>
  logo?: string | null
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-border bg-surface p-4 lg:flex">
        <Link href="/admin" className="px-2 pt-1">
          <Logo src={logo} />
        </Link>
        <div className="flex-1">
          <NavLinks />
        </div>
        <Footer email={email} signOut={signOut} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur lg:hidden">
          <Link href="/admin" aria-label="Início do painel" className="flex min-h-10 items-center">
            <Logo compact src={logo} />
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Abrir menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-[84%] max-w-xs flex-col gap-6 overflow-y-auto bg-surface p-4">
              <SheetHeader className="p-0">
                <SheetTitle asChild>
                  <div><Logo src={logo} /></div>
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1">
                <NavLinks onNavigate={() => setOpen(false)} />
              </div>
              <Footer email={email} signOut={signOut} />
            </SheetContent>
          </Sheet>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
