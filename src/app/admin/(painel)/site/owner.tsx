"use client"

import * as React from "react"
import { Eye, EyeOff, Send, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, SubmitButton, useActionFeedback, useToastAction } from "@/components/form"
import { ConfirmAction } from "@/components/admin/ui"
import { Panel, Pill } from "@/components/admin/status"
import { ImageUpload } from "@/components/admin/image-upload"
import { OwnerSection } from "@/components/site/owner-section"
import { computeExperience, type OwnerProfileData, type StartPrecision } from "@/lib/owner"
import type { Tables } from "@/lib/database.types"
import { saveOwnerProfile, unpublishOwnerProfile } from "./actions"
import { useReloadPreview } from "./ui"

export type OwnerStatus = "unpublished" | "published" | "changed"

/** Valor do campo de início no formato do input da precisão escolhida. */
function startInput(date: string | null, precision: string | null) {
  if (!date) return { year: "", month: "", day: "" }
  return { year: date.slice(0, 4), month: precision === "year" ? "" : date.slice(0, 7), day: precision === "day" ? date : "" }
}

export function OwnerProfilePanel({ p, status }: { p: Tables<"owner_profile">; status: OwnerStatus }) {
  const reload = useReloadPreview()
  const [state, action] = useToastAction(saveOwnerProfile)
  useActionFeedback(state, reload)
  const e = state.fieldErrors ?? {}

  const init = startInput(p.career_start, p.career_start_precision)
  const [f, setF] = React.useState({
    name: p.name ?? "",
    professional_title: p.professional_title ?? "",
    photo_path: p.photo_path ?? "",
    photo_alt: p.photo_alt ?? "",
    precision: (p.career_start_precision ?? "") as "" | StartPrecision,
    year: init.year,
    month: init.month,
    day: init.day,
    how_started: p.how_started ?? "",
    trajectory: p.trajectory ?? "",
    biography: p.biography ?? "",
    specialties: (p.specialties ?? []).join("\n"),
    quote: p.quote ?? "",
  })
  const set = (k: keyof typeof f) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: ev.target.value }))

  // Data de início normalizada (mesma regra do servidor) para calcular a experiência ao vivo.
  const startDate =
    f.precision === "year" && /^\d{4}$/.test(f.year) ? `${f.year}-01-01`
    : f.precision === "month" && /^\d{4}-\d{2}$/.test(f.month) ? `${f.month}-01`
    : f.precision === "day" && /^\d{4}-\d{2}-\d{2}$/.test(f.day) ? f.day
    : null
  const exp = computeExperience(startDate, f.precision || null)
  const preview: OwnerProfileData = {
    name: f.name.trim() || null,
    professional_title: f.professional_title.trim() || null,
    photo_path: f.photo_path || null,
    photo_alt: f.photo_alt.trim() || null,
    career_start: startDate,
    career_start_precision: startDate ? (f.precision as StartPrecision) : null,
    how_started: f.how_started.trim() || null,
    trajectory: f.trajectory.trim() || null,
    biography: f.biography.trim() || null,
    specialties: [...new Set(f.specialties.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))],
    quote: f.quote.trim() || null,
  }
  const canPreview = !!(preview.name || preview.biography || preview.how_started || preview.trajectory)
  const thisYear = new Date().getFullYear()

  const statusPill =
    status === "published" ? <Pill tone="success">Publicada no site</Pill>
    : status === "changed" ? <Pill tone="warning">Publicada · há alterações não publicadas</Pill>
    : <Pill>Não publicada (oculta no site)</Pill>

  return (
    <form action={action} className="grid gap-6">
      <Panel
        title="Sobre o proprietário"
        description="Seção “Conheça o …” do site. Fica oculta até você publicar. Preencha só o que for verdadeiro: campos vazios não aparecem."
        actions={statusPill}
      >
        <div className="grid gap-6 md:grid-cols-[1fr_240px]">
          <div className="grid content-start gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" name="name" error={e.name} hint="Como aparece no site. Ex.: o nome pelo qual os clientes conhecem você.">
                <Input id="name" name="name" value={f.name} onChange={set("name")} maxLength={80} autoComplete="off" />
              </Field>
              <Field label="Título profissional" name="professional_title" error={e.professional_title} hint="Ex.: barbeiro e proprietário.">
                <Input id="professional_title" name="professional_title" value={f.professional_title} onChange={set("professional_title")} maxLength={80} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <Field label="Início na profissão" name="career_start_precision" hint="Informe só o que souber com certeza.">
                <NativeSelect id="career_start_precision" name="career_start_precision" value={f.precision} onChange={set("precision")}>
                  <option value="">Não informar</option>
                  <option value="year">Só o ano</option>
                  <option value="month">Mês e ano</option>
                  <option value="day">Data completa</option>
                </NativeSelect>
              </Field>
              {f.precision && (
                <Field label={f.precision === "year" ? "Ano" : f.precision === "month" ? "Mês e ano" : "Data"} name="career_start" error={e.career_start}>
                  {f.precision === "year" ? (
                    <Input id="career_start" name="career_start_year" inputMode="numeric" pattern="\d{4}" min={1950} max={thisYear} placeholder="AAAA" value={f.year} onChange={set("year")} />
                  ) : f.precision === "month" ? (
                    <Input id="career_start" name="career_start_month" type="month" min="1950-01" value={f.month} onChange={set("month")} />
                  ) : (
                    <Input id="career_start" name="career_start_day" type="date" min="1950-01-01" value={f.day} onChange={set("day")} />
                  )}
                </Field>
              )}
            </div>
            <p className="-mt-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
              Tempo de experiência (calculado automaticamente):{" "}
              <strong className="text-foreground">{exp ? `${exp.label} — desde ${exp.since}` : "informe o início na profissão"}</strong>
            </p>

            <Field label="Frase pessoal" name="quote" error={e.quote} hint="Uma frase sua, em destaque na seção.">
              <Input id="quote" name="quote" value={f.quote} onChange={set("quote")} maxLength={240} />
            </Field>
          </div>

          <div className="grid content-start gap-3">
            <Field label="Fotografia" hint="Foto real do proprietário (JPG, PNG ou WEBP, até 5 MB). Vertical funciona melhor.">
              <ImageUpload name="photo_path" folder="proprietario" defaultPath={p.photo_path} aspect="aspect-[4/5]" label="Enviar foto" onChange={(x) => setF((s) => ({ ...s, photo_path: x }))} />
            </Field>
            {f.photo_path && (
              <Field label="Descrição da foto" name="photo_alt" error={e.photo_alt} hint="Para leitores de tela. Ex.: “Daniel na bancada da barbearia”." required>
                <Input id="photo_alt" name="photo_alt" value={f.photo_alt} onChange={set("photo_alt")} maxLength={160} />
              </Field>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="Como começou" name="how_started" error={e.how_started}>
              <Textarea id="how_started" name="how_started" value={f.how_started} onChange={set("how_started")} maxLength={2000} className="min-h-32" />
            </Field>
            <Field label="Trajetória profissional" name="trajectory" error={e.trajectory}>
              <Textarea id="trajectory" name="trajectory" value={f.trajectory} onChange={set("trajectory")} maxLength={3000} className="min-h-32" />
            </Field>
          </div>
          <Field label="Biografia completa" name="biography" error={e.biography} hint="Deixe uma linha em branco entre os parágrafos.">
            <Textarea id="biography" name="biography" value={f.biography} onChange={set("biography")} maxLength={6000} className="min-h-40" />
          </Field>
          <Field label="Especialidades" name="specialties" error={e.specialties} hint="Uma por linha (até 12).">
            <Textarea id="specialties" name="specialties" value={f.specialties} onChange={set("specialties")} maxLength={2000} className="min-h-24" />
          </Field>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button type="button" variant="outline" disabled={!canPreview}><Eye /> Pré-visualizar</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90svh] overflow-y-auto p-0 sm:max-w-5xl">
                <DialogHeader className="px-5 pt-5">
                  <DialogTitle>Pré-visualização</DialogTitle>
                  <DialogDescription>Como a seção aparecerá no site com o conteúdo atual (ainda não salvo).</DialogDescription>
                </DialogHeader>
                <div className="overflow-hidden rounded-b-xl border-t border-border">
                  <OwnerSection data={preview} preview />
                </div>
              </DialogContent>
            </Dialog>
            {status !== "unpublished" && (
              <ConfirmAction
                trigger={<Button type="button" variant="ghost"><EyeOff /> Despublicar</Button>}
                title="Ocultar a seção do site?"
                description="A seção deixa de aparecer para os visitantes. Todo o conteúdo continua salvo e pode ser publicado de novo."
                action={unpublishOwnerProfile}
                fields={{}}
                confirmLabel="Despublicar"
              />
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <SubmitButton variant="outline" name="intent" value="draft"><Save /> Salvar rascunho</SubmitButton>
            <SubmitButton name="intent" value="publish" pendingText="Publicando…"><Send /> {status === "unpublished" ? "Publicar no site" : "Publicar alterações"}</SubmitButton>
          </div>
        </div>
      </Panel>
    </form>
  )
}
