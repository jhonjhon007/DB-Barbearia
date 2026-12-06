"use client"

import * as React from "react"
import Link from "next/link"
import {
  Ban,
  CalendarClock,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  MoreVertical,
  NotebookPen,
  Plus,
  Receipt,
  Search,
  UserRound,
  UserX,
  X,
} from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { StatusBadge } from "@/components/admin/status"
import { useCustomerSearch } from "@/components/admin/use-customer-search"
import { durationLabel, fmt, formatPhone, localDateISO, money, whatsappLink } from "@/lib/format"
import type { AppointmentItem, Option, ServiceOption } from "@/lib/queries/appointments"
import {
  addPayment,
  adminSlots,
  createAppointment,
  deletePayment,
  reschedule,
  saveNotes,
  setStatus,
} from "@/app/admin/(painel)/agendamentos/actions"

/* ---------------- Seleção de horário ---------------- */

function SlotPicker({ serviceId, defaultDate, defaultTime }: { serviceId: string; defaultDate?: string; defaultTime?: string }) {
  const [day, setDay] = React.useState(defaultDate ?? localDateISO())
  const [time, setTime] = React.useState(defaultTime ?? "")
  const key = serviceId && day ? `${serviceId}|${day}` : ""
  const [res, setRes] = React.useState<{ key: string; slots: string[] }>({ key: "", slots: [] })

  React.useEffect(() => {
    if (!key) return
    let alive = true
    adminSlots(serviceId, day).then((r) => alive && setRes({ key, slots: r.map((iso) => fmt(iso, "HH:mm")) }))
    return () => {
      alive = false
    }
  }, [key, serviceId, day])
  const loading = !!key && res.key !== key
  const slots = key && res.key === key ? res.slots : null

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" name="date" required>
          <Input id="date" name="date" type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
        </Field>
        <Field label="Horário" name="time" required hint="Livre, ou escolha abaixo.">
          <Input id="time" name="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </Field>
      </div>
      {serviceId && (
        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs text-muted-foreground">Horários livres pelas regras de funcionamento</p>
          {loading ? (
            <Loader2 className="size-4 animate-spin text-gold" />
          ) : slots && slots.length ? (
            <div className="flex flex-wrap gap-1.5">
              {slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTime(s)}
                  className={cn("h-8 rounded-md border px-2.5 text-sm tabular-nums", time === s ? "border-gold bg-gold/15 text-gold-light" : "border-border hover:border-gold/50")}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nenhum horário livre nesta data (fechado, bloqueado ou agenda cheia). Você ainda pode informar um horário manualmente — conflitos são bloqueados.</p>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------------- Cliente: buscar ou cadastrar ---------------- */

function CustomerPicker({ errors, preset }: { errors?: Record<string, string>; preset?: { id: string; full_name: string; phone: string } }) {
  const [q, setQ] = React.useState("")
  const [selected, setSelected] = React.useState(preset ?? null)
  const [isNew, setIsNew] = React.useState(false)
  const results = useCustomerSearch(q)

  if (selected)
    return (
      <Field label="Cliente">
        <input type="hidden" name="customer_id" value={selected.id} />
        <div className="flex items-center gap-2 rounded-lg border border-gold/40 bg-gold/5 px-3 py-2 text-sm">
          <UserRound className="size-4 text-gold" />
          <span className="flex-1">{selected.full_name} <span className="text-muted-foreground">· {formatPhone(selected.phone)}</span></span>
          {!preset && (
            <button type="button" onClick={() => setSelected(null)} aria-label="Trocar cliente" className="text-muted-foreground hover:text-foreground">
              <X className="size-4" />
            </button>
          )}
        </div>
      </Field>
    )

  if (isNew)
    return (
      <div className="grid gap-3 rounded-lg border border-border p-3">
        <input type="hidden" name="customer_id" value="" />
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Novo cliente</p>
          <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => setIsNew(false)}>Buscar existente</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome" name="new_name" error={errors?.new_name} required>
            <Input id="new_name" name="new_name" maxLength={100} autoComplete="off" />
          </Field>
          <Field label="Telefone" name="new_phone" error={errors?.new_phone} required>
            <Input id="new_phone" name="new_phone" inputMode="tel" placeholder="(13) 99999-9999" />
          </Field>
        </div>
      </div>
    )

  return (
    <Field label="Cliente" error={errors?.customer_id}>
      <input type="hidden" name="customer_id" value="" />
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou telefone" className="pl-9" autoComplete="off" />
      </div>
      {results.length > 0 && (
        <ul className="grid max-h-48 overflow-y-auto rounded-lg border border-border">
          {results.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => setSelected(r)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-accent">
                <span>{r.full_name}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{formatPhone(r.phone)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" variant="link" className="h-auto justify-start p-0 text-sm" onClick={() => setIsNew(true)}>
        <Plus className="size-3.5" /> Cadastrar novo cliente
      </Button>
    </Field>
  )
}

/* ---------------- Novo agendamento ---------------- */

export function NewAppointmentDialog({
  services,
  defaultDate,
  customer,
  trigger,
}: {
  services: ServiceOption[]
  defaultDate?: string
  customer?: { id: string; full_name: string; phone: string }
  trigger?: React.ReactNode
}) {
  const active = services.filter((s) => s.active)
  return (
    <FormDialog
      trigger={trigger ?? <Button><Plus /> Novo agendamento</Button>}
      title="Novo agendamento"
      description="Agendamento feito pelo painel (telefone, WhatsApp ou presencial)."
      action={createAppointment}
      submitLabel="Agendar"
      wide
    >
      {(s) => <NewAppointmentFields services={active} errors={s.fieldErrors} defaultDate={defaultDate} customer={customer} />}
    </FormDialog>
  )
}

function NewAppointmentFields({
  services,
  errors,
  defaultDate,
  customer,
}: {
  services: ServiceOption[]
  errors?: Record<string, string>
  defaultDate?: string
  customer?: { id: string; full_name: string; phone: string }
}) {
  const [serviceId, setServiceId] = React.useState("")
  const svc = services.find((s) => s.id === serviceId)
  if (services.length === 0)
    return <p className="text-sm text-muted-foreground">Cadastre ao menos um serviço ativo em <Link href="/admin/servicos" className="text-gold underline">Serviços</Link>.</p>
  return (
    <>
      <CustomerPicker errors={errors} preset={customer} />
      <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
        <Field label="Serviço" name="service_id" error={errors?.service_id} required>
          <NativeSelect id="service_id" name="service_id" value={serviceId} onChange={(e) => setServiceId(e.target.value)} required>
            <option value="">Selecione…</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name} · {money(s.price_cents)} · {durationLabel(s.duration_minutes)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Duração (min)" name="duration" hint={svc ? `Padrão: ${svc.duration_minutes}` : undefined}>
          <Input id="duration" name="duration" type="number" min={5} max={480} step={5} placeholder={svc ? String(svc.duration_minutes) : ""} />
        </Field>
      </div>
      <SlotPicker serviceId={serviceId} defaultDate={defaultDate} />
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
        <Field label="Status" name="status">
          <NativeSelect id="status" name="status" defaultValue="confirmado">
            <option value="confirmado">Confirmado</option>
            <option value="pendente">Pendente</option>
          </NativeSelect>
        </Field>
        <Field label="Observações" name="notes">
          <Input id="notes" name="notes" maxLength={1000} />
        </Field>
      </div>
    </>
  )
}

/* ---------------- Cartão de agendamento ---------------- */

export function AppointmentCard({
  a,
  methods,
  showDate,
}: {
  a: AppointmentItem
  methods: Option[]
  showDate?: boolean
}) {
  const paid = a.payments.reduce((t, p) => t + p.amount_cents, 0)
  const open = a.status === "pendente" || a.status === "confirmado"
  const wa = whatsappLink(a.customer?.phone, `Olá, ${a.customer?.full_name?.split(" ")[0] ?? ""}! Sobre seu horário na DB Barbearia em ${fmt(a.starts_at, "dd/MM 'às' HH:mm")}.`)
  const ref = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const click = (k: string) => setTimeout(() => ref.current[k]?.click(), 0)

  return (
    <div className={cn("flex min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:p-4", !open && a.status !== "concluido" && "opacity-70")}>
      <div className="w-14 shrink-0 text-center">
        {showDate && <p className="text-xs text-muted-foreground uppercase">{fmt(a.starts_at, "EEE dd/MM")}</p>}
        <p className="font-heading text-lg font-semibold tabular-nums">{fmt(a.starts_at, "HH:mm")}</p>
        <p className="text-xs text-muted-foreground tabular-nums">{fmt(a.ends_at, "HH:mm")}</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {a.customer ? (
            <Link href={`/admin/clientes/${a.customer.id}`} className="-my-2.5 max-w-full min-w-0 truncate py-2.5 font-medium hover:text-gold">{a.customer.full_name}</Link>
          ) : (
            <span className="font-medium">Cliente removido</span>
          )}
          <StatusBadge status={a.status} />
          {a.source === "online" && <span className="text-xs text-gold">● online</span>}
        </div>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {a.service_name} · {money(a.price_cents)}
          {paid > 0 && <span className="text-success"> · pago {money(paid)}</span>}
        </p>
        {a.customer?.phone && <p className="text-xs text-muted-foreground tabular-nums">{formatPhone(a.customer.phone)}</p>}
        {a.notes && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/90">📝 {a.notes}</p>}
        {a.status === "cancelado" && a.cancel_reason && <p className="mt-1 text-xs text-muted-foreground">Motivo: {a.cancel_reason}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Ações do agendamento"><MoreVertical /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {a.status === "pendente" && <DropdownMenuItem onSelect={() => click("confirm")}><Check /> Confirmar</DropdownMenuItem>}
            {open && <DropdownMenuItem onSelect={() => click("complete")}><CheckCheck /> Concluir atendimento</DropdownMenuItem>}
            {a.status !== "cancelado" && a.status !== "nao_compareceu" && <DropdownMenuItem onSelect={() => click("pay")}><Receipt /> Registrar pagamento</DropdownMenuItem>}
            {open && <DropdownMenuItem onSelect={() => click("resched")}><CalendarClock /> Remarcar</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => click("notes")}><NotebookPen /> Observações</DropdownMenuItem>
            {wa && (
              <DropdownMenuItem asChild>
                <a href={wa} target="_blank" rel="noopener"><MessageCircle /> Chamar no WhatsApp</a>
              </DropdownMenuItem>
            )}
            {(open || a.status === "concluido") && <DropdownMenuSeparator />}
            {open && <DropdownMenuItem onSelect={() => click("noshow")}><UserX /> Não compareceu</DropdownMenuItem>}
            {open && <DropdownMenuItem variant="destructive" onSelect={() => click("cancel")}><Ban /> Cancelar</DropdownMenuItem>}
            {(a.status === "cancelado" || a.status === "nao_compareceu" || a.status === "concluido") && (
              <DropdownMenuItem onSelect={() => click("reopen")}><CalendarClock /> Reabrir (pendente)</DropdownMenuItem>
            )}
            {a.payments.length > 0 && <DropdownMenuSeparator />}
            {a.payments.map((p) => (
              <DropdownMenuItem key={p.id} onSelect={() => click(`refund-${p.id}`)}><X /> Estornar {money(p.amount_cents)}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Diálogos acionados pelo menu (gatilhos ocultos) */}
      <div className="hidden">
        <ConfirmAction trigger={<button ref={(el) => { ref.current.confirm = el }} />} title="Confirmar agendamento?" action={setStatus} fields={{ id: a.id, status: "confirmado" }} />
        <ConfirmAction
          trigger={<button ref={(el) => { ref.current.complete = el }} />}
          title="Concluir atendimento?"
          description={paid === 0 ? "Ainda não há pagamento registrado. Você pode registrar depois em “Registrar pagamento”." : undefined}
          action={setStatus}
          fields={{ id: a.id, status: "concluido" }}
          confirmLabel="Concluir"
        />
        <ConfirmAction trigger={<button ref={(el) => { ref.current.noshow = el }} />} title="Registrar que o cliente não compareceu?" action={setStatus} fields={{ id: a.id, status: "nao_compareceu" }} confirmLabel="Registrar" destructive />
        <ConfirmAction trigger={<button ref={(el) => { ref.current.reopen = el }} />} title="Reabrir como pendente?" description="Se o horário já estiver ocupado por outro agendamento, a reabertura será bloqueada." action={setStatus} fields={{ id: a.id, status: "pendente" }} confirmLabel="Reabrir" />
        <ConfirmAction trigger={<button ref={(el) => { ref.current.cancel = el }} />} title="Cancelar este agendamento?" description="O horário volta a ficar disponível." action={setStatus} fields={{ id: a.id, status: "cancelado" }} confirmLabel="Cancelar agendamento" destructive>
          <Field label="Motivo (opcional)" name="cancel_reason">
            <Input id="cancel_reason" name="cancel_reason" maxLength={300} />
          </Field>
        </ConfirmAction>
        {a.payments.map((p) => (
          <ConfirmAction
            key={p.id}
            trigger={<button ref={(el) => { ref.current[`refund-${p.id}`] = el }} />}
            title={`Estornar pagamento de ${money(p.amount_cents)}?`}
            description="A receita correspondente é cancelada no financeiro (fica no histórico). Bloqueado se o caixa do dia já foi fechado."
            action={deletePayment}
            fields={{ id: p.id }}
            confirmLabel="Estornar"
            destructive
          />
        ))}
        <FormDialog trigger={<button ref={(el) => { ref.current.pay = el }} />} title="Registrar pagamento" description={`${a.service_name} · ${money(a.price_cents)}`} action={addPayment} submitLabel="Registrar">
          {(s) => (
            <>
              <input type="hidden" name="appointment_id" value={a.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Valor recebido (R$)" name="amount" error={s.fieldErrors?.amount} required>
                  <Input id="amount" name="amount" inputMode="decimal" defaultValue={((Math.max(a.price_cents - paid, 0)) / 100).toFixed(2).replace(".", ",")} required />
                </Field>
                <Field label="Data" name="date" required>
                  <Input id="date" name="date" type="date" defaultValue={localDateISO()} max={localDateISO()} required />
                </Field>
              </div>
              <Field label="Forma de pagamento" name="payment_method_id" error={s.fieldErrors?.payment_method_id} required>
                <NativeSelect id="payment_method_id" name="payment_method_id" defaultValue="" required>
                  <option value="">Selecione…</option>
                  {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </NativeSelect>
              </Field>
              {open && (
                <label className="flex items-center gap-2.5 text-sm">
                  <input type="checkbox" name="complete" defaultChecked className="size-4 accent-[#C6A15B]" />
                  Marcar atendimento como concluído
                </label>
              )}
            </>
          )}
        </FormDialog>
        <FormDialog trigger={<button ref={(el) => { ref.current.resched = el }} />} title="Remarcar" description={`${a.customer?.full_name ?? ""} · ${a.service_name}`} action={reschedule} submitLabel="Remarcar">
          {() => (
            <>
              <input type="hidden" name="id" value={a.id} />
              <SlotPicker serviceId={a.service_id} defaultDate={localDateISO(a.starts_at)} defaultTime={fmt(a.starts_at, "HH:mm")} />
            </>
          )}
        </FormDialog>
        <FormDialog trigger={<button ref={(el) => { ref.current.notes = el }} />} title="Observações" action={saveNotes}>
          {() => (
            <>
              <input type="hidden" name="id" value={a.id} />
              <Textarea name="notes" defaultValue={a.notes ?? ""} maxLength={1000} className="min-h-28" />
            </>
          )}
        </FormDialog>
      </div>
    </div>
  )
}

export function durationText(a: AppointmentItem) {
  return durationLabel(Math.round((new Date(a.ends_at).getTime() - new Date(a.starts_at).getTime()) / 60000))
}
