import type { Metadata } from "next"
import Link from "next/link"
import { CalendarClock, MapPin, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { loadSite } from "@/lib/queries/site"
import { Booking } from "./booking"

export const metadata: Metadata = {
  title: "Agendar horário",
  description: "Agende seu horário na DB Barbearia em poucos passos.",
  alternates: { canonical: "/agendar" },
}

export default async function AgendarPage() {
  const site = await loadSite()
  const catName = new Map(site.categories.map((c) => [c.id, c.name]))
  // Mesma ordem da home: categorias pela ordem definida no painel, "Outros" por último (sort estável mantém a ordem dos serviços).
  const catRank = (id: string | null) => (id ? site.categories.findIndex((c) => c.id === id) : site.categories.length)
  return (
    <div className="mx-auto min-h-[80svh] max-w-4xl px-4 pt-28 pb-20 sm:px-6">
      <p className="db-intro mb-3 text-xs font-medium tracking-[0.25em] text-gold uppercase">Agendamento online</p>
      <h1 className="db-intro mb-10 text-4xl font-semibold sm:text-5xl" style={{ "--intro-delay": "100ms" } as React.CSSProperties}>Reserve seu horário</h1>
      {site.bookingActive && site.services.length > 0 ? (
        <Booking
          services={[...site.services].sort((a, b) => catRank(a.category_id) - catRank(b.category_id)).map((s) => ({ id: s.id, name: s.name, description: s.description, price_cents: s.price_cents, duration_minutes: s.duration_minutes, category: s.category_id ? (catName.get(s.category_id) ?? null) : null }))}
          shopName={site.settings?.name ?? "DB Barbearia"}
          address={site.address}
          shopPhone={site.settings?.whatsapp ?? null}
          policy={site.settings?.cancellation_policy ?? null}
          logo={site.logo}
        />
      ) : (
        <div className="db-intro grid max-w-lg justify-items-start gap-4 rounded-2xl border border-border bg-card p-6 sm:p-8" style={{ "--intro-delay": "200ms" } as React.CSSProperties}>
          <CalendarClock className="size-8 text-gold" />
          <h2 className="text-2xl font-semibold">Agendamento online em breve</h2>
          <p className="text-muted-foreground">
            As reservas online ainda não estão disponíveis. {site.whatsapp ? "Enquanto isso, agende diretamente com a barbearia pelo WhatsApp." : "Enquanto isso, fale com a barbearia pelos contatos do site."}
          </p>
          <div className="flex flex-wrap gap-3">
            {site.whatsapp && <Button asChild size="lg"><a href={site.whatsapp} target="_blank" rel="noopener"><MessageCircle /> Agendar pelo WhatsApp</a></Button>}
            <Button asChild size="lg" variant="outline"><Link href="/#contato"><MapPin /> Endereço e horários</Link></Button>
          </div>
        </div>
      )}
    </div>
  )
}
