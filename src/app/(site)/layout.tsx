import { SiteFooter } from "@/components/site/footer"
import { SiteHeader, type NavItem } from "@/components/site/header"
import { RevealOnScroll } from "@/components/site/reveal"
import type { Metadata } from "next"
import { loadSite } from "@/lib/queries/site"
import { firstName } from "@/lib/owner"

// Conteúdo de demonstração não deve ser indexado (preços de exemplo no Google). Volta a indexar ao remover a demonstração.
export async function generateMetadata(): Promise<Metadata> {
  const site = await loadSite()
  return site.settings?.demo_mode ? { robots: { index: false, follow: true } } : {}
}

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const site = await loadSite()
  const nav: NavItem[] = [
    site.gallery.length > 0 && { href: "/#trabalhos", label: "Trabalhos" },
    site.services.length > 0 && { href: "/#servicos", label: "Serviços" },
    (site.settings?.about_text || site.professionals.length > 0) && { href: "/#sobre", label: "Sobre" },
    site.owner && { href: "/#proprietario", label: firstName(site.owner.name) || "Proprietário" },
    { href: "/#contato", label: "Contato" },
  ].filter(Boolean) as NavItem[]
  // Sempre o agendamento interno; com o online desligado, /agendar informa e oferece o WhatsApp.
  const cta = { href: "/agendar", label: "Agendar meu horário" }
  return (
    <div className="site-shell">
      <RevealOnScroll />
      <SiteHeader nav={nav} cta={cta} logo={site.logo} />
      <main id="conteudo">{children}</main>
      <SiteFooter site={site} />
      {site.settings?.demo_mode && (
        <>
          <div aria-hidden className="h-16 sm:h-12" />
          <div role="note" className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/30 bg-background/95 px-4 py-2.5 text-center text-xs leading-snug text-gold-light backdrop-blur-md sm:text-sm">
            <strong className="font-semibold">Versão de demonstração.</strong> Serviços, preços e horários são exemplos e serão substituídos pelos oficiais.
          </div>
        </>
      )}
    </div>
  )
}
