import type { Metadata } from "next"
import { AdminShell } from "@/components/admin/shell"
import { requireOwnerPage } from "@/lib/auth"
import { signOut } from "../(auth)/actions"

export const metadata: Metadata = { title: { default: "Painel", template: "%s · Painel DB Barbearia" }, robots: { index: false } }

export default async function PainelLayout({ children }: LayoutProps<"/admin">) {
  const owner = await requireOwnerPage()
  return (
    <AdminShell email={owner.email} signOut={signOut}>
      {children}
    </AdminShell>
  )
}
