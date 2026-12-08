import { z } from "zod"
import { localDateISO } from "@/lib/format"

/** Precisão da data de início informada pelo proprietário. */
export type StartPrecision = "year" | "month" | "day"

/** Conteúdo da seção "Conheça o proprietário" (rascunho no painel ou versão publicada no site). */
export type OwnerProfileData = {
  name: string | null
  professional_title: string | null
  photo_path: string | null
  photo_alt: string | null
  career_start: string | null // AAAA-MM-DD (ano → 01/01; mês → dia 1)
  career_start_precision: StartPrecision | null
  how_started: string | null
  trajectory: string | null
  biography: string | null
  specialties: string[]
  quote: string | null
}

const nullableText = z.string().nullable().optional().transform((v) => (v && v.trim() ? v : null))

/** Valida o JSON publicado (vindo de public_owner_profile). Conteúdo inválido = seção oculta. */
export const publishedOwnerSchema = z.object({
  name: z.string().min(1),
  professional_title: nullableText,
  photo_path: nullableText,
  photo_alt: nullableText,
  career_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().transform((v) => v ?? null),
  career_start_precision: z.enum(["year", "month", "day"]).nullable().optional().transform((v) => v ?? null),
  how_started: nullableText,
  trajectory: nullableText,
  biography: nullableText,
  specialties: z.array(z.string()).nullable().optional().transform((v) => v ?? []),
  quote: nullableText,
})

export function parsePublishedOwner(json: unknown): OwnerProfileData | null {
  const r = publishedOwnerSchema.safeParse(json)
  if (!r.success) return null
  const d = r.data
  if (!d.biography && !d.how_started && !d.trajectory) return null
  return { ...d, career_start_precision: d.career_start ? d.career_start_precision : null }
}

export function firstName(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/)[0] ?? ""
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export type Experience = {
  /** "2015", "março de 2015" ou "15 de março de 2015" — exatamente a precisão informada. */
  since: string
  /** Valor em destaque ("10", "11", "8") e unidade ("anos", "meses"); null quando ainda não completou um mês. */
  value: string | null
  unit: string | null
  /** Frase completa: "Mais de 10 anos de profissão", "11 anos de profissão", "Na profissão desde 2026". */
  label: string
}

/**
 * Tempo de experiência calculado a partir da data de início, sem arredondar para cima:
 * - só o ano: o mês é desconhecido, então "mais de N anos" usa o mínimo garantido (ano atual − ano − 1);
 * - mês e ano: o dia é desconhecido, conta meses completos a partir do fim do mês informado;
 * - data completa: anos/meses completos exatos.
 * Usa a data de hoje no fuso da barbearia.
 */
export function computeExperience(start: string | null, precision: StartPrecision | null, today = localDateISO()): Experience | null {
  if (!start || !precision) return null
  const [y, m, d] = start.split("-").map(Number)
  const [ty, tm, td] = today.split("-").map(Number)
  if (!y || !m || !d || start > today) return null

  if (precision === "year") {
    const since = String(y)
    const min = ty - y - 1 // anos completos garantidos, qualquer que tenha sido o mês de início
    if (min >= 1) return { since, value: String(min), unit: min === 1 ? "ano" : "anos", label: `Mais de ${plural(min, "ano", "anos")} de profissão` }
    return { since, value: null, unit: null, label: `Na profissão desde ${since}` }
  }

  let months: number
  let since: string
  if (precision === "month") {
    since = `${MONTHS[m - 1]} de ${y}`
    months = (ty - y) * 12 + (tm - m) - 1 // dia desconhecido: só conta o mês informado como completo no mês seguinte
    if (months < 0) months = 0
  } else {
    since = `${d} de ${MONTHS[m - 1]} de ${y}`
    months = (ty - y) * 12 + (tm - m) - (td < d ? 1 : 0)
  }
  const years = Math.floor(months / 12)
  if (years >= 1) return { since, value: String(years), unit: years === 1 ? "ano" : "anos", label: `${plural(years, "ano", "anos")} de profissão` }
  if (months >= 1) return { since, value: String(months), unit: months === 1 ? "mês" : "meses", label: `${plural(months, "mês", "meses")} de profissão` }
  return { since, value: null, unit: null, label: `Na profissão desde ${since}` }
}

/** Parágrafos a partir de texto livre (linha em branco separa parágrafos). */
export function paragraphs(text: string | null | undefined) {
  return (text ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
}
