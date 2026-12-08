"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, CalendarPlus, Check, Clock, Loader2, MessageCircle, RefreshCw } from "lucide-react"
import { cn } from "cn"
import { Logo } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { durationLabel, fmt, formatPhone, localToISO, money, whatsappLink } from "@/lib/format"
import { availableDays, availableSlots, book, type BookingResult } from "./actions"

type Service = { id: string; name: string; description: string | null; price_cents: number; duration_minutes: number; category: string | null }
type Done = Extract<BookingResult, { ok: true }>

const STEPS = ["Serviço", "Data", "Horário", "Seus dados", "Confirmação"] as const

export function Booking({ services, shopName, address, shopPhone, policy, logo }: { services: Service[]; shopName: string; address: string; shopPhone: string | null; policy: string | null; logo?: string | null }) {
  const whatsapp = whatsappLink(shopPhone, "Olá! Quero agendar um horário.")
  const [step, setStep] = React.useState(0)
  const [service, setService] = React.useState<Service | null>(null)
  const [days, setDays] = React.useState<string[] | null>(null)
  const [day, setDay] = React.useState<string | null>(null)
  const [slots, setSlots] = React.useState<{ iso: string; label: string }[] | null>(null)
  const [slot, setSlot] = React.useState<{ iso: string; label: string } | null>(null)
  const [name, setName] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [consent, setConsent] = React.useState(false)
  const [error, setError] = React.useState<{ message: string; field?: string } | null>(null)
  const [done, setDone] = React.useState<Done | null>(null)
  const [pending, start] = React.useTransition()
  const top = React.useRef<HTMLDivElement>(null)

  const go = (n: number) => {
    setError(null)
    setStep(n)
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }
  const pickService = (s: Service) => {
    setService(s)
    setDay(null)
    setSlot(null)
    setDays(null)
    go(1)
    start(async () => setDays(await availableDays(s.id)))
  }
  const pickDay = (d: string) => {
    setDay(d)
    setSlot(null)
    setSlots(null)
    go(2)
    start(async () => setSlots(await availableSlots(service!.id, d)))
  }
  const refreshSlots = () => {
    setSlot(null)
    setSlots(null)
    start(async () => setSlots(await availableSlots(service!.id, day!)))
  }
  const submitData = (e: React.FormEvent) => {
    e.preventDefault()
    const digits = phone.replace(/\D/g, "")
    if (name.trim().length < 3) return setError({ message: "Informe seu nome completo.", field: "name" })
    if (!/^\d{2}9?\d{8}$/.test(digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits)) return setError({ message: "Informe um celular válido com DDD.", field: "phone" })
    if (!consent) return setError({ message: "É necessário aceitar a política de privacidade.", field: "consent" })
    go(4)
  }
  const confirm = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const website = String(new FormData(e.currentTarget).get("website") ?? "")
    start(async () => {
      const r = await book({ service_id: service!.id, starts_at: slot!.iso, name, phone, consent, website })
      if (r.ok) {
        setDone(r)
        requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
      } else {
        setError({ message: r.message, field: r.field })
        if (r.field === "slot") {
          setStep(2)
          refreshSlots()
        } else if (r.field === "name" || r.field === "phone" || r.field === "consent") setStep(3)
      }
    })
  }

  if (done) return <Success done={done} minutes={service?.duration_minutes ?? 60} shopName={shopName} address={address} shopPhone={shopPhone} name={name} topRef={top} logo={logo} />

  const grouped = services.reduce<Record<string, Service[]>>((acc, s) => ((acc[s.category ?? ""] ??= []).push(s), acc), {})

  return (
    <div ref={top} className="scroll-mt-24">
      <ol className="mb-8 grid grid-cols-5 gap-1.5" aria-label="Etapas">
        {STEPS.map((label, i) => (
          <li key={label} className="grid gap-2" aria-current={i === step ? "step" : undefined}>
            <span className={cn("h-1 rounded-full transition-colors duration-500", i <= step ? "bg-gold" : "bg-muted")} />
            <span className={cn("hidden text-xs sm:block", i === step ? "text-foreground" : "text-muted-foreground")}>{label}</span>
          </li>
        ))}
      </ol>
      <p className="mb-1 text-xs text-muted-foreground sm:hidden">Etapa {step + 1} de 5 · {STEPS[step]}</p>

      {step > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <Button variant="ghost" size="sm" onClick={() => go(step - 1)} className="-ml-2"><ArrowLeft /> Voltar</Button>
          {service && <span className="rounded-full border border-border px-3 py-1">{service.name}</span>}
          {day && step > 1 && <span className="rounded-full border border-border px-3 py-1 capitalize">{fmt(localToISO(day, "12:00"), "EEE, dd/MM")}</span>}
          {slot && step > 2 && <span className="rounded-full border border-border px-3 py-1">{slot.label}</span>}
        </div>
      )}

      {error && (
        <p role="alert" className="db-shake mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error.message}</p>
      )}

      {step === 0 && (
        <div className="db-step grid gap-8">
          <h2 className="text-2xl font-semibold">Escolha o serviço</h2>
          {Object.entries(grouped).map(([cat, list]) => (
            <div key={cat} className="grid gap-3">
              {cat && Object.keys(grouped).length > 1 && <h3 className="text-sm font-medium tracking-wide text-gold-light">{cat}</h3>}
              <ul className="grid gap-3 sm:grid-cols-2">
                {list.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => pickService(s)} className={cn("flex h-full w-full flex-col rounded-xl border bg-card p-4 text-left transition-colors hover:border-gold/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", service?.id === s.id ? "border-gold" : "border-border")}>
                      <span className="flex w-full items-baseline justify-between gap-3">
                        <span className="font-heading font-semibold">{s.name}</span>
                        <span className="shrink-0 font-heading font-semibold text-gold-light tabular-nums">{money(s.price_cents)}</span>
                      </span>
                      {s.description && <span className="mt-1 text-sm text-muted-foreground">{s.description}</span>}
                      <span className="mt-auto flex items-center gap-1.5 pt-2 text-xs text-muted-foreground"><Clock className="size-3.5" /> {durationLabel(s.duration_minutes)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="db-step grid gap-5">
          <h2 className="text-2xl font-semibold">Escolha a data</h2>
          {days === null ? (
            <Loading />
          ) : days.length === 0 ? (
            <Empty whatsapp={whatsapp} text="Não há datas disponíveis para este serviço no momento." />
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
              {days.map((d) => {
                const dt = localToISO(d, "12:00")
                return (
                  <li key={d}>
                    <button type="button" onClick={() => pickDay(d)} className={cn("grid w-full place-items-center rounded-xl border bg-card px-2 py-3 transition-colors hover:border-gold/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", day === d ? "border-gold bg-gold/10" : "border-border")}>
                      <span className="text-xs text-muted-foreground capitalize">{fmt(dt, "EEE")}</span>
                      <span className="font-heading text-xl font-semibold">{fmt(dt, "dd")}</span>
                      <span className="text-xs text-muted-foreground capitalize">{fmt(dt, "MMM")}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="db-step grid gap-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">Escolha o horário</h2>
            <Button variant="ghost" size="sm" onClick={refreshSlots} disabled={pending}><RefreshCw className={pending ? "animate-spin" : ""} /> Atualizar</Button>
          </div>
          {slots === null ? (
            <Loading />
          ) : slots.length === 0 ? (
            <Empty whatsapp={whatsapp} text="Os horários deste dia acabaram de ser preenchidos. Escolha outra data." action={<Button variant="outline" onClick={() => go(1)}>Escolher outra data</Button>} />
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
              {slots.map((s) => (
                <li key={s.iso}>
                  <button type="button" onClick={() => { setSlot(s); go(3) }} className={cn("h-12 w-full rounded-xl border bg-card font-medium tabular-nums transition-colors hover:border-gold/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", slot?.iso === s.iso ? "border-gold bg-gold/10" : "border-border")}>
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {step === 3 && (
        <form onSubmit={submitData} className="db-step grid max-w-md gap-5" noValidate>
          <h2 className="text-2xl font-semibold">Seus dados</h2>
          <div className="grid gap-2">
            <Label htmlFor="bk-name">Nome completo</Label>
            <Input id="bk-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} aria-invalid={error?.field === "name"} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bk-phone">Celular (WhatsApp)</Label>
            <Input id="bk-phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} inputMode="tel" autoComplete="tel-national" placeholder="(13) 99999-9999" aria-invalid={error?.field === "phone"} required />
            <p className="text-xs text-muted-foreground">Usado apenas para confirmar ou avisar sobre o seu horário.</p>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#C6A15B]" aria-invalid={error?.field === "consent"} />
            <span>Li e aceito a <Link href="/privacidade" target="_blank" className="text-gold-light underline underline-offset-4">política de privacidade</Link> e autorizo o uso dos meus dados para este agendamento.</span>
          </label>
          <Button type="submit" size="lg">Continuar</Button>
        </form>
      )}

      {step === 4 && service && day && slot && (
        <form onSubmit={confirm} className="db-step grid max-w-md gap-5">
          <h2 className="text-2xl font-semibold">Confira e confirme</h2>
          <dl className="grid gap-3 rounded-xl border border-border bg-card p-5 text-sm">
            <Row k="Serviço" v={service.name} />
            <Row k="Data" v={<span className="inline-block first-letter:uppercase">{fmt(slot.iso, "EEEE, dd 'de' MMMM")}</span>} />
            <Row k="Horário" v={`${slot.label} · ${durationLabel(service.duration_minutes)}`} />
            <Row k="Valor" v={money(service.price_cents)} />
            <Row k="Nome" v={name} />
            <Row k="Celular" v={formatPhone(phone)} />
            {address && <Row k="Local" v={address} />}
          </dl>
          {policy && <p className="text-xs whitespace-pre-line text-muted-foreground">{policy}</p>}
          {/* Campo invisível para pessoas: robôs costumam preenchê-lo. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : <Check />} Confirmar agendamento
          </Button>
          <p className="text-center text-xs text-muted-foreground">O pagamento é feito na barbearia.</p>
        </form>
      )}
    </div>
  )
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  )
}

function Loading() {
  return (
    <p className="db-fade flex items-center gap-2 py-8 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin" /> Buscando disponibilidade…
    </p>
  )
}

function Empty({ text, whatsapp, action }: { text: string; whatsapp: string | null; action?: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-xl border border-border bg-card p-6">
      <p className="text-muted-foreground">{text}</p>
      <div className="flex flex-wrap gap-2">
        {action}
        {whatsapp && <Button asChild variant="outline"><a href={whatsapp} target="_blank" rel="noopener"><MessageCircle /> Falar no WhatsApp</a></Button>}
      </div>
    </div>
  )
}

function Success({ done, minutes, shopName, address, shopPhone, name, topRef, logo }: { done: Done; minutes: number; shopName: string; address: string; shopPhone: string | null; name: string; topRef: React.RefObject<HTMLDivElement | null>; logo?: string | null }) {
  const when = fmt(done.startsAt, "EEEE, dd/MM 'às' HH:mm")
  const end = new Date(new Date(done.startsAt).getTime() + minutes * 60 * 1000)
  const z = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const gcal = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: `${done.serviceName} · ${shopName}`, dates: `${z(new Date(done.startsAt))}/${z(end)}`, location: address, details: "Agendado pelo site." })}`
  const msg = whatsappLink(shopPhone, `Olá! Sou ${name.split(" ")[0]} e agendei pelo site: ${done.serviceName}, ${when}.`)
  return (
    <div ref={topRef} className="db-stagger grid max-w-lg scroll-mt-24 justify-items-start gap-5">
      <div className="flex items-center gap-3">
        <Logo compact src={logo} size={56} />
        <span className="db-pop grid size-14 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold"><Check className="size-7" /></span>
      </div>
      <div>
        <h2 className="text-3xl font-semibold">Agendamento recebido!</h2>
        <p className="mt-2 text-muted-foreground">
          <strong className="text-foreground">{done.serviceName}</strong> · <span className="inline-block first-letter:uppercase">{when}</span>
          {done.priceCents !== null && <> · {money(done.priceCents)}</>}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">Seu horário está reservado e aguarda a confirmação da barbearia. Se precisar remarcar ou cancelar, fale pelo WhatsApp.</p>
      </div>
      <div className="flex w-full flex-col gap-2 sm:flex-row">
        {msg && <Button asChild><a href={msg} target="_blank" rel="noopener"><MessageCircle /> Avisar no WhatsApp</a></Button>}
        <Button asChild variant="outline"><a href={gcal} target="_blank" rel="noopener"><CalendarPlus /> Adicionar à agenda</a></Button>
      </div>
      <Link href="/" className="inline-flex min-h-10 items-center text-sm text-muted-foreground underline-offset-4 hover:underline">Voltar ao site</Link>
    </div>
  )
}
