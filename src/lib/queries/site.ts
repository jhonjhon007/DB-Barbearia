import "server-only"
import { cache } from "react"
import { createClient } from "@/lib/supabase/server"
import { parseReadiness } from "@/lib/readiness"
import { whatsappLink } from "@/lib/format"
import { publicMediaUrl } from "@/lib/supabase/env"
import { parsePublishedOwner } from "@/lib/owner"

/**
 * Conteúdo público. Os filtros de ativo/publicado são explícitos: o proprietário logado
 * (que pela RLS enxerga tudo) vê o site exatamente como o visitante.
 */
export const loadSite = cache(async () => {
  const supabase = await createClient()
  const [settings, services, categories, pros, hours, breaks, highlights, gallery, owner, readiness] = await Promise.all([
    supabase.from("barbershop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("services").select("id, name, description, price_cents, duration_minutes, image_path, category_id, sort_order").eq("active", true).order("sort_order").order("name"),
    supabase.from("service_categories").select("id, name, sort_order").eq("active", true).order("sort_order").order("name"),
    supabase.from("professionals").select("id, name, bio, photo_path").eq("active", true).order("sort_order"),
    supabase.from("business_hours").select("*").order("weekday"),
    supabase.from("business_hour_breaks").select("weekday, starts_at, ends_at"),
    supabase.from("site_highlights").select("id, title, description").eq("active", true).order("sort_order"),
    supabase.from("gallery_images").select("id, image_path, caption").eq("active", true).order("sort_order"),
    // Seção "Conheça o proprietário": só a versão publicada (null = oculta)
    supabase.rpc("public_owner_profile"),
    supabase.rpc("booking_readiness"),
  ])
  const s = settings.data
  const catIds = new Set((categories.data ?? []).map((c) => c.id))
  return {
    settings: s,
    // Serviço em categoria desativada continua visível, sem categoria.
    services: (services.data ?? []).map((x) => ({ ...x, category_id: x.category_id && catIds.has(x.category_id) ? x.category_id : null })),
    categories: categories.data ?? [],
    professionals: pros.data ?? [],
    hours: hours.data ?? [],
    breaks: breaks.data ?? [],
    highlights: highlights.data ?? [],
    gallery: gallery.data ?? [],
    owner: parsePublishedOwner(owner.data),
    bookingActive: parseReadiness(readiness.data).active,
    logo: publicMediaUrl(s?.logo_path),
    whatsapp: s?.whatsapp ? whatsappLink(s.whatsapp, "Olá! Vim pelo site da DB Barbearia.") : null,
    instagram: s?.instagram ? `https://instagram.com/${s.instagram.replace(/^@/, "")}` : null,
    address: s ? [s.address_line, s.city && s.state ? `${s.city} - ${s.state}` : s.city].filter(Boolean).join(", ") : "",
  }
})

export type SiteData = Awaited<ReturnType<typeof loadSite>>
