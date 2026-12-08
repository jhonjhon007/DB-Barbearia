import Link from "next/link"
import { MapPin, MessageCircle } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { InstagramIcon } from "@/components/brand/icons"
import type { SiteData } from "@/lib/queries/site"
import { fmt } from "@/lib/format"

export function SiteFooter({ site }: { site: SiteData }) {
  const s = site.settings
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="grid content-start gap-3">
          <Logo src={site.logo} size={44} />
          {s?.slogan && <p className="text-sm text-muted-foreground">{s.slogan}</p>}
          {s?.positioning && <p className="text-xs tracking-[0.2em] text-gold uppercase">{s.positioning}</p>}
        </div>
        <div className="grid content-start gap-1 text-sm">
          <p className="font-heading font-semibold">Contato</p>
          {site.whatsapp && <a href={site.whatsapp} target="_blank" rel="noopener" className="flex min-h-10 items-center gap-2 text-muted-foreground hover:text-foreground"><MessageCircle className="size-4" /> WhatsApp</a>}
          {site.instagram && <a href={site.instagram} target="_blank" rel="noopener" className="flex min-h-10 items-center gap-2 text-muted-foreground hover:text-foreground"><InstagramIcon className="size-4" /> @{s?.instagram?.replace(/^@/, "")}</a>}
          {site.address && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" /> {site.address}</p>}
        </div>
        <div className="grid content-start gap-1 text-sm">
          <p className="font-heading font-semibold">Links</p>
          {site.bookingActive && <Link href="/agendar" className="flex min-h-10 items-center text-muted-foreground hover:text-foreground">Agendar horário</Link>}
          <Link href="/privacidade" className="flex min-h-10 items-center text-muted-foreground hover:text-foreground">Política de privacidade</Link>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © {fmt(new Date(), "yyyy")} {s?.name ?? "DB Barbearia"} · {s?.city ?? "Santos"}/{s?.state ?? "SP"}
      </div>
    </footer>
  )
}
