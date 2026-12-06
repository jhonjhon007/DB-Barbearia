import type { Metadata } from "next"
import { EmptyState } from "@/components/admin/status"
import Link from "next/link"
import { ChevronRight, Users } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/server"
import { fmt, formatPhone, onlyDigits } from "@/lib/format"
import { CustomerDialog } from "./ui"

export const metadata: Metadata = { title: "Clientes" }

const PAGE = 50

export default async function ClientesPage({ searchParams }: PageProps<"/admin/clientes">) {
  const sp = await searchParams
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : ""
  const page = Math.max(1, Number(sp.p) || 1)
  const supabase = await createClient()
  let query = supabase
    .from("customers")
    .select("id, full_name, phone, created_at, anonymized_at", { count: "exact" })
    .order("full_name")
    .range((page - 1) * PAGE, page * PAGE - 1)
  if (q) {
    const digits = onlyDigits(q)
    query = digits.length >= 4 ? query.ilike("phone", `%${digits}%`) : query.ilike("full_name", `%${q.replace(/[%_]/g, "")}%`)
  }
  const { data, count } = await query
  const list = data ?? []
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE))
  const link = (p: number) => `/admin/clientes?${new URLSearchParams({ ...(q ? { q } : {}), p: String(p) })}`

  return (
    <>
      <PageHeader title="Clientes" description={`${count ?? 0} cadastro(s). O mesmo telefone pode pertencer a mais de um cliente.`} actions={<CustomerDialog />} />
      <form className="mb-4 flex gap-2">
        <Input name="q" defaultValue={q} placeholder="Buscar por nome ou telefone" className="max-w-md" />
        <Button type="submit" variant="outline">Buscar</Button>
      </form>
      {list.length === 0 ? (
        <EmptyState icon={Users} title={q ? "Nenhum cliente encontrado" : "Nenhum cliente ainda"} description={q ? "Tente outro nome ou telefone." : "Clientes são criados automaticamente nos agendamentos do site, ou manualmente aqui."} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-accent">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium text-gold-light">{c.full_name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.full_name}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">{c.anonymized_at ? "Dados removidos (LGPD)" : formatPhone(c.phone)}</span>
                </span>
                <span className="hidden text-xs text-muted-foreground sm:block">desde {fmt(c.created_at, "MM/yyyy")}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Button asChild variant="outline" size="sm"><Link href={link(page - 1)}>Anterior</Link></Button>}
          <span className="text-muted-foreground">Página {page} de {pages}</span>
          {page < pages && <Button asChild variant="outline" size="sm"><Link href={link(page + 1)}>Próxima</Link></Button>}
        </div>
      )}
    </>
  )
}
