import type { LucideIcon } from "lucide-react"
import { cn } from "cn"
import { STATUS_LABEL } from "@/lib/format"
import type { Enums } from "@/lib/database.types"

const STYLE: Record<Enums<"appointment_status">, string> = {
  pendente: "border-warning/30 bg-warning/10 text-warning",
  confirmado: "border-info/30 bg-info/10 text-info",
  concluido: "border-success/30 bg-success/10 text-success",
  cancelado: "border-border bg-muted text-muted-foreground line-through decoration-1",
  nao_compareceu: "border-destructive/30 bg-destructive/10 text-destructive",
}

export function StatusBadge({ status, className }: { status: Enums<"appointment_status">; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-medium whitespace-nowrap", STYLE[status], className)}>
      {STATUS_LABEL[status]}
    </span>
  )
}

export function Pill({ tone = "muted", children, className }: { tone?: "muted" | "gold" | "success" | "warning" | "danger" | "info"; children: React.ReactNode; className?: string }) {
  const tones = {
    muted: "border-border bg-muted text-muted-foreground",
    gold: "border-gold/30 bg-gold/10 text-gold-light",
    success: "border-success/30 bg-success/10 text-success",
    warning: "border-warning/30 bg-warning/10 text-warning",
    danger: "border-destructive/30 bg-destructive/10 text-destructive",
    info: "border-info/30 bg-info/10 text-info",
  }
  return <span className={cn("inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>
}

export function Panel({ title, description, actions, children, className }: { title?: string; description?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-border bg-card", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className="min-w-0 p-4 sm:p-5">{children}</div>
    </section>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "gold" | "success" | "danger" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-gold/30">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 font-heading text-xl font-semibold tabular-nums sm:text-2xl", tone === "gold" && "text-gold-light", tone === "success" && "text-success", tone === "danger" && "text-destructive")}>{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Estado vazio. Fica num módulo sem "use client" para aceitar ícones vindos de páginas do servidor. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("grid justify-items-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-full border border-gold/25 bg-gold/8 text-gold">
        <Icon className="size-5" />
      </span>
      <div className="max-w-sm">
        <p className="font-medium">{title}</p>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}
