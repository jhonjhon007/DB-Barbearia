"use client"

import * as React from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { FormMessage, SubmitButton, useActionFeedback, useToastAction } from "@/components/form"
import { initialState, type ActionState } from "@/lib/action"

export type ServerAction = (state: ActionState, formData: FormData) => Promise<ActionState>

/** Diálogo com formulário ligado a uma Server Action. Fecha sozinho quando dá certo. */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  submitLabel = "Salvar",
  children,
  wide,
  onSuccess,
}: {
  trigger: React.ReactNode
  title: string
  description?: string
  action: ServerAction
  submitLabel?: string
  wide?: boolean
  onSuccess?: () => void
  children: (state: ActionState) => React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  const [formKey, setFormKey] = React.useState(0)
  const [state, formAction] = useToastAction(action)
  useActionFeedback(state, () => {
    setOpen(false)
    onSuccess?.()
  })
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (v) setFormKey((k) => k + 1)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={cn("max-h-[92dvh] overflow-y-auto", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : <DialogDescription className="sr-only">{title}</DialogDescription>}
        </DialogHeader>
        <form key={formKey} action={formAction} className="grid gap-4">
          {children(state.ts && !state.ok ? state : initialState)}
          <FormMessage state={state.ok ? initialState : state} />
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <SubmitButton>{submitLabel}</SubmitButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Botão que pede confirmação e então executa a Server Action com os campos ocultos informados. */
export function ConfirmAction({
  trigger,
  title,
  description,
  action,
  fields,
  confirmLabel = "Confirmar",
  destructive,
  children,
}: {
  trigger: React.ReactNode
  title: string
  description?: React.ReactNode
  action: ServerAction
  fields: Record<string, string>
  confirmLabel?: string
  destructive?: boolean
  children?: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction] = useToastAction(action)
  useActionFeedback(state, () => setOpen(false))
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="grid gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
          </AlertDialogHeader>
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {children}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Voltar</AlertDialogCancel>
            <SubmitButton variant={destructive ? "destructive" : "default"} pendingText="Aguarde…">
              {confirmLabel}
            </SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Formulário de uma linha (ex.: alternar ativo) sem confirmação. */
export function InlineAction({
  action,
  fields,
  children,
  className,
}: {
  action: ServerAction
  fields: Record<string, string>
  children: React.ReactNode
  className?: string
}) {
  const [state, formAction] = useToastAction(action)
  useActionFeedback(state)
  return (
    <form action={formAction} className={className}>
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
    </form>
  )
}

