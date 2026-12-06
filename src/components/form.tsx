"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import type { ActionState } from "@/lib/action"

export function SubmitButton({
  children,
  pendingText = "Salvando…",
  className,
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending || props.disabled} className={className} {...props}>
      {pending && <Loader2 className="animate-spin" />}
      {pending ? pendingText : children}
    </Button>
  )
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
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground/80">{hint}</p>
      ) : null}
    </div>
  )
}

/** Mostra toast a cada resultado de Server Action e chama onSuccess. */
export function useActionFeedback(state: ActionState, onSuccess?: () => void) {
  const last = React.useRef<number | undefined>(undefined)
  const cb = React.useRef(onSuccess)
  React.useEffect(() => {
    cb.current = onSuccess
  })
  React.useEffect(() => {
    if (!state.ts || state.ts === last.current) return
    last.current = state.ts
    if (state.ok) {
      if (state.message) toast.success(state.message)
      cb.current?.()
    } else if (state.message) {
      toast.error(state.message)
    }
  }, [state])
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.message || state.ok) return null
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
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
