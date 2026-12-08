"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { initialState, type ActionState } from "@/lib/action"

export function SubmitButton({
  children,
  pendingText = "Salvando…",
  className,
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending, data } = useFormStatus()
  const ref = React.useRef<HTMLButtonElement>(null)
  const sent = React.useRef<FormData | null>(null)
  // O React 19 limpa o formulário ao fim de toda action — inclusive quando o servidor devolve erro,
  // o que apagava o que a pessoa digitou. Devolvemos os valores enviados (exceto senha e arquivo).
  React.useLayoutEffect(() => {
    if (pending) {
      if (data) sent.current = data
    } else if (sent.current) {
      restoreFormValues(ref.current?.form ?? null, sent.current)
      sent.current = null
    }
  }, [pending, data])
  return (
    <Button ref={ref} type="submit" disabled={pending || props.disabled} className={className} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {pending ? pendingText : children}
    </Button>
  )
}

const SKIP_RESTORE = new Set(["password", "file", "submit", "button", "reset", "image"])

function restoreFormValues(form: HTMLFormElement | null, values: FormData) {
  if (!form || !form.isConnected) return
  const seen = new Map<string, number>()
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue
    if (!el.name || el.disabled) continue
    const all = values.getAll(el.name).filter((v): v is string => typeof v === "string")
    if (el instanceof HTMLInputElement) {
      if (SKIP_RESTORE.has(el.type)) continue
      if (el.type === "checkbox" || el.type === "radio") {
        el.checked = all.includes(el.value)
        continue
      }
    }
    if (el instanceof HTMLSelectElement && el.multiple) {
      for (const opt of Array.from(el.options)) opt.selected = all.includes(opt.value)
      continue
    }
    // Campos repetidos com o mesmo nome recebem os valores na ordem em que foram enviados.
    const i = seen.get(el.name) ?? 0
    seen.set(el.name, i + 1)
    if (all[i] !== undefined) el.value = all[i]
  }
}

export function Field({
  label,
  name,
  error,
  hint,
  className,
  children,
  required,
}: {
  label: string
  name?: string
  error?: string
  hint?: string
  className?: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={name} className="text-[13px] text-muted-foreground">
        {label}
        {required && <span className="text-gold"> *</span>}
      </Label>
      {children}
      {error ? (
        <p className="db-fade text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground/80">{hint}</p>
      ) : null}
    </div>
  )
}

/** Mostra toast a cada resultado de Server Action e chama onSuccess. */
/**
 * useActionState com aviso (toast) disparado no retorno da Server Action.
 * O aviso não depende do componente continuar montado: quando a ação muda a lista
 * (ex.: excluir a linha que contém o botão), a revalidação desmonta o componente
 * antes de qualquer efeito rodar, e o proprietário ficaria sem confirmação.
 */
export function useToastAction(action: (state: ActionState, fd: FormData) => Promise<ActionState>) {
  const wrapped = React.useCallback(
    async (prev: ActionState, fd: FormData) => {
      const r = await action(prev, fd)
      if (r.ok) {
        if (r.message) toast.success(r.message)
      } else if (r.message) toast.error(r.message)
      return r
    },
    [action],
  )
  return React.useActionState(wrapped, initialState)
}

/** Executa onSuccess uma vez por resposta bem-sucedida (ex.: fechar o diálogo). */
export function useActionFeedback(state: ActionState, onSuccess?: () => void) {
  const last = React.useRef<number | undefined>(undefined)
  const cb = React.useRef(onSuccess)
  React.useEffect(() => {
    cb.current = onSuccess
  })
  React.useEffect(() => {
    if (!state.ts || state.ts === last.current) return
    last.current = state.ts
    if (state.ok) cb.current?.()
  }, [state])
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message || state.ok) return null
  return (
    <p role="alert" className="db-shake rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {state.message}
    </p>
  )
}

/** Checkbox nativo com rótulo (envia "on" quando marcado). */
export function CheckField({ name, defaultChecked, label, hint }: { name: string; defaultChecked?: boolean; label: string; hint?: string }) {
  return (
    <label className="flex min-h-10 items-start gap-2.5 py-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 shrink-0 accent-[#C6A15B]" />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )
}
