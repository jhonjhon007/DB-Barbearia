import { TZDate } from "@date-fns/tz"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"

export const TZ = "America/Sao_Paulo"

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })

export function money(cents: number | null | undefined) {
  return brl.format((cents ?? 0) / 100)
}

/** "45,90" | "45.90" | "R$ 45,90" → 4590. Retorna null se inválido. */
export function parseMoneyToCents(input: string | null | undefined): number | null {
  if (input == null) return null
  const clean = String(input).replace(/[^\d,.-]/g, "").trim()
  if (!clean) return null
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

export function centsToInput(cents: number | null | undefined) {
  if (cents == null) return ""
  return (cents / 100).toFixed(2).replace(".", ",")
}

export function onlyDigits(v: string | null | undefined) {
  return (v ?? "").replace(/\D/g, "")
}

/** Formata telefone brasileiro (com ou sem 55). */
export function formatPhone(v: string | null | undefined) {
  let d = onlyDigits(v)
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return v ?? ""
}

export function whatsappLink(digits: string | null | undefined, text?: string) {
  let d = onlyDigits(digits)
  if (!d) return null
  if (d.length <= 11) d = `55${d}`
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`
}

export function toTz(d: Date | string | number) {
  return new TZDate(new Date(d).getTime(), TZ)
}

export function fmt(d: Date | string | number, pattern: string) {
  return format(toTz(d), pattern, { locale: ptBR })
}

/** Data local (YYYY-MM-DD) em São Paulo. */
export function localDateISO(d: Date | string | number = new Date()) {
  return fmt(d, "yyyy-MM-dd")
}

/** Converte data local + hora local de São Paulo em ISO UTC. */
export function localToISO(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number)
  const [hh, mm] = time.split(":").map(Number)
  return new TZDate(y, m - 1, d, hh, mm, 0, TZ).toISOString()
}

export function addDaysISO(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export function weekdayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const

export function hhmm(time: string | null | undefined) {
  return time ? time.slice(0, 5) : ""
}

export function durationLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`
}

export const STATUS_LABEL = {
  pendente: "Pendente",
  confirmado: "Confirmado",
  concluido: "Concluído",
  cancelado: "Cancelado",
  nao_compareceu: "Não compareceu",
} as const
