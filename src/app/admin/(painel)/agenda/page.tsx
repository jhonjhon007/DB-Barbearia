import type { Metadata } from "next"
import { EmptyState } from "@/components/admin/status"
import Link from "next/link"
import { CalendarDays, ChevronLeft, ChevronRight, Lock } from "lucide-react"
import { cn } from "cn"
import { PageHeader } from "@/components/admin/shell"
import { AppointmentCard, NewAppointmentDialog } from "@/components/admin/appointments"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { APPT_SELECT, type AppointmentItem } from "@/lib/queries/appointments"
import { loadOptions } from "@/lib/queries/common"
import { WEEKDAYS, WEEKDAYS_SHORT, addDaysISO, fmt, hhmm, localDateISO, localToISO, weekdayOf } from "@/lib/format"

export const metadata: Metadata = { title: "Agenda" }

type View = "dia" | "semana" | "mes"

function monthStart(d: string) {
  return `${d.slice(0, 7)}-01`
}
function monthEnd(d: string) {
  const [y, m] = d.split("-").map(Number)
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
}

export default async function AgendaPage({ searchParams }: PageProps<"/admin/agenda">) {
  const sp = await searchParams
  const today = localDateISO()
  const day = typeof sp.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : today
  const view: View = sp.vista === "semana" || sp.vista === "mes" ? sp.vista : "dia"

  let from = day
  let to = day
  if (view === "semana") {
    from = addDaysISO(day, -((weekdayOf(day) + 6) % 7)) // segunda-feira
    to = addDaysISO(from, 6)
  } else if (view === "mes") {
    from = monthStart(day)
    to = monthEnd(day)
  }
  const step = view === "dia" ? 1 : view === "semana" ? 7 : 0
  const prev = view === "mes" ? addDaysISO(monthStart(day), -1) : addDaysISO(day, -step)
  const next = view === "mes" ? addDaysISO(monthEnd(day), 1) : addDaysISO(day, step)

  const supabase = await createClient()
  const [{ data }, blocks, hours, exc, opts] = await Promise.all([
    supabase
      .from("appointments")
      .select(APPT_SELECT)
      .gte("starts_at", localToISO(from, "00:00"))
      .lt("starts_at", localToISO(addDaysISO(to, 1), "00:00"))
      .order("starts_at"),
    supabase.from("blocked_times").select("*").lt("starts_at", localToISO(addDaysISO(to, 1), "00:00")).gt("ends_at", localToISO(from, "00:00")).order("starts_at"),
    supabase.from("business_hours").select("*"),
    supabase.from("schedule_exceptions").select("*").gte("date", from).lte("date", to),
    loadOptions(),
  ])
  const appts = (data ?? []) as unknown as AppointmentItem[]
  const byDay = new Map<string, AppointmentItem[]>()
  for (const a of appts) {
    const k = localDateISO(a.starts_at)
    byDay.set(k, [...(byDay.get(k) ?? []), a])
  }
  const hoursBy = new Map((hours.data ?? []).map((h) => [h.weekday, h]))
  const excBy = new Map((exc.data ?? []).map((e) => [e.date, e]))
  function dayInfo(d: string) {
    const e = excBy.get(d)
    if (e) return e.kind === "fechado" ? `Fechado${e.label ? ` · ${e.label}` : ""}` : `${hhmm(e.opens_at)}–${hhmm(e.closes_at)}${e.label ? ` · ${e.label}` : ""}`
    const h = hoursBy.get(weekdayOf(d))
    return h?.is_open ? `${hhmm(h.opens_at)}–${hhmm(h.closes_at)}` : "Fechado"
  }
  const active = (list: AppointmentItem[]) => list.filter((a) => a.status !== "cancelado").length

  const title =
    view === "dia"
      ? fmt(`${day}T12:00:00Z`, "EEEE, d 'de' MMMM")
      : view === "semana"
        ? `${fmt(`${from}T12:00:00Z`, "d MMM")} – ${fmt(`${to}T12:00:00Z`, "d MMM yyyy")}`
        : fmt(`${day}T12:00:00Z`, "MMMM 'de' yyyy")
  const href = (d: string, v: View = view) => `/admin/agenda?data=${d}&vista=${v}`

  return (
    <>
      <PageHeader title="Agenda" actions={<NewAppointmentDialog services={opts.services} defaultDate={day} />} />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="icon" aria-label="Anterior"><Link href={href(prev)}><ChevronLeft /></Link></Button>
          <Button asChild variant="outline" size="icon" aria-label="Próximo"><Link href={href(next)}><ChevronRight /></Link></Button>
          <Button asChild variant="ghost"><Link href={href(today)}>Hoje</Link></Button>
        </div>
        <h2 className="min-w-0 flex-1 text-base font-medium first-letter:uppercase sm:text-lg">{title}</h2>
        <div className="flex rounded-lg border border-border p-0.5">
          {(["dia", "semana", "mes"] as View[]).map((v) => (
            <Link key={v} href={href(day, v)} className={cn("rounded-md px-3 py-2.5 text-sm sm:py-1.5", view === v ? "bg-gold/15 text-gold-light" : "text-muted-foreground hover:text-foreground")}>
              {v === "dia" ? "Dia" : v === "semana" ? "Semana" : "Mês"}
            </Link>
          ))}
        </div>
      </div>

      {view === "dia" && (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">Funcionamento: {dayInfo(day)} · {active(byDay.get(day) ?? [])} agendamento(s)</p>
          {(blocks.data ?? []).map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
              <Lock className="size-4" /> Bloqueado {fmt(b.starts_at, "HH:mm")}–{fmt(b.ends_at, "HH:mm")} {b.reason && `· ${b.reason}`}
            </div>
          ))}
          {(byDay.get(day) ?? []).length === 0 ? (
            <EmptyState icon={CalendarDays} title="Nenhum agendamento neste dia" description="Os agendamentos do site e os criados aqui aparecem nesta lista." />
          ) : (
            (byDay.get(day) ?? []).map((a) => <AppointmentCard key={a.id} a={a} methods={opts.methods} />)
          )}
        </div>
      )}

      {view === "semana" && (
        <div className="grid gap-4 lg:grid-cols-7 lg:gap-2">
          {Array.from({ length: 7 }, (_, i) => addDaysISO(from, i)).map((d) => {
            const list = byDay.get(d) ?? []
            return (
              <section key={d} className={cn("grid content-start gap-2 rounded-xl border border-border p-2", d === today && "border-gold/50")}>
                <Link href={href(d, "dia")} className="flex items-baseline justify-between px-1 hover:text-gold">
                  <span className="text-sm font-medium">{WEEKDAYS_SHORT[weekdayOf(d)]} {d.slice(8)}/{d.slice(5, 7)}</span>
                  <span className="text-xs text-muted-foreground">{dayInfo(d)}</span>
                </Link>
                {list.length === 0 ? (
                  <p className="px-1 py-2 text-xs text-muted-foreground">—</p>
                ) : (
                  list.map((a) => (
                    <Link key={a.id} href={href(d, "dia")} className={cn("rounded-lg border border-border bg-card px-2 py-1.5 text-xs hover:border-gold/40", a.status === "cancelado" && "opacity-50 line-through")}>
                      <span className="font-semibold tabular-nums">{fmt(a.starts_at, "HH:mm")}</span> {a.customer?.full_name}
                      <span className="block truncate text-muted-foreground">{a.service_name}</span>
                    </Link>
                  ))
                )}
              </section>
            )
          })}
        </div>
      )}

      {view === "mes" && (
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="grid grid-cols-7 border-b border-border bg-surface text-center text-xs text-muted-foreground">
            {[1, 2, 3, 4, 5, 6, 0].map((w) => <div key={w} className="py-2">{WEEKDAYS_SHORT[w]}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: (weekdayOf(from) + 6) % 7 }).map((_, i) => <div key={`e${i}`} className="min-h-16 border-r border-b border-border bg-surface/40 sm:min-h-24" />)}
            {Array.from({ length: Number(to.slice(8)) }, (_, i) => addDaysISO(from, i)).map((d) => {
              const n = active(byDay.get(d) ?? [])
              const closed = dayInfo(d).startsWith("Fechado")
              return (
                <Link key={d} href={href(d, "dia")} className={cn("min-h-16 border-r border-b border-border p-1.5 hover:bg-accent sm:min-h-24 sm:p-2", closed && "bg-surface/60")}>
                  <span className={cn("grid size-6 place-items-center rounded-full text-xs tabular-nums", d === today && "bg-gold text-primary-foreground font-semibold")}>{Number(d.slice(8))}</span>
                  {n > 0 && <span className="mt-1 block text-xs text-gold-light sm:text-xs">{n} <span className="hidden sm:inline">agend.</span></span>}
                  {closed && n === 0 && <span className="mt-1 hidden text-xs text-muted-foreground sm:block">Fechado</span>}
                </Link>
              )
            })}
          </div>
        </div>
      )}
      <p className="sr-only">{WEEKDAYS.join(",")}</p>
    </>
  )
}
