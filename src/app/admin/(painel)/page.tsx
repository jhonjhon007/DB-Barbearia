import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, ArrowRight, CalendarCheck, CalendarPlus, Lock, PackageMinus, Receipt } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { AppointmentCard, NewAppointmentDialog } from "@/components/admin/appointments"
import { BookingToggle } from "@/components/admin/booking-toggle"
import { Panel, Pill, Stat } from "@/components/admin/status"
import { EmptyState } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { getOwner } from "@/lib/auth"
import { APPT_SELECT, type AppointmentItem } from "@/lib/queries/appointments"
import { loadOptions } from "@/lib/queries/common"
import { parseReadiness } from "@/lib/readiness"
import { addDaysISO, fmt, localDateISO, localToISO, money } from "@/lib/format"

export const metadata: Metadata = { title: "Início" }

type Summary = { received_cents: number; expenses_paid_cents: number; forecast_cents: number; completed: number; canceled: number; no_show: number; upcoming: number; customers_new: number; appointments_total: number }

export default async function DashboardPage() {
  const today = localDateISO()
  const monthStart = `${today.slice(0, 8)}01`
  const yesterday = addDaysISO(today, -1)
  const supabase = await createClient()
  const [owner, readiness, todayAppts, nextAppts, summary, stock, bills, closing, opts] = await Promise.all([
    getOwner(),
    supabase.rpc("booking_readiness"),
    supabase.from("appointments").select(APPT_SELECT).gte("starts_at", localToISO(today, "00:00")).lt("starts_at", localToISO(addDaysISO(today, 1), "00:00")).neq("status", "cancelado").order("starts_at"),
    supabase.from("appointments").select(APPT_SELECT).gte("starts_at", localToISO(addDaysISO(today, 1), "00:00")).in("status", ["pendente", "confirmado"]).order("starts_at").limit(6),
    supabase.rpc("report_summary", { p_from: monthStart, p_to: today }),
    supabase.from("products").select("id, name, quantity, min_quantity").eq("active", true).gt("min_quantity", 0).order("quantity").limit(50),
    supabase.from("financial_transactions").select("id, description, amount_cents, due_date").is("deleted_at", null).eq("type", "despesa").eq("status", "pendente").lte("due_date", addDaysISO(today, 7)).order("due_date").limit(8),
    supabase.from("cash_closings").select("id").eq("date", yesterday).maybeSingle(),
    loadOptions(),
  ])
  const r = parseReadiness(readiness.data)
  const s = (summary.data ?? {}) as Partial<Summary>
  const list = (todayAppts.data ?? []) as unknown as AppointmentItem[]
  const next = (nextAppts.data ?? []) as unknown as AppointmentItem[]
  const low = (stock.data ?? []).filter((p) => p.quantity <= p.min_quantity)
  const dueBills = bills.data ?? []
  const pendingToday = list.filter((a) => a.status === "pendente").length
  const hour = Number(fmt(new Date(), "H"))
  const greet = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite"
  const name = owner?.fullName?.split(" ")[0]

  return (
    <>
      <PageHeader
        title={`${greet}${name ? `, ${name}` : ""}`}
        description={fmt(new Date(), "EEEE, d 'de' MMMM")}
        actions={<NewAppointmentDialog services={opts.services} defaultDate={today} trigger={<Button><CalendarPlus /> Novo agendamento</Button>} />}
      />

      {!r.active && (
        <div className="mb-6">
          <BookingToggle readiness={r} />
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Hoje" value={list.length} hint={pendingToday ? `${pendingToday} aguardando confirmação` : "agendamento(s)"} />
        <Stat label="Recebido no mês" value={money(s.received_cents)} tone="gold" />
        <Stat label="Previsto (a receber)" value={money(s.forecast_cents)} hint="atendimentos do mês ainda sem pagamento" />
        <Stat label="Saldo do mês" value={money((s.received_cents ?? 0) - (s.expenses_paid_cents ?? 0))} tone={(s.received_cents ?? 0) - (s.expenses_paid_cents ?? 0) < 0 ? "danger" : "success"} hint={`despesas pagas ${money(s.expenses_paid_cents)}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="grid content-start gap-6">
          <Panel title="Agenda de hoje" actions={<Button asChild variant="ghost" size="sm"><Link href={`/admin/agenda?data=${today}`}>Abrir agenda <ArrowRight /></Link></Button>}>
            {list.length === 0 ? (
              <EmptyState icon={CalendarCheck} title="Nenhum agendamento para hoje" className="py-8" />
            ) : (
              <div className="grid gap-2">{list.map((a) => <AppointmentCard key={a.id} a={a} methods={opts.methods} />)}</div>
            )}
          </Panel>
          <Panel title="Próximos dias" actions={<Button asChild variant="ghost" size="sm"><Link href="/admin/agendamentos">Ver todos <ArrowRight /></Link></Button>}>
            {next.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum agendamento futuro.</p> : <div className="grid gap-2">{next.map((a) => <AppointmentCard key={a.id} a={a} methods={opts.methods} showDate />)}</div>}
          </Panel>
        </div>

        <div className="grid content-start gap-6">
          {r.active && (
            <Panel title="Agendamento online">
              <div className="flex items-center justify-between gap-3">
                <Pill tone="success">Ativo no site</Pill>
                <Button asChild variant="ghost" size="sm"><Link href="/admin/configuracoes">Gerenciar</Link></Button>
              </div>
            </Panel>
          )}
          {!closing.data && (
            <Panel title="Caixa">
              <p className="mb-3 flex items-start gap-2 text-sm text-muted-foreground"><Lock className="mt-0.5 size-4 shrink-0 text-gold" /> O caixa de ontem ({fmt(localToISO(yesterday, "12:00"), "dd/MM")}) ainda não foi fechado.</p>
              <Button asChild variant="outline" size="sm"><Link href={`/admin/caixa?data=${yesterday}`}>Fechar caixa</Link></Button>
            </Panel>
          )}
          <Panel title="Contas a pagar" description="vencidas e próximos 7 dias">
            {dueBills.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nada pendente.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {dueBills.map((b) => (
                  <li key={b.id} className="flex items-center gap-2">
                    <Receipt className={b.due_date < today ? "size-4 shrink-0 text-destructive" : "size-4 shrink-0 text-muted-foreground"} />
                    <span className="min-w-0 flex-1 truncate">{b.description}</span>
                    <span className="text-xs text-muted-foreground">{b.due_date < today ? "venceu" : "vence"} {fmt(localToISO(b.due_date, "12:00"), "dd/MM")}</span>
                    <span className="tabular-nums">{money(b.amount_cents)}</span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="ghost" size="sm" className="mt-3"><Link href="/admin/financeiro?tipo=despesa&status=pendente">Financeiro <ArrowRight /></Link></Button>
          </Panel>
          <Panel title="Estoque baixo">
            {low.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum produto abaixo do mínimo.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {low.slice(0, 8).map((p) => (
                  <li key={p.id} className="flex items-center gap-2">
                    {p.quantity === 0 ? <AlertTriangle className="size-4 shrink-0 text-destructive" /> : <PackageMinus className="size-4 shrink-0 text-warning" />}
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{p.quantity} / mín. {p.min_quantity}</span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="ghost" size="sm" className="mt-3"><Link href="/admin/estoque">Estoque <ArrowRight /></Link></Button>
          </Panel>
          <Panel title="Mês até agora">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">Concluídos</dt><dd className="font-medium">{s.completed ?? 0}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Cancelados</dt><dd className="font-medium">{s.canceled ?? 0}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Faltas</dt><dd className="font-medium">{s.no_show ?? 0}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Clientes novos</dt><dd className="font-medium">{s.customers_new ?? 0}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  )
}
