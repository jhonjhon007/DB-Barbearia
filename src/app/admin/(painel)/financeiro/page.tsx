import type { Metadata } from "next"
import Link from "next/link"
import { Pencil, Wallet } from "lucide-react"
import { cn } from "cn"
import { PageHeader } from "@/components/admin/shell"
import { EmptyState, Panel, Pill, Stat } from "@/components/admin/status"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { createClient } from "@/lib/supabase/server"
import { loadOptions } from "@/lib/queries/common"
import { addDaysISO, fmt, localDateISO, localToISO, money } from "@/lib/format"
import { DeleteFinCategory, FinCategoryDialog, TransactionDialog, TxActions } from "./ui"

export const metadata: Metadata = { title: "Financeiro" }

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
const SOURCE = { manual: null, atendimento: "Atendimento", venda_produto: "Venda" } as const
const TABS = [
  { key: "lancamentos", label: "Lançamentos" },
  { key: "fluxo", label: "Fluxo de caixa" },
  { key: "categorias", label: "Categorias" },
] as const

function monthBounds(today: string) {
  const [y, m] = today.split("-").map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${today.slice(0, 8)}01`, to: `${today.slice(0, 8)}${String(last).padStart(2, "0")}` }
}

export default async function FinanceiroPage({ searchParams }: PageProps<"/admin/financeiro">) {
  const sp = await searchParams
  const today = localDateISO()
  const mb = monthBounds(today)
  const tab = TABS.find((t) => t.key === sp.aba)?.key ?? "lancamentos"
  let de = isDate(sp.de) ? sp.de : mb.from
  let ate = isDate(sp.ate) ? sp.ate : mb.to
  if (de > ate) [de, ate] = [ate, de]
  const tipo = sp.tipo === "receita" || sp.tipo === "despesa" ? sp.tipo : ""
  const status = ["pago", "pendente", "vencido", "excluidos"].includes(String(sp.status)) ? String(sp.status) : ""
  const categoria = typeof sp.categoria === "string" && /^[0-9a-f-]{36}$/.test(sp.categoria) ? sp.categoria : ""

  const fromISO = localToISO(de, "00:00")
  const toISO = localToISO(addDaysISO(ate, 1), "00:00")
  const supabase = await createClient()

  let q = supabase.from("financial_transactions").select("*").order("due_date", { ascending: false }).order("created_at", { ascending: false }).limit(1000)
  if (status === "excluidos") q = q.not("deleted_at", "is", null)
  else {
    q = q.is("deleted_at", null)
    if (status === "vencido") q = q.eq("status", "pendente").lt("due_date", today)
    else q = q.or(`and(status.eq.pago,paid_at.gte.${fromISO},paid_at.lt.${toISO}),and(status.eq.pendente,due_date.gte.${de},due_date.lte.${ate})`)
    if (status === "pago" || status === "pendente") q = q.eq("status", status)
  }
  if (tipo) q = q.eq("type", tipo)
  if (categoria) q = q.eq("category_id", categoria)

  const [txRes, cats, summary, overdue, opts] = await Promise.all([
    q,
    supabase.from("financial_categories").select("*").order("type").order("sort_order").order("name"),
    supabase.rpc("report_summary", { p_from: de, p_to: ate }),
    supabase.from("financial_transactions").select("type, amount_cents").is("deleted_at", null).eq("status", "pendente").lt("due_date", today),
    loadOptions(),
  ])
  const list = txRes.data ?? []
  const categories = cats.data ?? []
  const catName = new Map(categories.map((c) => [c.id, c.name]))
  const methodName = new Map(opts.methods.map((m) => [m.id, m.name]))
  const s = (summary.data ?? {}) as Record<string, number>
  const overdueOut = (overdue.data ?? []).filter((t) => t.type === "despesa").reduce((a, t) => a + t.amount_cents, 0)
  const overdueIn = (overdue.data ?? []).filter((t) => t.type === "receita").reduce((a, t) => a + t.amount_cents, 0)
  const balance = (s.received_cents ?? 0) - (s.expenses_paid_cents ?? 0)

  const params = { aba: tab, de, ate, ...(tipo ? { tipo } : {}), ...(status ? { status } : {}), ...(categoria ? { categoria } : {}) }
  const presets = [
    { label: "Este mês", de: mb.from, ate: mb.to },
    { label: "Mês passado", ...(() => { const p = monthBounds(addDaysISO(mb.from, -1)); return { de: p.from, ate: p.to } })() },
    { label: "Últimos 7 dias", de: addDaysISO(today, -6), ate: today },
    { label: "Hoje", de: today, ate: today },
  ]

  return (
    <>
      <PageHeader title="Financeiro" description="Receitas de atendimentos e vendas entram automaticamente. Lance aqui despesas e receitas avulsas." actions={<TransactionDialog categories={categories} methods={opts.methods} />} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Recebido" value={money(s.received_cents)} tone="gold" hint={`a receber ${money(s.income_pending_cents)}`} />
        <Stat label="Despesas pagas" value={money(s.expenses_paid_cents)} hint={`a pagar ${money(s.expenses_pending_cents)}`} />
        <Stat label="Saldo do período" value={money(balance)} tone={balance < 0 ? "danger" : "success"} />
        <Stat label="Previsto em atendimentos" value={money(s.forecast_cents)} hint="agendados ainda sem pagamento" />
      </div>
      {(overdueOut > 0 || overdueIn > 0) && (
        <Link href={`/admin/financeiro?${new URLSearchParams({ ...params, status: "vencido" })}`} className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm">
          <span className="font-medium text-destructive">Vencidos:</span>
          {overdueOut > 0 && <span>{money(overdueOut)} a pagar</span>}
          {overdueIn > 0 && <span>{money(overdueIn)} a receber</span>}
          <span className="ml-auto text-xs text-muted-foreground">ver lista →</span>
        </Link>
      )}

      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border" aria-label="Seções do financeiro">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/financeiro?${new URLSearchParams({ ...params, aba: t.key })}`} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap", tab === t.key ? "border-gold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")} aria-current={tab === t.key ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab !== "categorias" && (
        <form className="mb-4 grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
          <input type="hidden" name="aba" value={tab} />
          <Input name="de" type="date" defaultValue={de} aria-label="De" />
          <Input name="ate" type="date" defaultValue={ate} aria-label="Até" />
          <NativeSelect name="tipo" defaultValue={tipo} aria-label="Tipo">
            <option value="">Receitas e despesas</option>
            <option value="receita">Receitas</option>
            <option value="despesa">Despesas</option>
          </NativeSelect>
          <NativeSelect name="status" defaultValue={status} aria-label="Situação">
            <option value="">Todas as situações</option>
            <option value="pago">Pagos</option>
            <option value="pendente">Pendentes</option>
            <option value="vencido">Vencidos</option>
            <option value="excluidos">Excluídos</option>
          </NativeSelect>
          <NativeSelect name="categoria" defaultValue={categoria} aria-label="Categoria">
            <option value="">Todas as categorias</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.type === "receita" ? "↑" : "↓"} {c.name}</option>)}
          </NativeSelect>
          <Button type="submit" variant="outline">Filtrar</Button>
          <div className="flex flex-wrap gap-1 sm:col-span-2 lg:col-span-6">
            {presets.map((p) => (
              <Button key={p.label} asChild size="sm" variant={p.de === de && p.ate === ate ? "secondary" : "ghost"}>
                <Link href={`/admin/financeiro?${new URLSearchParams({ ...params, de: p.de, ate: p.ate })}`}>{p.label}</Link>
              </Button>
            ))}
          </div>
        </form>
      )}

      {tab === "lancamentos" &&
        (list.length === 0 ? (
          <EmptyState icon={Wallet} title="Nenhum lançamento no filtro" description="Os pagamentos de atendimentos e as vendas aparecem aqui automaticamente." />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {list.map((t) => {
              const late = t.status === "pendente" && t.due_date < today
              return (
                <li key={t.id} className={cn("flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center", t.deleted_at && "opacity-60")}>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{t.description}</span>
                      {SOURCE[t.source] && <Pill tone="gold">{SOURCE[t.source]}</Pill>}
                      {t.deleted_at && <Pill>Excluído</Pill>}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {catName.get(t.category_id)}
                      {t.status === "pago" && t.paid_at ? ` · pago em ${fmt(t.paid_at, "dd/MM/yy")}` : ` · vence ${fmt(localToISO(t.due_date, "12:00"), "dd/MM/yy")}`}
                      {t.payment_method_id && methodName.get(t.payment_method_id) ? ` · ${methodName.get(t.payment_method_id)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <Pill tone={t.status === "pago" ? "success" : late ? "danger" : "warning"}>{t.status === "pago" ? (t.type === "receita" ? "Recebido" : "Pago") : late ? "Vencido" : "Pendente"}</Pill>
                    <span className={cn("w-28 text-right font-medium tabular-nums", t.type === "receita" ? "text-success" : "text-foreground")}>
                      {t.type === "receita" ? "+" : "−"} {money(t.amount_cents)}
                    </span>
                    <TxActions tx={t} categories={categories} methods={opts.methods} />
                  </div>
                </li>
              )
            })}
          </ul>
        ))}

      {tab === "fluxo" && <CashFlow list={list.filter((t) => !t.deleted_at)} de={de} ate={ate} today={today} />}

      {tab === "categorias" && (
        <div className="grid gap-6 lg:grid-cols-2">
          {(["despesa", "receita"] as const).map((type) => (
            <Panel key={type} title={type === "despesa" ? "Categorias de despesa" : "Categorias de receita"} description={type === "receita" ? "As automáticas recebem os atendimentos e as vendas e não podem ser alteradas." : undefined} actions={<FinCategoryDialog type={type} />}>
              <ul className="divide-y divide-border">
                {categories.filter((c) => c.type === type).map((c) => (
                  <li key={c.id} className="flex items-center gap-2 py-2.5 text-sm">
                    <span className={cn("flex-1", !c.active && "text-muted-foreground line-through")}>{c.name}</span>
                    {c.system_key ? (
                      <Pill tone="gold">Automática · protegida</Pill>
                    ) : (
                      <>
                        <FinCategoryDialog c={c} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Editar ${c.name}`}><Pencil /></Button>} />
                        <DeleteFinCategory c={c} />
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}

type Tx = { type: "receita" | "despesa"; status: "pago" | "pendente"; amount_cents: number; paid_at: string | null; due_date: string }

function CashFlow({ list, de, ate, today }: { list: Tx[]; de: string; ate: string; today: string }) {
  const days = new Map<string, { inPaid: number; outPaid: number; inDue: number; outDue: number }>()
  const get = (d: string) => days.get(d) ?? days.set(d, { inPaid: 0, outPaid: 0, inDue: 0, outDue: 0 }).get(d)!
  for (const t of list) {
    if (t.status === "pago" && t.paid_at) {
      const r = get(localDateISO(t.paid_at))
      if (t.type === "receita") r.inPaid += t.amount_cents
      else r.outPaid += t.amount_cents
    } else if (t.status === "pendente") {
      const r = get(t.due_date)
      if (t.type === "receita") r.inDue += t.amount_cents
      else r.outDue += t.amount_cents
    }
  }
  const rows = [...days.entries()].filter(([d]) => d >= de && d <= ate).sort(([a], [b]) => a.localeCompare(b))
  if (rows.length === 0) return <EmptyState icon={Wallet} title="Sem movimento no período" />
  // Acumulados calculados antes da renderização.
  const computed = rows.reduce<{ d: string; r: (typeof rows)[number][1]; acc: number; proj: number }[]>((out, [d, r]) => {
    const prev = out.at(-1)
    out.push({ d, r, acc: (prev?.acc ?? 0) + r.inPaid - r.outPaid, proj: (prev?.proj ?? 0) + r.inPaid - r.outPaid + r.inDue - r.outDue })
    return out
  }, [])
  const tot = rows.reduce((a, [, r]) => ({ inPaid: a.inPaid + r.inPaid, outPaid: a.outPaid + r.outPaid, inDue: a.inDue + r.inDue, outDue: a.outDue + r.outDue }), { inPaid: 0, outPaid: 0, inDue: 0, outDue: 0 })
  return (
    <Panel title="Fluxo de caixa diário" description="Realizado (pago) e previsto (pendente por vencimento). O saldo projetado soma os dois.">
      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-4 py-2 text-left font-medium sm:px-5">Dia</th>
              <th className="px-2 py-2 text-right font-medium">Entradas</th>
              <th className="px-2 py-2 text-right font-medium">Saídas</th>
              <th className="px-2 py-2 text-right font-medium">Saldo realizado</th>
              <th className="px-2 py-2 text-right font-medium">A receber</th>
              <th className="px-2 py-2 text-right font-medium">A pagar</th>
              <th className="px-4 py-2 text-right font-medium sm:px-5">Saldo projetado</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {computed.map(({ d, r, acc, proj }) => {
              return (
                <tr key={d} className={cn("border-b border-border/60", d === today && "bg-gold/5")}>
                  <td className="px-4 py-2 sm:px-5">{fmt(localToISO(d, "12:00"), "EEE dd/MM")}</td>
                  <td className="px-2 py-2 text-right text-success">{r.inPaid ? money(r.inPaid) : "—"}</td>
                  <td className="px-2 py-2 text-right">{r.outPaid ? money(r.outPaid) : "—"}</td>
                  <td className={cn("px-2 py-2 text-right font-medium", acc < 0 && "text-destructive")}>{money(acc)}</td>
                  <td className="px-2 py-2 text-right text-muted-foreground">{r.inDue ? money(r.inDue) : "—"}</td>
                  <td className={cn("px-2 py-2 text-right", r.outDue && d < today ? "text-destructive" : "text-muted-foreground")}>{r.outDue ? money(r.outDue) : "—"}</td>
                  <td className={cn("px-4 py-2 text-right sm:px-5", proj < 0 && "text-destructive")}>{money(proj)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot className="font-medium tabular-nums">
            <tr>
              <td className="px-4 py-2.5 sm:px-5">Total</td>
              <td className="px-2 py-2.5 text-right text-success">{money(tot.inPaid)}</td>
              <td className="px-2 py-2.5 text-right">{money(tot.outPaid)}</td>
              <td className="px-2 py-2.5 text-right">{money(tot.inPaid - tot.outPaid)}</td>
              <td className="px-2 py-2.5 text-right">{money(tot.inDue)}</td>
              <td className="px-2 py-2.5 text-right">{money(tot.outDue)}</td>
              <td className="px-4 py-2.5 text-right sm:px-5">{money(tot.inPaid - tot.outPaid + tot.inDue - tot.outDue)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Panel>
  )
}
