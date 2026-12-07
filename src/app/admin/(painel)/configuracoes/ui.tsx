"use client"

import { CreditCard, Eraser, Pencil, Plus, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, SubmitButton, useActionFeedback, useToastAction } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { EmptyState, Pill } from "@/components/admin/status"
import { ImageUpload } from "@/components/admin/image-upload"
import type { Tables } from "@/lib/database.types"
import { clearDemoContent, saveAccount, saveBookingPrefs, savePaymentMethod, saveProfessional } from "./actions"

export function BookingPrefsForm({ s }: { s: Tables<"barbershop_settings"> }) {
  const [state, action] = useToastAction(saveBookingPrefs)
  useActionFeedback(state)
  const e = state.fieldErrors ?? {}
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Intervalo entre horários exibidos (min)" name="slot_interval_minutes" error={e.slot_interval_minutes} hint="Ex.: 30 → 09:00, 09:30, 10:00…">
          <Input id="slot_interval_minutes" name="slot_interval_minutes" type="number" min={5} max={240} step={5} defaultValue={s.slot_interval_minutes ?? ""} />
        </Field>
        <Field label="Antecedência mínima (min)" name="min_advance_minutes" error={e.min_advance_minutes} hint="Ex.: 60 = só reserva com 1h de antecedência.">
          <Input id="min_advance_minutes" name="min_advance_minutes" type="number" min={0} max={10080} step={5} defaultValue={s.min_advance_minutes ?? ""} />
        </Field>
        <Field label="Agendar até quantos dias à frente" name="max_advance_days" error={e.max_advance_days}>
          <Input id="max_advance_days" name="max_advance_days" type="number" min={1} max={365} defaultValue={s.max_advance_days ?? ""} />
        </Field>
        <Field label="Intervalo entre atendimentos (min)" name="buffer_minutes" error={e.buffer_minutes} hint="Tempo livre após cada atendimento (limpeza, preparo).">
          <Input id="buffer_minutes" name="buffer_minutes" type="number" min={0} max={240} step={5} defaultValue={s.buffer_minutes} />
        </Field>
        <Field label="Máx. de reservas em aberto por telefone" name="max_open_per_phone" error={e.max_open_per_phone} hint="Vazio = sem limite.">
          <Input id="max_open_per_phone" name="max_open_per_phone" type="number" min={1} max={20} defaultValue={s.max_open_per_phone ?? ""} />
        </Field>
      </div>
      <Field label="Política de cancelamento (exibida no agendamento)" name="cancellation_policy" error={e.cancellation_policy}>
        <Textarea id="cancellation_policy" name="cancellation_policy" maxLength={1000} defaultValue={s.cancellation_policy ?? ""} placeholder="Ex.: Avise com pelo menos 2 horas de antecedência pelo WhatsApp." />
      </Field>
      <div className="flex justify-end">
        <SubmitButton>Salvar preferências</SubmitButton>
      </div>
    </form>
  )
}

function ProfessionalFields({ p, s }: { p?: Tables<"professionals">; s: { fieldErrors?: Record<string, string> } }) {
  return (
    <>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <Field label="Foto">
          <ImageUpload name="photo_path" folder="profissionais" defaultPath={p?.photo_path} aspect="aspect-square" label="Enviar foto" />
        </Field>
        <div className="grid content-start gap-4">
          <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
            <Input id="name" name="name" defaultValue={p?.name} maxLength={80} required />
          </Field>
          <Field label="Apresentação" name="bio" error={s.fieldErrors?.bio} hint="Aparece no site.">
            <Textarea id="bio" name="bio" defaultValue={p?.bio ?? ""} maxLength={600} />
          </Field>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="size-4 accent-[#C6A15B]" />
            Ativo (atende e aparece no site)
          </label>
        </div>
      </div>
    </>
  )
}

