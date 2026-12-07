"use client"

import * as React from "react"
import Link from "next/link"
import { useActionState } from "react"
import { CheckCircle2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Field, FormMessage, SubmitButton } from "@/components/form"
import { initialState } from "@/lib/action"
import { requestFirstAccess, requestPasswordReset, setPassword, signIn } from "./actions"

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, initialState)
  const [reset, setReset] = React.useState(false)
  if (reset) return <ResetForm onBack={() => setReset(false)} />
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" name="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
      </Field>
      <Field label="Senha" name="password" error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" size="lg" pendingText="Entrando…">
        Entrar
      </SubmitButton>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={() => setReset(true)} className="inline-flex min-h-10 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Esqueci a senha
        </button>
        <Link href="/admin/primeiro-acesso" className="inline-flex min-h-10 items-center text-gold underline-offset-4 hover:underline">
          Primeiro acesso
        </Link>
      </div>
    </form>
  )
}

function Sent({ message }: { message?: string }) {
  return (
    <div className="grid justify-items-center gap-3 py-2 text-center">
      <CheckCircle2 className="size-10 text-gold" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}

function ResetForm({ onBack }: { onBack: () => void }) {
  const [state, action] = useActionState(requestPasswordReset, initialState)
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-xl font-semibold">Redefinir senha</h1>
        <p className="mt-1 text-sm text-muted-foreground">Enviaremos um link para o seu e-mail.</p>
      </div>
      {state.ok ? (
        <Sent message={state.message} />
      ) : (
        <form action={action} className="grid gap-4">
          <Field label="E-mail" name="email" error={state.fieldErrors?.email}>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
          <FormMessage state={state} />
          <SubmitButton className="w-full" size="lg" pendingText="Enviando…">
            Enviar link
          </SubmitButton>
        </form>
      )}
      <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center justify-center text-sm text-muted-foreground hover:text-foreground">
        ← Voltar ao login
      </button>
    </div>
  )
}

export function FirstAccessForm() {
  const [state, action] = useActionState(requestFirstAccess, initialState)
  if (state.ok) return <Sent message={state.message} />
  return (
    <form action={action} className="grid gap-4">
      <Field label="E-mail autorizado" name="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" size="lg" pendingText="Enviando…">
        Receber link de acesso
      </SubmitButton>
    </form>
  )
}

export function SetPasswordForm() {
  const [state, action] = useActionState(setPassword, initialState)
  return (
    <form action={action} className="grid gap-4">
      <Field label="Nova senha" name="password" error={state.fieldErrors?.password} hint="Mínimo de 10 caracteres, com letras e números.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="Confirme a senha" name="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" size="lg">
        Salvar senha e entrar
      </SubmitButton>
    </form>
  )
}
