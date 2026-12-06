import type { Metadata } from "next"
import { PageHeader } from "@/components/admin/shell"
import { Panel } from "@/components/admin/status"
import { createClient } from "@/lib/supabase/server"
import { localDateISO } from "@/lib/format"
import { BlocksPanel, BreaksPanel, ExceptionsPanel, WeekForm } from "./ui"

export const metadata: Metadata = { title: "Horários e bloqueios" }

export default async function HorariosPage() {
  const supabase = await createClient()
  const today = localDateISO()
  const [hours, breaks, exceptions, blocks] = await Promise.all([
    supabase.from("business_hours").select("*").order("weekday"),
    supabase.from("business_hour_breaks").select("*").order("starts_at"),
    supabase.from("schedule_exceptions").select("*").gte("date", today).order("date"),
    supabase.from("blocked_times").select("*").gte("ends_at", new Date().toISOString()).order("starts_at"),
  ])
  return (
    <>
      <PageHeader title="Horários e bloqueios" description="Defina quando a barbearia atende. O agendamento online usa exatamente estas regras." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Funcionamento semanal" description="Marque os dias de atendimento e o horário de cada um.">
          <WeekForm hours={hours.data ?? []} />
        </Panel>
        <div className="grid content-start gap-6">
          <BreaksPanel breaks={breaks.data ?? []} />
          <ExceptionsPanel items={exceptions.data ?? []} />
        </div>
      </div>
      <div className="mt-6">
        <BlocksPanel items={blocks.data ?? []} />
      </div>
    </>
  )
}
