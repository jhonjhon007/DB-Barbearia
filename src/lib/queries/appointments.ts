import type { Tables } from "@/lib/database.types"

export const APPT_SELECT =
  "*, customer:customers(id, full_name, phone), payments:appointment_payments(id, amount_cents, paid_at, payment_method_id)" as const

export type AppointmentItem = Tables<"appointments"> & {
  customer: Pick<Tables<"customers">, "id" | "full_name" | "phone"> | null
  payments: Pick<Tables<"appointment_payments">, "id" | "amount_cents" | "paid_at" | "payment_method_id">[]
}

export type Option = { id: string; name: string }
export type ServiceOption = { id: string; name: string; price_cents: number; duration_minutes: number; active: boolean }
