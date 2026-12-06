"use client"

import * as React from "react"
import { Check, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { CheckField, Field } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { centsToInput, localDateISO } from "@/lib/format"
import type { Tables } from "@/lib/database.types"
import type { Option } from "@/lib/queries/appointments"
import { deleteFinCategory, deleteTransaction, markPaid, markPending, restoreTransaction, saveFinCategory, saveTransaction } from "./actions"

type Tx = Tables<"financial_transactions">
type Cat = Tables<"financial_categories">

function TxFields({ tx, categories, methods, defaultType, errors }: { tx?: Tx; categories: Cat[]; methods: Option[]; defaultType: "receita" | "despesa"; errors?: Record<string, string> }) {
  const generated = !!tx && tx.source !== "manual"
  // Pagamento de atendimento já aconteceu: só se desfaz estornando no próprio agendamento.
  const fromPayment = tx?.source === "atendimento"
  const [type, setType] = React.useState<"receita" | "despesa">(tx?.type ?? defaultType)
  const [paid, setPaid] = React.useState(tx ? tx.status === "pago" : false)
  const cats = categories.filter((c) => c.type === type && (c.active || c.id === tx?.category_id))
  const today = localDateISO()
  return (
    <>
      {tx && <input type="hidden" name="id" value={tx.id} />}
      {generated && (
        <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Lançamento automático ({tx.source === "atendimento" ? "pagamento de atendimento" : "venda de produto"}): valor, descrição e categoria seguem a origem.
        </p>
      )}
      <input type="hidden" name="type" value={type} />
      {!generated && (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
          {(["despesa", "receita"] as const).map((t) => (
            <Button key={t} type="button" variant={type === t ? "default" : "outline"} aria-pressed={type === t} onClick={() => setType(t)}>
              {t === "despesa" ? "Despesa" : "Receita"}
            </Button>
          ))}
        </div>
      )}
      <Field label="Descrição" name="description" error={errors?.description} required>
        <Input id="description" name="description" defaultValue={tx?.description} maxLength={200} required readOnly={generated} placeholder={type === "despesa" ? "Aluguel, energia, produtos…" : "Receita avulsa…"} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Valor (R$)" name="amount" error={errors?.amount} required>
          <Input id="amount" name="amount" inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(tx?.amount_cents)} required readOnly={generated} />
        </Field>
        <Field label="Categoria" name="category_id" error={errors?.category_id} required>
          {generated ? (
            <>
              <input type="hidden" name="category_id" value={tx.category_id} />
              <Input value={categories.find((c) => c.id === tx.category_id)?.name ?? ""} readOnly />
            </>
          ) : (
            <NativeSelect key={type} id="category_id" name="category_id" defaultValue={tx?.type === type ? tx.category_id : ""} required>
              <option value="">Selecione</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          )}
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Vencimento / competência" name="due_date" error={errors?.due_date} required>
          <Input id="due_date" name="due_date" type="date" defaultValue={tx?.due_date ?? today} required />
        </Field>
        {!tx && (
          <Field label="Repetir mensalmente" name="repeat" hint="Cria as próximas parcelas como pendentes.">
            <NativeSelect id="repeat" name="repeat" defaultValue="1">
              <option value="1">Não repetir</option>
              {[2, 3, 4, 6, 12].map((n) => <option key={n} value={n}>{n} meses</option>)}
            </NativeSelect>
          </Field>
        )}
      </div>
      {fromPayment ? (
        <>
          <input type="hidden" name="paid" value="on" />
          <input type="hidden" name="paid_on" value={localDateISO(tx.paid_at ?? new Date())} />
        </>
      ) : (
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="paid" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4 accent-[#C6A15B]" />
          {type === "despesa" ? "Já foi pago" : "Já foi recebido"}
        </label>
      )}
      {paid && !fromPayment && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Data do pagamento" name="paid_on" error={errors?.paid_on}>
            <Input id="paid_on" name="paid_on" type="date" max={today} defaultValue={tx?.paid_at ? localDateISO(tx.paid_at) : today} />
          </Field>
          <Field label="Forma de pagamento" name="payment_method_id">
            <NativeSelect id="payment_method_id" name="payment_method_id" defaultValue={tx?.payment_method_id ?? ""}>
              <option value="">Não informado</option>
              {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
      )}
      <Field label="Observações" name="notes">
        <Textarea id="notes" name="notes" defaultValue={tx?.notes ?? ""} maxLength={1000} />
      </Field>
    </>
  )
}

export function TransactionDialog({ tx, categories, methods, defaultType = "despesa", trigger }: { tx?: Tx; categories: Cat[]; methods: Option[]; defaultType?: "receita" | "despesa"; trigger?: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger ?? <Button><Plus /> Novo lançamento</Button>} title={tx ? "Editar lançamento" : "Novo lançamento"} action={saveTransaction} wide>
      {(s) => <TxFields tx={tx} categories={categories} methods={methods} defaultType={defaultType} errors={s.fieldErrors} />}
    </FormDialog>
  )
}

