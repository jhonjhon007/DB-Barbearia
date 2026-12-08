import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, CalendarCheck, Clock, MapPin, MessageCircle, Quote, Sparkles } from "lucide-react"
import { InstagramIcon } from "@/components/brand/icons"
import { Gallery } from "@/components/site/gallery"
import { DEFAULT_LOGO } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import { loadSite, type SiteData } from "@/lib/queries/site"
import { durationLabel, hhmm, money, WEEKDAYS } from "@/lib/format"
import { publicMediaUrl, SITE_URL } from "@/lib/supabase/env"

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await loadSite()
  const description = s?.description || [s?.slogan, s?.address_line && `${s.address_line}, ${s.city}/${s.state}`].filter(Boolean).join(" · ")
  return {
    title: { absolute: `${s?.name ?? "DB Barbearia"} — ${s?.city ?? "Santos"}/${s?.state ?? "SP"}` },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", locale: "pt_BR", siteName: s?.name ?? "DB Barbearia", title: s?.name ?? "DB Barbearia", description, url: SITE_URL, images: s?.hero_image_path ? [publicMediaUrl(s.hero_image_path)!] : ["/opengraph-image.png"] },
  }
}

function Section({ id, eyebrow, title, intro, children, className }: { id?: string; eyebrow: string; title: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 px-4 py-16 sm:px-6 sm:py-24 ${className ?? ""}`}>
      <div className="mx-auto max-w-6xl">
        <p data-reveal="fade" className="mb-3 flex items-center gap-3 text-xs font-medium tracking-[0.25em] text-gold uppercase"><span aria-hidden className="h-px w-8 bg-gold/60" />{eyebrow}</p>
        <h2 data-reveal style={{ "--reveal-delay": "80ms" } as React.CSSProperties} className={`max-w-2xl text-3xl font-semibold sm:text-4xl ${intro ? "mb-3" : "mb-10"}`}>{title}</h2>
        {intro && <p data-reveal style={{ "--reveal-delay": "160ms" } as React.CSSProperties} className="mb-10 max-w-xl text-pretty text-muted-foreground">{intro}</p>}
        {children}
      </div>
    </section>
  )
}

function Cta({ site, size = "lg", label }: { site: SiteData; size?: "lg" | "default"; label?: string }) {
  if (site.bookingActive)
    return <Button asChild size={size}><Link href="/agendar"><CalendarCheck /> {label ?? "Agendar horário"}</Link></Button>
  if (site.whatsapp)
    return <Button asChild size={size}><a href={site.whatsapp} target="_blank" rel="noopener"><MessageCircle /> {label ?? "Agendar pelo WhatsApp"}</a></Button>
  return null
}

function hoursRows(site: SiteData) {
  return [1, 2, 3, 4, 5, 6, 0].map((wd) => {
    const h = site.hours.find((x) => x.weekday === wd)
    const br = site.breaks.filter((b) => b.weekday === wd).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    return { wd, open: !!h?.is_open && !!h.opens_at && !!h.closes_at, text: h?.is_open && h.opens_at && h.closes_at ? `${hhmm(h.opens_at)} – ${hhmm(h.closes_at)}` : "Fechado", breaks: br.map((b) => `${hhmm(b.starts_at)}–${hhmm(b.ends_at)}`) }
  })
}

export default async function HomePage() {
  const site = await loadSite()
  const s = site.settings
  const shareImage = publicMediaUrl(s?.hero_image_path)
  const rows = hoursRows(site)
  const hasHours = rows.some((r) => r.open)
  const grouped = [
    ...site.categories.map((c) => ({ id: c.id, name: c.name, items: site.services.filter((x) => x.category_id === c.id) })),
    { id: "none", name: site.categories.length ? "Outros" : "", items: site.services.filter((x) => !x.category_id) },
  ].filter((g) => g.items.length)
  const mapsQuery = encodeURIComponent(`${s?.name ?? "DB Barbearia"}, ${site.address}`)
  const pro = site.professionals[0]

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: s?.name ?? "DB Barbearia",
    url: SITE_URL,
    image: shareImage ?? `${SITE_URL}/opengraph-image.png`,
    logo: site.logo ?? `${SITE_URL}${DEFAULT_LOGO}`,
    telephone: s?.whatsapp ? `+${s.whatsapp}` : undefined,
    address: { "@type": "PostalAddress", streetAddress: s?.address_line, addressLocality: s?.city, addressRegion: s?.state, addressCountry: "BR" },
    sameAs: site.instagram ? [site.instagram] : undefined,
    openingHoursSpecification: rows.filter((r) => r.open).map((r) => {
      const h = site.hours.find((x) => x.weekday === r.wd)!
      return { "@type": "OpeningHoursSpecification", dayOfWeek: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][r.wd], opens: hhmm(h.opens_at), closes: hhmm(h.closes_at) }
    }),
  }

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* Capa: o logotipo original é o protagonista (arquivo intacto; nenhum efeito aplicado à marca) */}
      <section className="relative isolate flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 pt-24 pb-20 text-center sm:px-6">
        <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_50%_38%,rgba(198,161,91,0.13),transparent_58%),linear-gradient(180deg,#08090B_0%,#0d0e11_55%,#17191D_100%)]" />
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.35] [background-image:radial-gradient(rgba(244,244,242,0.06)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

        {s?.positioning && (
          <p className="db-intro mb-8 flex items-center gap-3 text-xs font-medium tracking-[0.3em] text-gold uppercase sm:tracking-[0.35em]" style={{ "--intro-delay": "250ms" } as React.CSSProperties}>
            <span aria-hidden className="gold-line h-px w-8 sm:w-12" />{s.positioning}<span aria-hidden className="gold-line h-px w-8 sm:w-12" />
          </p>
        )}

        <div className="relative grid place-items-center">
          {/* anéis finos ao redor (fora da marca) */}
          <span aria-hidden className="db-intro-ring absolute size-[118%] rounded-full border border-gold/20" />
          <span aria-hidden className="db-intro-ring absolute size-[140%] rounded-full border border-gold/[0.07]" />
          <Image
            src={site.logo || DEFAULT_LOGO}
            alt={`${s?.name ?? "DB Barbearia"} — logotipo`}
            width={640}
            height={640}
            priority
            sizes="(min-width:1024px) 300px, (min-width:640px) 260px, 52vw"
            className="db-intro-logo relative size-[clamp(9.5rem,min(52vw,32svh),19rem)] rounded-full object-contain"
          />
        </div>

        <h1 className="db-intro mt-10 font-heading text-[2.4rem] leading-none font-semibold tracking-tight sm:text-6xl" style={{ "--intro-delay": "350ms" } as React.CSSProperties}>
          {s?.hero_title || s?.name || "DB Barbearia"}
        </h1>
        <p className="db-intro mt-3 text-xs font-medium tracking-[0.45em] text-muted-foreground uppercase sm:text-sm" style={{ "--intro-delay": "450ms" } as React.CSSProperties}>
          {s?.city ?? "Santos"}, {s?.state ?? "SP"}
        </p>
        {(s?.hero_subtitle || s?.slogan) && (
          <p className="db-intro text-gold-gradient mt-7 max-w-xl font-heading text-xl font-medium text-balance sm:text-2xl" style={{ "--intro-delay": "550ms" } as React.CSSProperties}>
            {s?.hero_subtitle || s?.slogan}
          </p>
        )}

        <div className="db-intro mt-9 flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row" style={{ "--intro-delay": "700ms" } as React.CSSProperties}>
          <Cta site={site} label="Agendar meu horário" />
          {site.gallery.length > 0 ? (
            <Button asChild size="lg" variant="outline"><a href="#trabalhos">Conhecer nossos trabalhos <ArrowRight /></a></Button>
          ) : site.services.length > 0 ? (
            <Button asChild size="lg" variant="outline"><a href="#servicos">Ver serviços <ArrowRight /></a></Button>
          ) : null}
        </div>

        <a href={site.gallery.length ? "#trabalhos" : "#contato"} aria-label="Rolar para o conteúdo" className="db-intro absolute bottom-16 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs tracking-[0.3em] text-muted-foreground uppercase transition-colors hover:text-gold sm:flex" style={{ "--intro-delay": "1100ms" } as React.CSSProperties}>
          Role
          <span className="db-scroll-cue block h-8 w-px bg-gradient-to-b from-gold to-transparent" />
        </a>
        {/* transição para a próxima seção */}
        <div aria-hidden className="gold-line absolute inset-x-0 bottom-0 h-px opacity-40" />
      </section>

      {/* Portfólio: 1ª foto da galeria em destaque, logo após a capa */}
      {site.gallery.length > 0 && (
        <Section id="trabalhos" eyebrow="Portfólio" title="Nossos trabalhos" className="bg-surface" intro="Cortes reais feitos na DB Barbearia. Toque em uma foto para ampliar.">
          <Gallery
            layout="featured"
            items={site.gallery.map((g) => ({ id: g.id, src: publicMediaUrl(g.image_path)!, caption: g.caption }))}
            aside={
              <>
                <p className="font-heading text-base leading-snug font-semibold sm:text-xl">Seu próximo corte pode estar aqui.</p>
                <div className="mt-4 grid gap-2">
                  <Cta site={site} size="default" label="Agendar" />
                  {site.instagram && <Button asChild variant="outline"><a href={site.instagram} target="_blank" rel="noopener"><InstagramIcon /> Instagram</a></Button>}
                </div>
              </>
            }
          />
        </Section>
      )}

      {/* Destaques */}
      {site.highlights.length > 0 && (
        <section className="border-y border-border bg-surface px-4 py-12 sm:px-6">
          <ul className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {site.highlights.map((h, i) => (
              <li key={h.id} data-reveal style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties} className="flex gap-3">
                <Sparkles className="mt-1 size-5 shrink-0 text-gold" />
                <div><p className="font-heading font-semibold">{h.title}</p>{h.description && <p className="mt-1 text-sm text-muted-foreground">{h.description}</p>}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Serviços */}
      {grouped.length > 0 && (
        <Section id="servicos" eyebrow="Serviços" title="Cuidado em cada detalhe">
          <div className="grid gap-10">
            {grouped.map((g) => (
              <div key={g.id}>
                {g.name && grouped.length > 1 && <h3 className="mb-4 text-lg font-semibold text-gold-light">{g.name}</h3>}
                <ul className="grid gap-3 md:grid-cols-2">
                  {g.items.map((x, i) => {
                    const img = publicMediaUrl(x.image_path)
                    return (
                      <li key={x.id} data-reveal style={{ "--reveal-delay": `${(i % 6) * 70}ms` } as React.CSSProperties} className="flex gap-4 rounded-xl border border-border bg-card p-4 transition-[border-color,transform,background-color] duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:bg-[color-mix(in_oklch,var(--card),var(--gold)_4%)]">
                        {img && <Image src={img} alt="" width={72} height={72} className="size-18 shrink-0 rounded-lg object-cover" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="font-heading font-semibold">{x.name}</p>
                            <p className="shrink-0 font-heading font-semibold text-gold-light tabular-nums">{money(x.price_cents)}</p>
                          </div>
                          {x.description && <p className="mt-1 text-sm text-muted-foreground">{x.description}</p>}
                          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock className="size-3.5" /> {durationLabel(x.duration_minutes)}</p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-10"><Cta site={site} size="default" /></div>
        </Section>
      )}

      {/* Sobre e profissional */}
      {(s?.about_text || pro) && (
        <Section id="sobre" eyebrow="Sobre" title={s?.about_title || "Mais que um corte"} className="bg-surface">
          <div className="grid gap-10 lg:grid-cols-2">
            {s?.about_text && <div data-reveal className="space-y-4 text-pretty text-muted-foreground">{s.about_text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}
            {pro && (
              <div data-reveal style={{ "--reveal-delay": "120ms" } as React.CSSProperties} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 sm:flex-row">
                {publicMediaUrl(pro.photo_path) && <Image src={publicMediaUrl(pro.photo_path)!} alt={pro.name} width={160} height={200} className="h-48 w-40 shrink-0 rounded-xl object-cover" />}
                <div>
                  <p className="text-xs tracking-[0.2em] text-gold uppercase">Barbeiro</p>
                  <p className="mt-1 font-heading text-2xl font-semibold">{pro.name}</p>
                  {pro.bio && <p className="mt-3 text-sm whitespace-pre-line text-muted-foreground">{pro.bio}</p>}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* Depoimentos (somente autorizados e publicados) */}
      {site.testimonials.length > 0 && (
        <Section eyebrow="Depoimentos" title="Quem já passou por aqui" className="bg-surface">
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {site.testimonials.map((t, i) => (
              <li key={t.id} data-reveal style={{ "--reveal-delay": `${(i % 3) * 100}ms` } as React.CSSProperties} className="rounded-xl border border-border bg-card p-6 transition-colors duration-300 hover:border-gold/30">
                <Quote className="mb-3 size-5 text-gold" />
                <p className="text-pretty text-muted-foreground">{t.content}</p>
                <p className="mt-4 font-heading font-semibold">{t.author_name}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Contato, horários e mapa */}
      <Section id="contato" eyebrow="Visite-nos" title="Onde estamos">
        <div className="grid gap-8 lg:grid-cols-2">
          <div data-reveal className="grid content-start gap-6">
            {site.address && (
              <div>
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-5 shrink-0 text-gold" /> {site.address}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-10 items-center text-sm text-gold-light underline-offset-4 hover:underline">Como chegar</a>
              </div>
            )}
            {hasHours && (
              <div>
                <p className="mb-3 font-heading font-semibold">Horário de funcionamento</p>
                <dl className="grid gap-1.5 text-sm">
                  {rows.map((r) => (
                    <div key={r.wd} className="flex justify-between gap-4 border-b border-border/60 pb-1.5">
                      <dt className="text-muted-foreground">{WEEKDAYS[r.wd]}</dt>
                      <dd className={r.open ? "tabular-nums" : "text-muted-foreground"}>{r.text}{r.open && r.breaks.length > 0 && <span className="block text-right text-xs text-muted-foreground">pausa {r.breaks.join(", ")}</span>}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div className="flex flex-col gap-3 sm:flex-row">
              <Cta site={site} size="default" />
              {site.bookingActive && site.whatsapp && <Button asChild variant="outline"><a href={site.whatsapp} target="_blank" rel="noopener"><MessageCircle /> WhatsApp</a></Button>}
            </div>
          </div>
          {site.address && (
            <div data-reveal style={{ "--reveal-delay": "120ms" } as React.CSSProperties} className="overflow-hidden rounded-2xl border border-border">
              <iframe title={`Mapa: ${site.address}`} src={`https://www.google.com/maps?q=${mapsQuery}&output=embed`} className="h-80 w-full grayscale invert-[0.9] hue-rotate-180" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            </div>
          )}
        </div>
      </Section>
    </>
  )
}
