import { SiteFooter } from "@/components/site/footer"
import { SiteHeader, type NavItem } from "@/components/site/header"
import { loadSite } from "@/lib/queries/site"

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const site = await loadSite()
  const nav: NavItem[] = [
    site.services.length > 0 && { href: "/#servicos", label: "Serviços" },
    (site.settings?.about_text || site.professionals.length > 0) && { href: "/#sobre", label: "Sobre" },
    site.gallery.length > 0 && { href: "/#galeria", label: "Galeria" },
    { href: "/#contato", label: "Contato" },
  ].filter(Boolean) as NavItem[]
  const cta = site.bookingActive ? { href: "/agendar", label: "Agendar horário" } : site.whatsapp ? { href: site.whatsapp, label: "Chamar no WhatsApp", external: true } : null
  return (
    <>
      <SiteHeader nav={nav} cta={cta} />
      <main id="conteudo">{children}</main>
      <SiteFooter site={site} />
    </>
  )
}
