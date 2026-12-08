import "server-only"
import { cache } from "react"
import { createClient } from "@/lib/supabase/server"
import { publicMediaUrl } from "@/lib/supabase/env"

/** Logotipo enviado pelo painel (Site > Logotipo). `null` = usar o arquivo original versionado. */
export const loadBrandLogo = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.from("barbershop_settings").select("logo_path").eq("id", 1).maybeSingle()
  return publicMediaUrl(data?.logo_path)
})
