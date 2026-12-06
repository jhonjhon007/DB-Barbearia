"use client"

import * as React from "react"
import { Combine, Pencil, Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/form"
import { FormDialog } from "@/components/admin/ui"
import { formatPhone } from "@/lib/format"
import type { Tables } from "@/lib/database.types"
import { useCustomerSearch } from "@/components/admin/use-customer-search"
import { mergeCustomers, saveCustomer } from "./actions"

export function CustomerDialog({ c, trigger }: { c?: Tables<"customers">; trigger?: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger ?? <Button><Plus /> Novo cliente</Button>} title={c ? "Editar cliente" : "Novo cliente"} action={saveCustomer}>
      {(s) => (
        <>
          {c && <input type="hidden" name="id" value={c.id} />}
          <Field label="Nome" name="full_name" error={s.fieldErrors?.full_name} required>
            <Input id="full_name" name="full_name" defaultValue={c?.full_name} maxLength={100} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Telefone" name="phone" error={s.fieldErrors?.phone} required>
              <Input id="phone" name="phone" inputMode="tel" defaultValue={formatPhone(c?.phone)} required />
            </Field>
            <Field label="E-mail" name="email" error={s.fieldErrors?.email}>
              <Input id="email" name="email" type="email" defaultValue={c?.email ?? ""} />
            </Field>
          </div>
          <Field label="Observações" name="notes" hint="Preferências, alergias, estilo de corte…">
            <Textarea id="notes" name="notes" defaultValue={c?.notes ?? ""} maxLength={1000} />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

export function EditCustomerButton({ c }: { c: Tables<"customers"> }) {
  return <CustomerDialog c={c} trigger={<Button variant="outline"><Pencil /> Editar</Button>} />
}

export function MergeDialog({ keep }: { keep: Tables<"customers"> }) {
  return (
    <FormDialog
      trigger={<Button variant="outline"><Combine /> Unir duplicado</Button>}
      title="Unir cadastro duplicado"
      description={`O histórico do cadastro escolhido será transferido para “${keep.full_name}” e o duplicado será removido.`}
      action={mergeCustomers}
      submitLabel="Unir cadastros"
    >
      {() => <MergeFields keepId={keep.id} />}
    </FormDialog>
  )
}

function MergeFields({ keepId }: { keepId: string }) {
  const [q, setQ] = React.useState("")
  const [sel, setSel] = React.useState("")
  const res = useCustomerSearch(q, keepId)
  return (
    <>
      <input type="hidden" name="keep" value={keepId} />
      <input type="hidden" name="remove" value={sel} />
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar o cadastro duplicado" className="pl-9" />
      </div>
      <ul className="grid max-h-56 gap-1 overflow-y-auto">
        {res.map((r) => (
          <li key={r.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 text-sm has-checked:border-gold">
              <input type="radio" name="_pick" checked={sel === r.id} onChange={() => setSel(r.id)} className="accent-[#C6A15B]" />
              <span className="flex-1">{r.full_name}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{formatPhone(r.phone)}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
