"use client"

import * as React from "react"
import { useActionState } from "react"
import { CalendarOff, Coffee, Lock, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Field, SubmitButton, useActionFeedback } from "@/components/form"
import { ConfirmAction, EmptyState, FormDialog } from "@/components/admin/ui"
import { Panel, Pill } from "@/components/admin/status"
import { initialState } from "@/lib/action"
import { WEEKDAYS, WEEKDAYS_SHORT, fmt, hhmm, localDateISO } from "@/lib/format"
import type { Tables } from "@/lib/database.types"
import { addBlock, addBreak, deleteBlock, deleteBreak, deleteException, saveException, saveWeek } from "./actions"

const ORDER = [1, 2, 3, 4, 5, 6, 0]

export function WeekForm({ hours }: { hours: Tables<"business_hours">[] }) {
  const [state, action] = useActionState(saveWeek, initialState)
  useActionFeedback(state)
  const byDay = new Map(hours.map((h) => [h.weekday, h]))
  const [open, setOpen] = React.useState<Record<number, boolean>>(() => Object.fromEntries(hours.map((h) => [h.weekday, h.is_open])))
  return (
    <form action={action} className="grid gap-2">
      {ORDER.map((d) => {
        const h = byDay.get(d)
        const err = state.fieldErrors?.[`day_${d}`]
        return (
          <div key={d} className="grid gap-1">
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background/40 px-3 py-2">
              <label className="flex w-32 items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  name={`open_${d}`}
                  checked={open[d] ?? false}
                  onChange={(e) => setOpen((o) => ({ ...o, [d]: e.target.checked }))}
                  className="size-4 accent-[#C6A15B]"
                />
                {WEEKDAYS[d]}
              </label>
              {open[d] ? (
                <div className="flex flex-1 items-center gap-2">
                  <Input type="time" name={`opens_${d}`} defaultValue={hhmm(h?.opens_at)} aria-label={`Abertura ${WEEKDAYS[d]}`} className="w-[7.5rem]" required />
                  <span className="text-sm text-muted-foreground">até</span>
                  <Input type="time" name={`closes_${d}`} defaultValue={hhmm(h?.closes_at)} aria-label={`Fechamento ${WEEKDAYS[d]}`} className="w-[7.5rem]" required />
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Fechado</span>
              )}
            </div>
            {err && <p className="px-1 text-xs text-destructive">{err}</p>}
          </div>
        )
      })}
      <div className="flex justify-end pt-2">
        <SubmitButton>Salvar horários</SubmitButton>
      </div>
    </form>
  )
}

export function BreaksPanel({ breaks }: { breaks: Tables<"business_hour_breaks">[] }) {
  const grouped = ORDER.map((d) => ({ d, items: breaks.filter((b) => b.weekday === d) })).filter((g) => g.items.length)
  return (
    <Panel
      title="Intervalos e almoço"
      description="Períodos sem atendimento dentro do expediente."
      actions={
        <FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Adicionar</Button>} title="Novo intervalo" action={addBreak}>
          {(s) => (
            <>
              <Field label="Dias" error={s.fieldErrors?.weekdays}>
                <div className="flex flex-wrap gap-2">
                  {ORDER.map((d) => (
                    <label key={d} className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm has-checked:border-gold has-checked:text-gold-light">
                      <input type="checkbox" name="weekdays" value={d} className="sr-only" />
                      {WEEKDAYS_SHORT[d]}
                    </label>
                  ))}
                </div>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Início" name="starts_at" error={s.fieldErrors?.starts_at} required>
                  <Input id="starts_at" name="starts_at" type="time" required />
                </Field>
                <Field label="Fim" name="ends_at" error={s.fieldErrors?.ends_at} required>
                  <Input id="ends_at" name="ends_at" type="time" required />
                </Field>
              </div>
              <Field label="Descrição" name="label">
                <Input id="label" name="label" placeholder="Ex.: Almoço" maxLength={60} />
              </Field>
            </>
          )}
        </FormDialog>
      }
    >
      {grouped.length === 0 ? (
        <EmptyState icon={Coffee} title="Nenhum intervalo" description="Adicione o horário de almoço ou pausas fixas." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {grouped.flatMap((g) =>
            g.items.map((b) => (
              <li key={b.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                <span className="w-10 font-medium">{WEEKDAYS_SHORT[g.d]}</span>
                <span className="tabular-nums">{hhmm(b.starts_at)}–{hhmm(b.ends_at)}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{b.label}</span>
                <ConfirmAction trigger={<Button variant="ghost" size="icon-sm" aria-label="Remover"><Trash2 /></Button>} title="Remover intervalo?" action={deleteBreak} fields={{ id: b.id }} confirmLabel="Remover" destructive />
              </li>
            )),
          )}
        </ul>
      )}
    </Panel>
  )
}

