"use client"

import { Lock, LockOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { closeDay, reopenDay } from "./actions"

export function CloseDayButton({ date, label }: { date: string; label: string }) {
  return (
    <FormDialog trigger={<Button><Lock /> Fechar caixa</Button>} title={`Fechar o caixa de ${label}?`} description="Os valores são registrados como estão agora e os lançamentos pagos neste dia ficam travados até a reabertura." action={closeDay} submitLabel="Fechar caixa">
      {() => (
        <>
          <input type="hidden" name="date" value={date} />
          <Field label="Observações (opcional)" name="notes">
            <Textarea id="notes" name="notes" maxLength={500} placeholder="Diferenças de troco, sangria…" />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

export function ReopenDayButton({ id }: { id: string }) {
  return (
    <ConfirmAction
      trigger={<Button variant="outline"><LockOpen /> Reabrir</Button>}
      title="Reabrir este caixa?"
      description="O fechamento é removido e os lançamentos do dia voltam a poder ser alterados. Feche novamente depois de corrigir."
      action={reopenDay}
      fields={{ id }}
      confirmLabel="Reabrir"
    />
  )
}
