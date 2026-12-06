import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/supabase/env"

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/agendar", "/privacidade"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.6 : 1 }))
}
