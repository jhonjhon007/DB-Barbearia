import type { Metadata } from "next"
import Link from "next/link"
import { Download } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Panel, Stat } from "@/components/admin/status"
import { MonthlyBars, RankBars } from "@/components/admin/charts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/server"
import { addDaysISO, fmt, localDateISO, localToISO, money } from "@/lib/format"

export const metadata: Metadata = { title: "Relatórios" }

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)

type Summary = {
  received_cents: number; expenses_paid_cents: number; expenses_pending_cents: number; income_pending_cents: number; forecast_cents: number
  appointments_total: number; completed: number; canceled: number; no_show: number; customers_new: number; customers_total: number
  service_revenue_cents: number; paid_services: number
  top_services: { name: string; total: number; value_cents: number }[]
  expenses_by_category: { name: string; total_cents: number }[]
  top_products: { name: string; qty: number; value_cents: number }[]
  recurring_customers: { id: string; name: string; visits: number; last_visit: string }[]
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—")

export default async function RelatoriosPage({ searchParams }: PageProps<"/admin/relatorios">) {
  const sp = await searchParams
  const today = localDateISO()
  const monthStart = `${today.slice(0, 8)}01`
  let de = isDate(sp.de) ? sp.de : monthStart
  let ate = isDate(sp.ate) ? sp.ate : today
  if (de > ate) [de, ate] = [ate, de]
  const supabase = await createClient()
  const [sum, monthly] = await Promise.all([supabase.rpc("report_summary", { p_from: de, p_to: ate }), supabase.rpc("report_monthly", { p_months: 12 })])
  const s = (sum.data ?? {}) as Partial<Summary>
  const months = (monthly.data ?? []).map((m) => ({ label: fmt(localToISO(m.month, "12:00"), "MMM"), title: fmt(localToISO(m.month, "12:00"), "MMMM 'de' yyyy"), a: Number(m.received_cents), b: Number(m.expenses_cents), completed: Number(m.completed) }))
  const ticket = s.paid_services ? Math.round((s.service_revenue_cents ?? 0) / s.paid_services) : 0
  const presets = [
    { label: "Este mês", de: monthStart, ate: today },
    { label: "Últimos 30 dias", de: addDaysISO(today, -29), ate: today },
    { label: "Últimos 90 dias", de: addDaysISO(today, -89), ate: today },
    { label: "Este ano", de: `${today.slice(0, 4)}-01-01`, ate: today },
  ]
  const exp = (tipo: string) => `/admin/relatorios/exportar?${new URLSearchParams({ tipo, de, ate })}`

  return (
    <>
      <PageHeader
        title="Relatórios"
        description={`${fmt(localToISO(de, "12:00"), "dd/MM/yyyy")} a ${fmt(localToISO(ate, "12:00"), "dd/MM/yyyy")}`}
        actions={
          <>
            <Button asChild variant="outline"><a href={exp("financeiro")}><Download /> Financeiro (CSV)</a></Button>
            <Button asChild variant="outline"><a href={exp("atendimentos")}><Download /> Atendimentos (CSV)</a></Button>
          </>
        }
      />
      <form className="mb-6 flex flex-wrap items-center gap-2">
        <Input name="de" type="date" defaultValue={de} className="w-auto" aria-label="De" />
        <Input name="ate" type="date" defaultValue={ate} className="w-auto" aria-label="Até" />
        <Button type="submit" variant="outline">Aplicar</Button>
        {presets.map((p) => (
          <Button key={p.label} asChild size="sm" variant={p.de === de && p.ate === ate ? "secondary" : "ghost"}>
            <Link href={`/admin/relatorios?de=${p.de}&ate=${p.ate}`}>{p.label}</Link>
          </Button>
        ))}
      </form>

      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Recebido" value={money(s.received_cents)} tone="gold" />
        <Stat label="Despesas pagas" value={money(s.expenses_paid_cents)} />
        <Stat label="Saldo" value={money((s.received_cents ?? 0) - (s.expenses_paid_cents ?? 0))} tone={(s.received_cents ?? 0) < (s.expenses_paid_cents ?? 0) ? "danger" : "success"} />
        <Stat label="Ticket médio (serviços)" value={money(ticket)} hint={`${s.paid_services ?? 0} atendimento(s) pagos`} />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Atendimentos concluídos" value={s.completed ?? 0} hint={`de ${s.appointments_total ?? 0} agendados`} />
        <Stat label="Cancelamentos" value={s.canceled ?? 0} hint={`${pct(s.canceled ?? 0, s.appointments_total ?? 0)} dos agendamentos`} />
        <Stat label="Faltas" value={s.no_show ?? 0} hint={`${pct(s.no_show ?? 0, s.appointments_total ?? 0)} dos agendamentos`} />
        <Stat label="Clientes novos" value={s.customers_new ?? 0} hint={`${s.customers_total ?? 0} na base`} />
      </div>

      <Panel title="Últimos 12 meses" description="Valores efetivamente pagos em cada mês (independe do filtro acima)." className="mb-6">
        <MonthlyBars data={months} />
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-muted-foreground">Ver tabela</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] tabular-nums">
              <thead className="text-xs text-muted-foreground"><tr><th className="py-1.5 text-left font-medium">Mês</th><th className="text-right font-medium">Receitas</th><th className="text-right font-medium">Despesas</th><th className="text-right font-medium">Saldo</th><th className="text-right font-medium">Atendimentos</th></tr></thead>
              <tbody>{months.map((m) => <tr key={m.title} className="border-t border-border"><td className="py-1.5 first-letter:uppercase">{m.title}</td><td className="text-right">{money(m.a)}</td><td className="text-right">{money(m.b)}</td><td className="text-right">{money(m.a - m.b)}</td><td className="text-right">{m.completed}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Serviços mais realizados">
          {(s.top_services ?? []).length ? <RankBars items={(s.top_services ?? []).map((x) => ({ label: x.name, value: Number(x.total), hint: money(x.value_cents) }))} format={(n) => `${n}×`} /> : <p className="text-sm text-muted-foreground">Sem atendimentos concluídos no período.</p>}
        </Panel>
        <Panel title="Despesas por categoria" description="pagas e a pagar no período">
          {(s.expenses_by_category ?? []).length ? <RankBars items={(s.expenses_by_category ?? []).map((x) => ({ label: x.name, value: Number(x.total_cents) }))} format={money} /> : <p className="text-sm text-muted-foreground">Sem despesas no período.</p>}
        </Panel>
        <Panel title="Produtos mais vendidos">
          {(s.top_products ?? []).length ? <RankBars items={(s.top_products ?? []).map((x) => ({ label: x.name, value: Number(x.qty), hint: money(x.value_cents) }))} format={(n) => `${n} un.`} /> : <p className="text-sm text-muted-foreground">Sem vendas no período.</p>}
        </Panel>
        <Panel title="Clientes recorrentes" description="2 ou mais atendimentos no período">
          {(s.recurring_customers ?? []).length ? (
            <ul className="divide-y divide-border text-sm">
              {(s.recurring_customers ?? []).map((c) => (
                <li key={c.id}><Link href={`/admin/clientes/${c.id}`} className="flex justify-between py-2 hover:text-gold-light"><span>{c.name}</span><span className="text-muted-foreground">{c.visits} visitas · última {fmt(c.last_visit, "dd/MM")}</span></Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Nenhum cliente com retorno no período.</p>}
        </Panel>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">A receber no período: {money(s.income_pending_cents)} · A pagar: {money(s.expenses_pending_cents)} · Previsto em atendimentos agendados: {money(s.forecast_cents)}</p>
    </>
  )
}
