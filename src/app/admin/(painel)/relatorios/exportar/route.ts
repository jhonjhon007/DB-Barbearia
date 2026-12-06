import { NextResponse, type NextRequest } from "next/server"
import { getOwner } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"
import { addDaysISO, fmt, localToISO, STATUS_LABEL } from "@/lib/format"

const isDate = (v: string | null): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Campo CSV seguro: aspas escapadas e neutralização de fórmulas (=, +, -, @) ao abrir no Excel. */
function cell(v: unknown) {
  let s = v === null || v === undefined ? "" : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const reais = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ","))

export async function GET(req: NextRequest) {
  const owner = await getOwner()
  if (!owner) return new NextResponse("Não autorizado", { status: 401 })
  const p = req.nextUrl.searchParams
  const tipo = p.get("tipo")
  const de = p.get("de")
  const ate = p.get("ate")
  if (!isDate(de) || !isDate(ate) || de > ate || (tipo !== "financeiro" && tipo !== "atendimentos")) return new NextResponse("Parâmetros inválidos", { status: 400 })
  const from = localToISO(de, "00:00")
  const to = localToISO(addDaysISO(ate, 1), "00:00")
  const supabase = await createClient()
  let rows: string[][]

  if (tipo === "financeiro") {
    const { data, error } = await supabase
      .from("financial_transactions")
      .select("type, description, amount_cents, due_date, status, paid_at, source, category:financial_categories(name), method:payment_methods(name)")
      .is("deleted_at", null)
      .or(`and(status.eq.pago,paid_at.gte.${from},paid_at.lt.${to}),and(status.eq.pendente,due_date.gte.${de},due_date.lte.${ate})`)
      .order("due_date")
      .limit(10000)
    if (error) return new NextResponse("Erro ao gerar o arquivo", { status: 500 })
    rows = [["Tipo", "Descrição", "Categoria", "Valor (R$)", "Vencimento", "Situação", "Pago em", "Forma", "Origem"]].concat(
      (data ?? []).map((t) => [t.type === "receita" ? "Receita" : "Despesa", t.description, t.category?.name ?? "", reais(t.amount_cents), t.due_date, t.status === "pago" ? "Pago" : "Pendente", t.paid_at ? fmt(t.paid_at, "yyyy-MM-dd HH:mm") : "", t.method?.name ?? "", t.source]),
    )
  } else {
    const { data, error } = await supabase
      .from("appointments")
      .select("starts_at, service_name, price_cents, status, source, customer:customers(full_name, phone)")
      .gte("starts_at", from)
      .lt("starts_at", to)
      .order("starts_at")
      .limit(10000)
    if (error) return new NextResponse("Erro ao gerar o arquivo", { status: 500 })
    rows = [["Data", "Hora", "Cliente", "Telefone", "Serviço", "Valor (R$)", "Situação", "Origem"]].concat(
      (data ?? []).map((a) => [fmt(a.starts_at, "yyyy-MM-dd"), fmt(a.starts_at, "HH:mm"), a.customer?.full_name ?? "", a.customer?.phone ?? "", a.service_name, reais(a.price_cents), STATUS_LABEL[a.status], a.source === "online" ? "Site" : "Painel"]),
    )
  }
  // Separador ";" e BOM UTF-8: abre corretamente no Excel em português.
  const csv = "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n")
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="db-barbearia-${tipo}-${de}-a-${ate}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
