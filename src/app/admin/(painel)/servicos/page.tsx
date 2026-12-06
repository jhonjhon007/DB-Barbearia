import type { Metadata } from "next"
import { PageHeader } from "@/components/admin/shell"
import { createClient } from "@/lib/supabase/server"
import { ServicesView } from "./ui"

export const metadata: Metadata = { title: "Serviços" }

export default async function ServicosPage() {
  const supabase = await createClient()
  const [{ data: services }, { data: categories }] = await Promise.all([
    supabase.from("services").select("*").order("sort_order").order("created_at"),
    supabase.from("service_categories").select("*").order("sort_order").order("name"),
  ])
  return (
    <>
      <PageHeader title="Serviços" description="Preços, durações, categorias e ordem de exibição no site." />
      <ServicesView services={services ?? []} categories={categories ?? []} />
    </>
  )
}
