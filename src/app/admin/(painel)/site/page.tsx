import type { Metadata } from "next"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { PageHeader } from "@/components/admin/shell"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import type { Tables } from "@/lib/database.types"
import { GalleryPanel, HighlightsPanel, SettingsForm, SitePreviewProvider } from "./ui"
import { OwnerProfilePanel, type OwnerStatus } from "./owner"

export const metadata: Metadata = { title: "Site e conteúdo" }

// Publicada e igual ao rascunho? Compara os mesmos campos que publish_owner_profile copia.
function ownerStatus(p: Tables<"owner_profile">): OwnerStatus {
  if (!p.is_published || !p.published) return "unpublished"
  const pub = p.published as Record<string, unknown>
  const keys = ["name", "professional_title", "photo_path", "photo_alt", "career_start", "career_start_precision", "how_started", "trajectory", "biography", "specialties", "quote"] as const
  const same = keys.every((k) => JSON.stringify(pub[k] ?? null) === JSON.stringify(p[k] ?? null))
  return same ? "published" : "changed"
}

export default async function SitePage() {
  const supabase = await createClient()
  const [settings, highlights, gallery, owner] = await Promise.all([
    supabase.from("barbershop_settings").select("*").eq("id", 1).single(),
    supabase.from("site_highlights").select("*").order("sort_order").order("created_at"),
    supabase.from("gallery_images").select("*").order("sort_order").order("created_at"),
    supabase.from("owner_profile").select("*").eq("id", 1).single(),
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
        {owner.data && <OwnerProfilePanel p={owner.data} status={ownerStatus(owner.data)} />}
      </SitePreviewProvider>
    </>
  )
}
