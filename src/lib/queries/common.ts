import "server-only"
import { createClient } from "@/lib/supabase/server"
import type { Option, ServiceOption } from "./appointments"

export async function loadOptions(): Promise<{ services: ServiceOption[]; methods: Option[] }> {
  const supabase = await createClient()
  const [s, m] = await Promise.all([
    supabase.from("services").select("id, name, price_cents, duration_minutes, active").order("sort_order"),
    supabase.from("payment_methods").select("id, name").eq("active", true).order("sort_order"),
  ])
  return { services: s.data ?? [], methods: m.data ?? [] }
}