function ExceptionFields({ s, exc }: { s: { fieldErrors?: Record<string, string> }; exc?: Tables<"schedule_exceptions"> }) {
  const [kind, setKind] = React.useState(exc?.kind ?? "fechado")
  return (
    <>
      {exc && <input type="hidden" name="id" value={exc.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Data" name="date" error={s.fieldErrors?.date} required>
          <Input id="date" name="date" type="date" min={localDateISO()} defaultValue={exc?.date} required />
        </Field>
        <Field label="Tipo" name="kind">
          <NativeSelect id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            <option value="fechado">Fechado (folga/feriado)</option>
            <option value="horario_especial">Horário especial</option>
          </NativeSelect>
        </Field>
      </div>
      {kind === "horario_especial" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Abre" name="opens_at" error={s.fieldErrors?.opens_at} required>
            <Input id="opens_at" name="opens_at" type="time" defaultValue={hhmm(exc?.opens_at)} required />
          </Field>
          <Field label="Fecha" name="closes_at" error={s.fieldErrors?.closes_at} required>
            <Input id="closes_at" name="closes_at" type="time" defaultValue={hhmm(exc?.closes_at)} required />
          </Field>
        </div>
      )}
      <Field label="Descrição" name="label" hint="Ex.: Feriado de Natal, Folga, Evento.">
        <Input id="label" name="label" defaultValue={exc?.label ?? ""} maxLength={80} />
      </Field>
    </>
  )
}

export function ExceptionsPanel({ items }: { items: Tables<"schedule_exceptions">[] }) {
  return (
    <Panel
      title="Folgas, feriados e horários especiais"
      description="Substituem o horário da semana na data escolhida."
      actions={
        <FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Adicionar</Button>} title="Nova exceção" action={saveException}>
          {(s) => <ExceptionFields s={s} />}
        </FormDialog>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon={CalendarOff} title="Nenhuma exceção futura" description="Cadastre feriados, folgas ou dias com horário diferente." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {items.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="w-28 font-medium tabular-nums">{fmt(`${e.date}T12:00:00Z`, "EEE, dd/MM/yy")}</span>
              {e.kind === "fechado" ? <Pill tone="danger">Fechado</Pill> : <Pill tone="info">{hhmm(e.opens_at)}–{hhmm(e.closes_at)}</Pill>}
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{e.label}</span>
              <FormDialog trigger={<Button variant="ghost" size="sm">Editar</Button>} title="Editar exceção" action={saveException}>
                {(s) => <ExceptionFields s={s} exc={e} />}
              </FormDialog>
              <ConfirmAction trigger={<Button variant="ghost" size="icon-sm" aria-label="Remover"><Trash2 /></Button>} title="Remover exceção?" action={deleteException} fields={{ id: e.id }} confirmLabel="Remover" destructive />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function BlocksPanel({ items }: { items: Tables<"blocked_times">[] }) {
  return (
    <Panel
      title="Bloqueios de agenda"
      description="Períodos específicos sem atendimento (compromissos, manutenção…)."
      actions={
        <FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Bloquear período</Button>} title="Bloquear período" action={addBlock}>
          {(s) => (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Data inicial" name="date" error={s.fieldErrors?.date} required>
                  <Input id="date" name="date" type="date" min={localDateISO()} required />
                </Field>
                <Field label="Hora inicial" name="start" error={s.fieldErrors?.start} required>
                  <Input id="start" name="start" type="time" required />
                </Field>
                <Field label="Data final" name="end_date" hint="Vazio = mesmo dia.">
                  <Input id="end_date" name="end_date" type="date" min={localDateISO()} />
                </Field>
                <Field label="Hora final" name="end" error={s.fieldErrors?.end} required>
                  <Input id="end" name="end" type="time" required />
                </Field>
              </div>
              <Field label="Motivo" name="reason">
                <Input id="reason" name="reason" maxLength={140} />
              </Field>
            </>
          )}
        </FormDialog>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon={Lock} title="Nenhum bloqueio futuro" className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {items.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm">
              <span className="font-medium tabular-nums">
                {fmt(b.starts_at, "dd/MM HH:mm")} → {fmt(b.ends_at, localDateISO(b.starts_at) === localDateISO(b.ends_at) ? "HH:mm" : "dd/MM HH:mm")}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{b.reason}</span>
              <ConfirmAction trigger={<Button variant="ghost" size="icon-sm" aria-label="Remover"><Trash2 /></Button>} title="Remover bloqueio?" action={deleteBlock} fields={{ id: b.id }} confirmLabel="Remover" destructive />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
