import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, CalendarPlus, MessageCircle, ShieldOff, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { AppointmentCard, NewAppointmentDialog } from "@/components/admin/appointments"
import { EmptyState, Panel, Stat } from "@/components/admin/status"
import { ConfirmAction } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { APPT_SELECT, type AppointmentItem } from "@/lib/queries/appointments"
import { loadOptions } from "@/lib/queries/common"
import { fmt, formatPhone, money, whatsappLink } from "@/lib/format"
import { anonymizeCustomer, deleteCustomer } from "../actions"
import { EditCustomerButton, MergeDialog } from "../ui"

export const metadata: Metadata = { title: "Cliente" }

type Stats = { visits: number; first_visit: string | null; last_visit: string | null; canceled: number; no_show: number; total_spent_cents: number; top_services: { name: string; total: number }[]; avg_days_between: number | null }

export default async function ClientePage({ params }: PageProps<"/admin/clientes/[id]">) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: c }, stats, appts, opts] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("customer_stats", { p_customer_id: id }),
    supabase.from("appointments").select(APPT_SELECT).eq("customer_id", id).order("starts_at", { ascending: false }).limit(100),
    loadOptions(),
  ])
  if (!c) notFound()
  const s = (stats.data ?? {}) as Partial<Stats>
  const list = (appts.data ?? []) as unknown as AppointmentItem[]
  const wa = c.anonymized_at ? null : whatsappLink(c.phone)

  return (
    <>
      <Link href="/admin/clientes" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Clientes</Link>
      <PageHeader
        title={c.full_name}
        description={c.anonymized_at ? "Dados pessoais removidos a pedido (LGPD)." : `${formatPhone(c.phone)}${c.email ? ` · ${c.email}` : ""} · cliente desde ${fmt(c.created_at, "dd/MM/yyyy")}`}
        actions={
          !c.anonymized_at && (
            <>
              {wa && <Button asChild variant="outline"><a href={wa} target="_blank" rel="noopener"><MessageCircle /> WhatsApp</a></Button>}
              <NewAppointmentDialog services={opts.services} customer={{ id: c.id, full_name: c.full_name, phone: c.phone }} trigger={<Button><CalendarPlus /> Agendar</Button>} />
              <EditCustomerButton c={c} />
            </>
          )
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Atendimentos concluídos" value={s.visits ?? 0} />
        <Stat label="Total pago" value={money(s.total_spent_cents)} tone="gold" />
        <Stat label="Última visita" value={s.last_visit ? fmt(s.last_visit, "dd/MM/yy") : "—"} hint={s.avg_days_between ? `retorna a cada ~${s.avg_days_between} dias` : undefined} />
        <Stat label="Cancelou / faltou" value={`${s.canceled ?? 0} / ${s.no_show ?? 0}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title="Histórico" description={`${list.length} agendamento(s)`}>
          {list.length === 0 ? <EmptyState icon={CalendarPlus} title="Sem agendamentos" className="py-8" /> : <div className="grid gap-2">{list.map((a) => <AppointmentCard key={a.id} a={a} methods={opts.methods} showDate />)}</div>}
        </Panel>
        <div className="grid content-start gap-6">
          <Panel title="Observações">
            <p className="text-sm break-words whitespace-pre-wrap text-muted-foreground">{c.notes || "Nenhuma observação."}</p>
          </Panel>
          {(s.top_services ?? []).length > 0 && (
            <Panel title="Serviços preferidos">
              <ul className="grid gap-1.5 text-sm">
                {(s.top_services ?? []).map((t) => <li key={t.name} className="flex justify-between"><span>{t.name}</span><span className="text-muted-foreground">{t.total}×</span></li>)}
              </ul>
            </Panel>
          )}
          {!c.anonymized_at && (
            <Panel title="Gestão do cadastro">
              <div className="grid gap-2">
                <MergeDialog keep={c} />
                <ConfirmAction
                  trigger={<Button variant="outline"><ShieldOff /> Anonimizar (LGPD)</Button>}
                  title="Remover os dados pessoais deste cliente?"
                  description="Nome, telefone, e-mail e observações serão apagados de forma irreversível. Os números (atendimentos e valores) continuam nos relatórios."
                  action={anonymizeCustomer}
                  fields={{ id: c.id }}
                  confirmLabel="Anonimizar"
                  destructive
                />
                <ConfirmAction
                  trigger={<Button variant="ghost" className="text-destructive"><Trash2 /> Excluir cadastro</Button>}
                  title="Excluir este cadastro?"
                  description="Só é possível excluir clientes sem histórico de agendamentos."
                  action={deleteCustomer}
                  fields={{ id: c.id }}
                  confirmLabel="Excluir"
                  destructive
                />
              </div>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