export function TxActions({ tx, categories, methods }: { tx: Tx; categories: Cat[]; methods: Option[] }) {
  const ref = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const open = (k: string) => setTimeout(() => ref.current[k]?.click(), 0)
  const hidden = (k: string) => <button ref={(el) => { ref.current[k] = el }} type="button" hidden aria-hidden tabIndex={-1} />
  const today = localDateISO()

  if (tx.deleted_at) {
    return (
      <ConfirmAction trigger={<Button size="sm" variant="ghost"><RotateCcw /> Restaurar</Button>} title="Restaurar lançamento?" action={restoreTransaction} fields={{ id: tx.id }} confirmLabel="Restaurar" />
    )
  }
  return (
    <div className="flex items-center gap-1">
      {tx.status === "pendente" && (
        <Button size="sm" variant="outline" onClick={() => open("pay")}><Check /> {tx.type === "despesa" ? "Pagar" : "Receber"}</Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label="Ações do lançamento"><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => open("edit")}><Pencil /> Editar</DropdownMenuItem>
          {tx.status === "pago" && tx.source !== "atendimento" && <DropdownMenuItem onSelect={() => open("pending")}><Undo2 /> Voltar para pendente</DropdownMenuItem>}
          {tx.source === "manual" && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => open("delete")}><Trash2 /> Excluir</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <TransactionDialog tx={tx} categories={categories} methods={methods} trigger={hidden("edit")} />
      {tx.status === "pendente" && (
        <FormDialog trigger={hidden("pay")} title={tx.type === "despesa" ? "Registrar pagamento" : "Registrar recebimento"} description={tx.description} action={markPaid} submitLabel="Confirmar">
          {(s) => (
            <>
              <input type="hidden" name="id" value={tx.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Data" name="paid_on" error={s.fieldErrors?.paid_on}>
                  <Input id="paid_on" name="paid_on" type="date" max={today} defaultValue={today} />
                </Field>
                <Field label="Forma de pagamento" name="payment_method_id">
                  <NativeSelect id="payment_method_id" name="payment_method_id" defaultValue={tx.payment_method_id ?? methods[0]?.id ?? ""}>
                    <option value="">Não informado</option>
                    {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </NativeSelect>
                </Field>
              </div>
            </>
          )}
        </FormDialog>
      )}
      <ConfirmAction trigger={hidden("pending")} title="Voltar para pendente?" description="O valor sai do caixa do dia em que foi pago. Não é possível se esse caixa já foi fechado." action={markPending} fields={{ id: tx.id }} confirmLabel="Confirmar" />
      {tx.source === "manual" && (
        <ConfirmAction trigger={hidden("delete")} title="Excluir lançamento?" description="Ele deixa de contar nos totais. Fica registrado e pode ser restaurado pelo filtro “Excluídos”." action={deleteTransaction} fields={{ id: tx.id }} confirmLabel="Excluir" destructive />
      )}
    </div>
  )
}

export function FinCategoryDialog({ c, trigger, type = "despesa" }: { c?: Cat; trigger?: React.ReactNode; type?: "receita" | "despesa" }) {
  return (
    <FormDialog trigger={trigger ?? <Button variant="outline" size="sm"><Plus /> Categoria</Button>} title={c ? "Editar categoria" : "Nova categoria"} action={saveFinCategory}>
      {(s) => (
        <>
          {c && <input type="hidden" name="id" value={c.id} />}
          <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
            <Input id="name" name="name" defaultValue={c?.name} maxLength={60} required />
          </Field>
          <Field label="Tipo" name="type">
            {c ? <input type="hidden" name="type" value={c.type} /> : null}
            <NativeSelect id="type" name={c ? undefined : "type"} defaultValue={c?.type ?? type} disabled={!!c}>
              <option value="despesa">Despesa</option>
              <option value="receita">Receita</option>
            </NativeSelect>
          </Field>
          {c && !c.system_key && <CheckField name="active" defaultChecked={c.active} label="Ativa (disponível em novos lançamentos)" />}
          {c?.system_key && <input type="hidden" name="active" value="on" />}
        </>
      )}
    </FormDialog>
  )
}

export function DeleteFinCategory({ c }: { c: Cat }) {
  if (c.system_key) return null
  return (
    <ConfirmAction
      trigger={<Button size="icon-sm" variant="ghost" aria-label={`Excluir ${c.name}`}><Trash2 /></Button>}
      title={`Excluir a categoria ${c.name}?`}
      description="Só é possível excluir categorias sem lançamentos."
      action={deleteFinCategory}
      fields={{ id: c.id }}
      confirmLabel="Excluir"
      destructive
    />
  )
}
