import {
  BarChart3,
  Boxes,
  CalendarDays,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Globe,
  Scissors,
  Settings,
  Users,
  Wallet,
  Landmark,
  type LucideIcon,
} from "lucide-react"

export type NavItem = { href: string; label: string; icon: LucideIcon }
export type NavGroup = { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: "Visão geral", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Operação",
    items: [
      { href: "/admin/agenda", label: "Agenda", icon: CalendarDays },
      { href: "/admin/agendamentos", label: "Agendamentos", icon: ClipboardList },
      { href: "/admin/clientes", label: "Clientes", icon: Users },
    ],
  },
  {
    label: "Gestão",
    items: [
      { href: "/admin/servicos", label: "Serviços", icon: Scissors },
      { href: "/admin/estoque", label: "Estoque", icon: Boxes },
      { href: "/admin/financeiro", label: "Financeiro", icon: Wallet },
      { href: "/admin/caixa", label: "Caixa", icon: Landmark },
      { href: "/admin/relatorios", label: "Relatórios", icon: BarChart3 },
    ],
  },
  {
    label: "Configurações",
    items: [
      { href: "/admin/horarios", label: "Horários e bloqueios", icon: Clock },
      { href: "/admin/site", label: "Site e conteúdo", icon: Globe },
      { href: "/admin/configuracoes", label: "Preferências", icon: Settings },
    ],
  },
]

export function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`)
}
