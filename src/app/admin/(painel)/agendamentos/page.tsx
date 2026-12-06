import type { Metadata } from "next"
import { EmptyState } from "@/components/admin/status"
import { ClipboardList } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { AppointmentCard, NewAppointmentDialog } from "@/components/admin/appointments"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { createClient } from "@/lib/supabase/server"
import { APPT_SELECT, type AppointmentItem } from "@/lib/queries/appointments"
import { loadOptions } from "@/lib/queries/common"
import { STATUS_LABEL, addDaysISO, localDateISO, localToISO, onlyDigits } from "@/lib/format"

export const metadata: Metadata = { title: "Agendamentos" }

const STATUSES = Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]

export default async function AgendamentosPage({ searchParams }: PageProps<"/admin/agendamentos">) {
  const sp = await searchParams
  const today = localDateISO()
  const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
  const de = isDate(sp.de) ? sp.de : today
  const ate = isDate(sp.ate) ? sp.ate : addDaysISO(today, 30)
  const status = typeof sp.status === "string" && (STATUSES as string[]).includes(sp.status) ? (sp.status as (typeof STATUSES)[number]) : ""
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : ""

  const supabase = await createClient()
  let customerIds: string[] | null = null
  if (q.length >= 2) {
    const digits = onlyDigits(q)
    const cq = supabase.from("customers").select("id").limit(200)
    const { data } = digits.length >= 4 ? await cq.ilike("phone", `%${digits}%`) : await cq.ilike("full_name", `%${q.replace(/[%_]/g, "")}%`)
    customerIds = (data ?? []).map((c) => c.id)
  }
  let query = supabase
    .from("appointments")
    .select(APPT_SELECT)
    .gte("starts_at", localToISO(de, "00:00"))
    .lt("starts_at", localToISO(addDaysISO(ate, 1), "00:00"))
    .order("starts_at")
    .limit(300)
  if (status) query = query.eq("status", status)
  if (customerIds) query = query.in("customer_id", customerIds.length ? customerIds : ["00000000-0000-0000-0000-000000000000"])
  const [{ data }, opts] = await Promise.all([query, loadOptions()])
  const list = (data ?? []) as unknown as AppointmentItem[]

  return (
    <>
      <PageHeader title="Agendamentos" description="Lista com filtros por período, status e cliente." actions={<NewAppointmentDialog services={opts.services} />} />
      <form className="mb-5 grid gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_1fr_1fr_1.5fr_auto] lg:items-end">
        <label className="grid gap-1 text-xs text-muted-foreground">De<Input type="date" name="de" defaultValue={de} /></label>
        <label className="grid gap-1 text-xs text-muted-foreground">Até<Input type="date" name="ate" defaultValue={ate} /></label>
        <label className="grid gap-1 text-xs text-muted-foreground">Status
          <NativeSelect name="status" defaultValue={status}>
            <option value="">Todos</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">Cliente<Input name="q" defaultValue={q} placeholder="Nome ou telefone" /></label>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      <p className="mb-3 text-sm text-muted-foreground">{list.length} resultado(s){list.length === 300 && " (mostrando os 300 primeiros — refine o filtro)"}</p>
      {list.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nenhum agendamento encontrado" description="Ajuste o período ou os filtros." />
      ) : (
        <div className="grid gap-2">{list.map((a) => <AppointmentCard key={a.id} a={a} methods={opts.methods} showDate />)}</div>
      )}
    </>
  )
}
