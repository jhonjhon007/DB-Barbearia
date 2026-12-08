import Image from "next/image"
import { cn } from "cn"

/** Arquivo original do monograma (só o fundo branco externo ao círculo ficou transparente). */
export const DEFAULT_LOGO = "/brand/db-monograma.png"

/**
 * Logotipo oficial da DB Barbearia. `src` permite trocar a marca pelo painel (Site > Logotipo);
 * sem ele, usa o arquivo original versionado. A imagem nunca é recolorida nem recriada.
 */
export function Logo({ className, compact = false, src, size = 36 }: { className?: string; compact?: boolean; src?: string | null; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src={src || DEFAULT_LOGO}
        alt={compact ? "DB Barbearia" : ""}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-contain"
        style={{ width: size, height: size }}
        priority
      />
      {!compact && (
        <span className="leading-none">
          <span className="block font-heading text-[15px] font-semibold tracking-wide">DB Barbearia</span>
          <span className="block text-xs tracking-[0.2em] text-muted-foreground uppercase">Santos · SP</span>
        </span>
      )}
    </span>
  )
}
