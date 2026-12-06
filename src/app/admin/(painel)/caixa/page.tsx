import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, ChevronLeft, ChevronRight, Lock } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Panel, Pill, Stat } from "@/components/admin/status"
import { EmptyState } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/server"
import { addDaysISO, fmt, localDateISO, localToISO, money } from "@/lib/format"
import { CloseDayButton, ReopenDayButton } from "./ui"

export const metadata: Metadata = { title: "Caixa" }

type ByMethod = { method: string; type: "receita" | "despesa"; total_cents: number }[]

export default async function CaixaPage({ searchParams }: PageProps<"/admin/caixa">) {
  const sp = await searchParams
  const today = localDateISO()
  const day = typeof sp.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) && sp.data <= today ? sp.data : today
  const label = fmt(localToISO(day, "12:00"), "dd/MM/yyyy")
  const supabase = await createClient()
  const [closingRes, txRes, methodsRes, unpaidRes, historyRes] = await Promise.all([
    supabase.from("cash_closings").select("*").eq("date", day).maybeSingle(),
    supabase.from("financial_transactions").select("id, type, description, amount_cents, paid_at, payment_method_id, source").is("deleted_at", null).eq("status", "pago").gte("paid_at", localToISO(day, "00:00")).lt("paid_at", localToISO(addDaysISO(day, 1), "00:00")).order("paid_at"),
    supabase.from("payment_methods").select("id, name"),
    supabase.from("appointments").select("id, service_name, price_cents, starts_at, customer:customers(full_name), payments:appointment_payments(id)").eq("status", "concluido").gte("starts_at", localToISO(day, "00:00")).lt("starts_at", localToISO(addDaysISO(day, 1), "00:00")),
    supabase.from("cash_closings").select("id, date, received_cents, expenses_paid_cents, balance_cents").order("date", { ascending: false }).limit(30),
  ])
  const closing = closingRes.data
  const txs = txRes.data ?? []
  const methodName = new Map((methodsRes.data ?? []).map((m) => [m.id, m.name]))
  const unpaid = (unpaidRes.data ?? []).filter((a) => (a.payments ?? []).length === 0)

  // Conferência ao vivo (mesma regra do fechamento no banco); se fechado, mostra o registro gravado.
  const live = new Map<string, { in: number; out: number }>()
  for (const t of txs) {
    const k = (t.payment_method_id && methodName.get(t.payment_method_id)) || "Não informado"
    const r = live.get(k) ?? { in: 0, out: 0 }
    if (t.type === "receita") r.in += t.amount_cents
    else r.out += t.amount_cents
    live.set(k, r)
  }
  const byMethod = closing
    ? (closing.by_method as ByMethod).reduce((m, x) => {
        const r = m.get(x.method) ?? { in: 0, out: 0 }
        if (x.type === "receita") r.in += x.total_cents
        else r.out += x.total_cents
        return m.set(x.method, r)
      }, new Map<string, { in: number; out: number }>())
    : live
  const received = closing ? closing.received_cents : txs.filter((t) => t.type === "receita").reduce((a, t) => a + t.amount_cents, 0)
  const spent = closing ? closing.expenses_paid_cents : txs.filter((t) => t.type === "despesa").reduce((a, t) => a + t.amount_cents, 0)
  const history = historyRes.data ?? []

  return (
    <>
      <PageHeader
        title="Caixa"
        description="Confira os valores do dia e feche o caixa. Dia fechado não aceita alterações nos lançamentos pagos nele."
        actions={closing ? <ReopenDayButton id={closing.id} /> : <CloseDayButton date={day} label={label} />}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button asChild size="icon" variant="outline" aria-label="Dia anterior"><Link href={`/admin/caixa?data=${addDaysISO(day, -1)}`}><ChevronLeft /></Link></Button>
        <form className="flex gap-2">
          <Input type="date" name="data" defaultValue={day} max={today} className="w-auto" aria-label="Dia" />
          <Button type="submit" variant="outline">Ir</Button>
        </form>
        {day < today && <Button asChild size="icon" variant="outline" aria-label="Próximo dia"><Link href={`/admin/caixa?data=${addDaysISO(day, 1)}`}><ChevronRight /></Link></Button>}
        <span className="ml-1 text-sm text-muted-foreground capitalize">{fmt(localToISO(day, "12:00"), "EEEE")}</span>
        {closing ? <Pill tone="success"><Lock className="mr-1 size-3" /> Fechado em {fmt(closing.closed_at, "dd/MM HH:mm")}</Pill> : <Pill tone="warning">Aberto</Pill>}
      </div>

      {!closing && unpaid.length > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          <div>
            <p className="font-medium">{unpaid.length} atendimento(s) concluído(s) sem pagamento registrado</p>
            <p className="text-muted-foreground">{unpaid.map((a) => `${fmt(a.starts_at, "HH:mm")} ${a.customer?.full_name ?? ""} (${money(a.price_cents)})`).join(" · ")}</p>
            <Link href={`/admin/agenda?data=${day}`} className="text-gold-light underline-offset-4 hover:underline">Registrar na agenda</Link>
          </div>
        </div>
      )}

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Entradas" value={money(received)} tone="gold" />
        <Stat label="Saídas" value={money(spent)} />
        <Stat label="Saldo do dia" value={money(received - spent)} tone={received - spent < 0 ? "danger" : "success"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid content-start gap-6">
          <Panel title="Por forma de pagamento" description={closing ? "Valores gravados no fechamento." : "Conferência ao vivo."}>
            {byMethod.size === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum valor pago neste dia.</p>
            ) : (
              <table className="w-full text-sm tabular-nums">
                <thead className="text-xs text-muted-foreground"><tr><th className="pb-2 text-left font-medium">Forma</th><th className="pb-2 text-right font-medium">Entradas</th><th className="pb-2 text-right font-medium">Saídas</th><th className="pb-2 text-right font-medium">Saldo</th></tr></thead>
                <tbody>
                  {[...byMethod.entries()].map(([m, r]) => (
                    <tr key={m} className="border-t border-border"><td className="py-2">{m}</td><td className="py-2 text-right text-success">{money(r.in)}</td><td className="py-2 text-right">{money(r.out)}</td><td className="py-2 text-right font-medium">{money(r.in - r.out)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            {closing?.notes && <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">Obs.: {closing.notes}</p>}
          </Panel>
          <Panel title="Lançamentos pagos no dia" description={closing && txs.length > 0 && received !== txs.filter((t) => t.type === "receita").reduce((a, t) => a + t.amount_cents, 0) ? "Atenção: diferente do valor gravado no fechamento." : undefined}>
            {txs.length === 0 ? (
              <EmptyState icon={Lock} title="Sem lançamentos" className="py-6" />
            ) : (
              <ul className="divide-y divide-border text-sm">
                {txs.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <span className="w-12 text-xs text-muted-foreground tabular-nums">{t.paid_at ? fmt(t.paid_at, "HH:mm") : ""}</span>
                    <span className="min-w-0 flex-1 truncate">{t.description}</span>
                    <span className="hidden text-xs text-muted-foreground sm:block">{(t.payment_method_id && methodName.get(t.payment_method_id)) || "—"}</span>
                    <span className={t.type === "receita" ? "text-success tabular-nums" : "tabular-nums"}>{t.type === "receita" ? "+" : "−"} {money(t.amount_cents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Fechamentos recentes">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum caixa fechado ainda.</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {history.map((h) => (
                <li key={h.id}>
                  <Link href={`/admin/caixa?data=${h.date}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-accent">
                    <span>{fmt(localToISO(h.date, "12:00"), "EEE dd/MM")}</span>
                    <span className="tabular-nums">{money(h.balance_cents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
