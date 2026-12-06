import { cn } from "cn"

/**
 * Marca provisória em texto (monograma "DB"). Substituir pelo arquivo original do
 * monograma quando o proprietário enviar — não recriamos a marca oficial.
 */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid size-9 place-items-center rounded-lg border border-gold/40 bg-gradient-to-b from-[#1d1f24] to-[#0d0e11] font-heading text-sm font-bold tracking-wider text-gold-light">
        DB
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block font-heading text-[15px] font-semibold tracking-wide">DB Barbearia</span>
          <span className="block text-[11px] tracking-[0.2em] text-muted-foreground uppercase">Santos · SP</span>
        </span>
      )}
    </span>
  )
}
