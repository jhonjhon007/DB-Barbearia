"use client"

import Link from "next/link"
import { CheckCircle2, Circle, Globe } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ConfirmAction } from "@/components/admin/ui"
import { Pill } from "@/components/admin/status"
import type { Readiness } from "@/lib/readiness"
import { setBookingEnabled } from "@/app/admin/(painel)/configuracoes/actions"

const LINKS: Record<string, string> = {
  "Cadastrar o profissional": "/admin/configuracoes#profissional",
  "Cadastrar ao menos um serviço ativo": "/admin/servicos",
  "Definir os dias e horários de funcionamento": "/admin/horarios",
  "Definir o intervalo entre horários exibidos": "/admin/configuracoes#agendamento",
  "Definir a antecedência mínima": "/admin/configuracoes#agendamento",
  "Definir até quantos dias à frente é possível agendar": "/admin/configuracoes#agendamento",
}

const ALL = Object.keys(LINKS)

export function BookingToggle({ readiness }: { readiness: Readiness }) {
  const { ready, enabled, active, missing } = readiness
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold">
            <Globe className="size-5" />
          </span>
          <div>
            <p className="font-medium">Agendamento online</p>
            <p className="text-xs text-muted-foreground">
              {active ? "O site está aceitando reservas." : enabled && !ready ? "Ativado, mas pausado: falta configuração." : "Desativado — o site mostra “em breve”."}
            </p>
          </div>
        </div>
        {active ? (
          <Pill tone="success">Ativo</Pill>
        ) : enabled ? (
          <Pill tone="warning">Pausado</Pill>
        ) : (
          <Pill>Desativado</Pill>
        )}
      </div>

      {!ready && (
        <ul className="grid gap-1.5">
          {ALL.map((item) => {
            const pending = missing.includes(item)
            return (
              <li key={item} className="flex items-center gap-2.5 text-sm">
                {pending ? <Circle className="size-4 text-muted-foreground" /> : <CheckCircle2 className="size-4 text-success" />}
                {pending ? (
                  <Link href={LINKS[item]} className="text-foreground underline-offset-4 hover:text-gold hover:underline">{item}</Link>
                ) : (
                  <span className="text-muted-foreground line-through">{item}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div>
        {enabled ? (
          <ConfirmAction
            trigger={<Button variant="outline">Desativar agendamento online</Button>}
            title="Desativar o agendamento online?"
            description="O site deixa de aceitar novas reservas. Os agendamentos já feitos continuam valendo."
            action={setBookingEnabled}
            fields={{ enabled: "false" }}
            confirmLabel="Desativar"
            destructive
          />
        ) : (
          <ConfirmAction
            trigger={<Button disabled={!ready}>Ativar agendamento online</Button>}
            title="Ativar o agendamento online?"
            description="Clientes poderão reservar pelo site usando seus serviços, horários e regras atuais. Revise tudo antes de ativar."
            action={setBookingEnabled}
            fields={{ enabled: "true" }}
            confirmLabel="Ativar"
          />
        )}
        {!ready && !enabled && <p className="mt-2 text-xs text-muted-foreground">Conclua os itens acima para liberar a ativação.</p>}
      </div>
    </div>
  )
}
