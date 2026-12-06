import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { GalleryPanel, HighlightsPanel, SettingsForm, SitePreviewProvider, TestimonialsPanel } from "./ui"

export const metadata: Metadata = { title: "Site e conteúdo" }

export default async function SitePage() {
  const supabase = await createClient()
  const [settings, highlights, gallery, testimonials] = await Promise.all([
    supabase.from("barbershop_settings").select("*").eq("id", 1).single(),
    supabase.from("site_highlights").select("*").order("sort_order").order("created_at"),
    supabase.from("gallery_images").select("*").order("sort_order").order("created_at"),
    supabase.from("testimonials").select("*").order("sort_order").order("created_at"),
  ])
  return (
    <>
      <PageHeader
        title="Site e conteúdo"
        description="Tudo o que aparece no site público. Seções vazias ficam ocultas automaticamente."
        actions={<Button asChild variant="outline"><Link href="/" target="_blank"><ExternalLink /> Abrir site</Link></Button>}
      />
      <SitePreviewProvider>
        {settings.data && <SettingsForm s={settings.data} />}
        <HighlightsPanel items={highlights.data ?? []} />
        <GalleryPanel items={gallery.data ?? []} />
        <TestimonialsPanel items={testimonials.data ?? []} />
      </SitePreviewProvider>
    </>
  )
}
