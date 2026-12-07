import type { Metadata } from "next"
import Link from "next/link"
import { KeyRound } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Panel, Pill } from "@/components/admin/status"
import { BookingToggle } from "@/components/admin/booking-toggle"
import { Button } from "@/components/ui/button"
import { getOwner } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"
import { parseReadiness } from "@/lib/readiness"
import { AccountForm, BookingPrefsForm, DemoContentPanel, PaymentMethodsPanel, ProfessionalsPanel } from "./ui"

export const metadata: Metadata = { title: "Preferências" }

const INTEGRATIONS = [
  { name: "WhatsApp (link de contato)", status: "ativo", note: "Botões abrem conversa no WhatsApp com o número cadastrado em Site e conteúdo." },
  { name: "Google Maps (mapa no site)", status: "ativo", note: "Mapa incorporado a partir do endereço, sem chave de API." },
  { name: "Lembretes automáticos por WhatsApp", status: "pendente", note: "Requer conta WhatsApp Business API (Meta) e aprovação de modelos de mensagem. Não ativado." },
  { name: "E-mail de confirmação ao cliente", status: "pendente", note: "Requer provedor de e-mail (ex.: Resend) com domínio verificado. Não ativado." },
  { name: "Google Agenda", status: "pendente", note: "Requer projeto no Google Cloud e autorização OAuth do proprietário. Não ativado." },
  { name: "Pagamento online (Pix/cartão)", status: "pendente", note: "Requer conta em gateway (ex.: Mercado Pago) e contrato. Hoje o pagamento é registrado no painel." },
]

export default async function ConfiguracoesPage() {
  const supabase = await createClient()
  const owner = await getOwner()
  const [settings, readiness, professionals, methods] = await Promise.all([
    supabase.from("barbershop_settings").select("*").eq("id", 1).single(),
    supabase.rpc("booking_readiness"),
    supabase.from("professionals").select("*").order("sort_order").order("created_at"),
    supabase.from("payment_methods").select("*").order("sort_order").order("name"),
  ])
  return (
    <>
      <PageHeader title="Preferências" description="Regras do agendamento online, profissional, pagamentos e conta." />
      <div className="grid gap-6">
        {settings.data?.demo_mode && (
          <Panel title="Conteúdo de demonstração" actions={<Pill tone="warning">Ativo</Pill>}>
            <DemoContentPanel />
          </Panel>
        )}
        <div id="agendamento" className="grid scroll-mt-20 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Panel title="Regras do agendamento" description="Usadas pelo site para calcular os horários disponíveis.">
            {settings.data && <BookingPrefsForm s={settings.data} />}
          </Panel>
          <Panel title="Status no site">
            <BookingToggle readiness={parseReadiness(readiness.data)} />
          </Panel>
        </div>
        <div id="profissional" className="scroll-mt-20">
          <Panel title="Profissional" description="Quem realiza os atendimentos.">
            <ProfessionalsPanel items={professionals.data ?? []} />
          </Panel>
        </div>
        <Panel title="Formas de pagamento" description="Usadas no registro de pagamentos, vendas e despesas.">
          <PaymentMethodsPanel items={methods.data ?? []} />
        </Panel>
        <Panel title="Sua conta" actions={<Button asChild variant="outline" size="sm"><Link href="/admin/definir-senha"><KeyRound /> Alterar senha</Link></Button>}>
          <AccountForm fullName={owner?.fullName ?? null} email={owner?.email ?? null} />
        </Panel>
        <Panel title="Integrações" description="Somente o que está marcado como ativo funciona hoje. Nada aqui é simulado.">
          <ul className="grid gap-3">
            {INTEGRATIONS.map((i) => (
              <li key={i.name} className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm font-medium sm:w-72">{i.name}</span>
                <span className="text-xs text-muted-foreground sm:flex-1">{i.note}</span>
                {i.status === "ativo" ? <Pill tone="success">Ativo</Pill> : <Pill>Requer configuração</Pill>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}