export function ProfessionalsPanel({ items }: { items: Tables<"professionals">[] }) {
  if (items.length === 0)
    return (
      <EmptyState
        icon={UserRound}
        title="Profissional não cadastrado"
        description="Cadastre o barbeiro que atende. Nesta fase, o cliente não escolhe profissional."
        action={
          <FormDialog trigger={<Button><Plus /> Cadastrar profissional</Button>} title="Profissional" action={saveProfessional} wide>
            {(s) => <ProfessionalFields s={s} />}
          </FormDialog>
        }
      />
    )
  return (
    <ul className="grid gap-2">
      {items.map((p) => (
        <li key={p.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-medium">{p.name}</p>
              {p.active ? <Pill tone="success">Ativo</Pill> : <Pill>Inativo</Pill>}
            </div>
            {p.bio && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{p.bio}</p>}
          </div>
          <FormDialog trigger={<Button variant="ghost" size="icon" aria-label="Editar"><Pencil /></Button>} title="Editar profissional" action={saveProfessional} wide>
            {(s) => <ProfessionalFields p={p} s={s} />}
          </FormDialog>
        </li>
      ))}
    </ul>
  )
}

function PaymentFields({ m, s }: { m?: Tables<"payment_methods">; s: { fieldErrors?: Record<string, string> } }) {
  return (
    <>
      {m && <input type="hidden" name="id" value={m.id} />}
      <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
        <Input id="name" name="name" defaultValue={m?.name} maxLength={40} required />
      </Field>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="active" defaultChecked={m?.active ?? true} className="size-4 accent-[#C6A15B]" />
        Ativa
      </label>
    </>
  )
}

export function PaymentMethodsPanel({ items }: { items: Tables<"payment_methods">[] }) {
  return (
    <div className="grid gap-3">
      {items.length === 0 ? (
        <EmptyState icon={CreditCard} title="Nenhuma forma de pagamento" className="py-8" />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((m) => (
            <li key={m.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{m.name}</span>
              {!m.active && <Pill>Inativa</Pill>}
              <FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label="Editar"><Pencil /></Button>} title="Forma de pagamento" action={savePaymentMethod}>
                {(s) => <PaymentFields m={m} s={s} />}
              </FormDialog>
            </li>
          ))}
        </ul>
      )}
      <div>
        <FormDialog trigger={<Button variant="outline" size="sm"><Plus /> Nova forma de pagamento</Button>} title="Forma de pagamento" action={savePaymentMethod}>
          {(s) => <PaymentFields s={s} />}
        </FormDialog>
      </div>
    </div>
  )
}

export function AccountForm({ fullName, email }: { fullName: string | null; email: string | null }) {
  const [state, action] = useToastAction(saveAccount)
  useActionFeedback(state)
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Seu nome" name="full_name">
        <Input id="full_name" name="full_name" defaultValue={fullName ?? ""} maxLength={100} />
      </Field>
      <Field label="E-mail de acesso">
        <Input value={email ?? ""} disabled readOnly />
      </Field>
      <SubmitButton variant="outline">Salvar</SubmitButton>
    </form>
  )
}

export function DemoContentPanel() {
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        O site está exibindo <strong className="text-foreground">conteúdo de exemplo</strong> (serviços, preços, profissional, destaques e
        modelos de depoimento) com um aviso para os visitantes. Quando tiver os dados reais, remova o exemplo e cadastre os
        verdadeiros. Horários e regras de agendamento não são apagados: ajuste-os em Horários e logo acima.
      </p>
      <div>
        <ConfirmAction
          trigger={<Button variant="outline"><Eraser /> Remover conteúdo de demonstração</Button>}
          title="Remover o conteúdo de demonstração?"
          description="Serviços, categorias, profissional, destaques e depoimentos de exemplo serão apagados (os que já tiverem agendamentos ficam no histórico, desativados). O agendamento online será desligado até você cadastrar os serviços reais."
          action={clearDemoContent}
          fields={{}}
          confirmLabel="Remover"
          destructive
        />
      </div>
    </div>
  )
}
