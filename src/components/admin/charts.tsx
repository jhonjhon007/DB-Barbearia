import { cn } from "cn"
import { money } from "@/lib/format"

/* Paleta dos gráficos: dourado da marca (receitas / série principal) e neutro (despesas).
   Validada: separação para daltonismo ΔE 19 e contraste ≥ 3:1 sobre #17191D.
   A identidade nunca depende só da cor: legenda, tooltip e tabela equivalente. */
const GOLD = "#C6A15B"
const NEUTRAL = "#71717A"

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

/** Barras agrupadas (mesma escala, um único eixo) com tooltip por mês. */
export function MonthlyBars({ data }: { data: { label: string; title: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]))
  const ticks = [1, 0.5, 0]
  return (
    <figure className="grid min-w-0 gap-3 [&>*]:min-w-0">
      <Legend items={[{ label: "Receitas recebidas", color: GOLD }, { label: "Despesas pagas", color: NEUTRAL }]} />
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-2">
        <div className="flex h-48 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((t) => <span key={t}>{money(Math.round(max * t)).replace(/,00$/, "")}</span>)}
        </div>
        <div className="relative h-48">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            {ticks.map((t) => <div key={t} className="border-t border-border/60" />)}
          </div>
          <div className="relative flex h-full items-end gap-[2px]">
            {data.map((d) => (
              <div key={d.title} className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] rounded-sm hover:bg-white/[0.03]" tabIndex={0} aria-label={`${d.title}: receitas ${money(d.a)}, despesas ${money(d.b)}`}>
                <span className="w-full max-w-4 rounded-t-[4px]" style={{ height: `${(d.a / max) * 100}%`, background: GOLD, minHeight: d.a ? 2 : 0 }} />
                <span className="w-full max-w-4 rounded-t-[4px]" style={{ height: `${(d.b / max) * 100}%`, background: NEUTRAL, minHeight: d.b ? 2 : 0 }} />
                <div role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max -translate-x-1/2 rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg group-hover:block group-focus:block">
                  <p className="mb-1 font-medium first-letter:uppercase">{d.title}</p>
                  <p className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: GOLD }} />Receitas <span className="ml-auto pl-3 tabular-nums">{money(d.a)}</span></p>
                  <p className="flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: NEUTRAL }} />Despesas <span className="ml-auto pl-3 tabular-nums">{money(d.b)}</span></p>
                  <p className="mt-1 border-t border-border pt-1">Saldo <span className="float-right pl-3 tabular-nums">{money(d.a - d.b)}</span></p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div />
        <div className="flex min-w-0 gap-[2px] text-center text-xs text-muted-foreground">
          {data.map((d) => (
            <span key={d.title} className="min-w-0 flex-1 truncate" title={d.title}>
              <span className="sm:hidden" aria-hidden>{d.label.charAt(0).toUpperCase()}</span>
              <span className="hidden sm:inline">{d.label}</span>
            </span>
          ))}
        </div>
      </div>
    </figure>
  )
}

/** Barras horizontais de uma única série, com rótulo direto (nome e valor em cor de texto). */
export function RankBars({ items, format = (n: number) => String(n), className }: { items: { label: string; value: number; hint?: string }[]; format?: (n: number) => string; className?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <ul className={cn("grid gap-2.5", className)}>
      {items.map((i) => (
        <li key={i.label} className="grid min-w-0 gap-1 text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate">{i.label}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">{format(i.value)}{i.hint ? ` · ${i.hint}` : ""}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: GOLD }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
