import Image from "next/image"
import Link from "next/link"
import { CalendarCheck, Quote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { computeExperience, firstName, paragraphs, type OwnerProfileData } from "@/lib/owner"
import { publicMediaUrl } from "@/lib/supabase/env"

const delay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as React.CSSProperties

/**
 * "Conheça o proprietário": apresentação institucional do dono da barbearia.
 * Só mostra o que foi preenchido no painel (nenhum texto é inventado). Usado no site e na pré-visualização do painel.
 */
export function OwnerSection({ data, today, preview = false }: { data: OwnerProfileData; today?: string; preview?: boolean }) {
  const name = data.name?.trim() || "Proprietário"
  const first = firstName(data.name) || "proprietário"
  const photo = publicMediaUrl(data.photo_path)
  const exp = computeExperience(data.career_start, data.career_start_precision, today)
  const blocks = [
    { title: "Como começou", text: data.how_started },
    { title: "Trajetória", text: data.trajectory },
  ].filter((b) => paragraphs(b.text).length)
  const bio = paragraphs(data.biography)
  const reveal = preview ? {} : { "data-reveal": "" }

  const badge = exp && (
    <div className="rounded-2xl border border-gold/30 bg-[#0d0e11]/95 px-5 py-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur">
      {exp.value ? (
        <>
          {exp.label.startsWith("Mais de") && <p className="mb-1 text-xs tracking-wide text-muted-foreground">Mais de</p>}
          <p className="flex items-baseline gap-2">
            <span className="text-gold-gradient font-heading text-4xl leading-none font-semibold tabular-nums">{exp.value}</span>
            <span className="text-sm text-foreground">{exp.unit} de profissão</span>
          </p>
          <p className="mt-1.5 text-xs tracking-wide text-muted-foreground">desde {exp.since}</p>
        </>
      ) : (
        <p className="font-heading text-lg font-semibold">{exp.label}</p>
      )}
    </div>
  )

  return (
    <section id="proprietario" aria-labelledby="proprietario-titulo" className="relative isolate scroll-mt-20 overflow-hidden px-4 py-16 sm:px-6 sm:py-28">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_30%,rgba(198,161,91,0.10),transparent_55%),linear-gradient(180deg,#08090B_0%,#0b0c0f_100%)]" />
      <div aria-hidden className="gold-line pointer-events-none absolute inset-x-0 top-0 h-px opacity-40" />
      <div className="mx-auto max-w-6xl">
        <p {...reveal} data-reveal={preview ? undefined : "fade"} className="mb-3 flex items-center gap-3 text-xs font-medium tracking-[0.25em] text-gold uppercase">
          <span aria-hidden className="h-px w-8 bg-gold/60" />Conheça o {first}
        </p>

        <div className={photo ? "grid items-start gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16" : "grid max-w-3xl gap-10"}>
          {photo && (
            <div {...reveal} data-reveal={preview ? undefined : "zoom"} className="relative mx-auto w-full max-w-sm pb-10 lg:mx-0 lg:max-w-none">
              <span aria-hidden className="pointer-events-none absolute -inset-3 rounded-[1.6rem] border border-gold/10" />
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-gold/25 bg-surface">
                <Image src={photo} alt={data.photo_alt || name} fill sizes="(min-width:1024px) 420px, (min-width:640px) 384px, 90vw" className="object-cover" />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
              </div>
              {badge && <div className="absolute right-4 bottom-0 left-4 sm:right-auto sm:left-6">{badge}</div>}
            </div>
          )}

          <div className="min-w-0">
            <h2 id="proprietario-titulo" {...reveal} style={delay(80)} className="font-heading text-4xl leading-tight font-semibold text-balance sm:text-5xl">{name}</h2>
            {data.professional_title && (
              <p {...reveal} style={delay(140)} className="mt-3 text-sm font-medium tracking-[0.2em] text-gold-light uppercase">{data.professional_title}</p>
            )}
            {!photo && badge && <div {...reveal} style={delay(180)} className="mt-6 inline-block">{badge}</div>}

            {data.quote && (
              <blockquote {...reveal} style={delay(200)} className="relative mt-8 border-l-2 border-gold/50 pl-5">
                <Quote aria-hidden className="mb-2 size-5 text-gold" />
                <p className="text-gold-gradient font-heading text-xl leading-snug font-medium text-pretty sm:text-2xl">“{data.quote}”</p>
              </blockquote>
            )}

            {blocks.length > 0 && (
              <div className={`mt-10 grid gap-8 ${blocks.length > 1 ? "md:grid-cols-2" : ""}`}>
                {blocks.map((b, i) => (
                  <div key={b.title} {...reveal} style={delay(260 + i * 100)}>
                    <h3 className="mb-3 flex items-center gap-3 font-heading text-lg font-semibold"><span aria-hidden className="h-px w-6 bg-gold/60" />{b.title}</h3>
                    <div className="space-y-3 text-pretty text-muted-foreground">{paragraphs(b.text).map((p, j) => <p key={j} className="whitespace-pre-line">{p}</p>)}</div>
                  </div>
                ))}
              </div>
            )}

            {bio.length > 0 && (
              <div {...reveal} style={delay(320)} className="mt-10">
                {blocks.length > 0 && <h3 className="mb-3 flex items-center gap-3 font-heading text-lg font-semibold"><span aria-hidden className="h-px w-6 bg-gold/60" />Biografia</h3>}
                <div className="space-y-4 text-pretty text-muted-foreground">{bio.map((p, j) => <p key={j} className="whitespace-pre-line">{p}</p>)}</div>
              </div>
            )}

            {data.specialties.length > 0 && (
              <div {...reveal} style={delay(380)} className="mt-10">
                <p className="mb-3 text-xs font-medium tracking-[0.2em] text-muted-foreground uppercase">Especialidades</p>
                <ul className="flex flex-wrap gap-2">
                  {data.specialties.map((s) => (
                    <li key={s} className="rounded-full border border-gold/30 bg-gold/[0.06] px-3.5 py-1.5 text-sm text-gold-light">{s}</li>
                  ))}
                </ul>
              </div>
            )}

            <div {...reveal} style={delay(440)} className="mt-10">
              {preview ? (
                <span className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"><CalendarCheck className="size-4" /> Agendar meu horário</span>
              ) : (
                <Button asChild size="lg"><Link href="/agendar"><CalendarCheck /> Agendar meu horário</Link></Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
