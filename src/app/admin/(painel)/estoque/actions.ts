"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { ownerClient } from "@/lib/auth"
import { dbMessage, fail, ok, zodFail, type ActionState } from "@/lib/action"
import { parseMoneyToCents } from "@/lib/format"

const id = z.string().uuid()
const optId = z.union([id, z.literal("")]).optional()

function done(msg: string, finance = false) {
  revalidatePath("/admin/estoque")
  revalidatePath("/admin")
  if (finance) {
    revalidatePath("/admin/financeiro")
    revalidatePath("/admin/caixa")
  }
  return ok(msg)
}

function money(v: FormDataEntryValue | null, required: boolean): number | null | "invalid" {
  const raw = String(v ?? "").trim()
  if (!raw) return required ? "invalid" : null
  const c = parseMoneyToCents(raw)
  return c === null || c < 0 ? "invalid" : c
}

/* ---------------- Produtos ---------------- */

export async function saveProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: id.optional(),
      name: z.string().trim().min(2, "Informe o nome.").max(100),
      category_id: optId,
      supplier_id: optId,
      sku: z.string().trim().max(40).optional(),
      min_quantity: z.coerce.number().int("Número inteiro.").min(0, "Não pode ser negativo.").max(100000),
      initial_quantity: z.coerce.number().int("Número inteiro.").min(0, "Não pode ser negativo.").max(100000).optional(),
      for_sale: z.boolean(),
      active: z.boolean(),
    })
    .safeParse({
      id: fd.get("id") || undefined,
      name: fd.get("name"),
      category_id: fd.get("category_id") ?? "",
      supplier_id: fd.get("supplier_id") ?? "",
      sku: fd.get("sku") ?? "",
      min_quantity: fd.get("min_quantity") || 0,
      initial_quantity: fd.get("initial_quantity") || 0,
      for_sale: fd.get("for_sale") === "on",
      active: fd.has("id") ? fd.get("active") === "on" : true,
    })
  if (!parsed.success) return zodFail(parsed.error)
  const cost = money(fd.get("cost"), false)
  const price = money(fd.get("price"), parsed.data.for_sale)
  if (cost === "invalid") return fail("Revise os campos destacados.", { cost: "Valor inválido." })
  if (price === "invalid") return fail("Revise os campos destacados.", { price: "Informe o preço de venda." })
  const d = parsed.data
  const row = {
    name: d.name,
    category_id: d.category_id || null,
    supplier_id: d.supplier_id || null,
    sku: d.sku || null,
    min_quantity: d.min_quantity,
    cost_cents: cost ?? 0,
    price_cents: price,
    for_sale: d.for_sale,
    active: d.active,
  }
  const supabase = await ownerClient()
  if (d.id) {
    const { error } = await supabase.from("products").update(row).eq("id", d.id)
    if (error) return fail(dbMessage(error))
    return done("Produto atualizado.")
  }
  // O saldo nasce zerado; o estoque inicial entra como movimentação (rastreável).
  const { data, error } = await supabase.from("products").insert(row).select("id").single()
  if (error) return fail(dbMessage(error))
  if (d.initial_quantity && d.initial_quantity > 0) {
    const { error: e2 } = await supabase.from("inventory_movements").insert({ product_id: data.id, type: "entrada", quantity: d.initial_quantity, unit_cost_cents: cost, reason: "Estoque inicial" })
    if (e2) return fail(`Produto criado, mas o estoque inicial não foi registrado: ${dbMessage(e2)}`)
  }
  return done("Produto cadastrado.")
}

export async function deleteProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = id.safeParse(fd.get("id"))
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.from("products").delete().eq("id", parsed.data)
  if (error) {
    if (error.code === "23503") return fail("Produto com movimentações não pode ser excluído (o histórico seria perdido). Desative-o.")
    return fail(dbMessage(error))
  }
  return done("Produto excluído.")
}

/* ---------------- Movimentações ---------------- */

export async function addMovement(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      product_id: id,
      type: z.enum(["entrada", "saida"]),
      quantity: z.coerce.number({ message: "Informe a quantidade." }).int("Número inteiro.").min(1, "Mínimo 1.").max(100000),
      reason: z.string().trim().max(200).optional(),
    })
    .safeParse({ product_id: fd.get("product_id"), type: fd.get("type"), quantity: fd.get("quantity"), reason: fd.get("reason") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const cost = parsed.data.type === "entrada" ? money(fd.get("unit_cost"), false) : null
  if (cost === "invalid") return fail("Revise os campos destacados.", { unit_cost: "Valor inválido." })
  if (parsed.data.type === "saida" && !parsed.data.reason) return fail("Revise os campos destacados.", { reason: "Informe o motivo da saída (uso interno, perda…)." })
  const supabase = await ownerClient()
  const { error } = await supabase.from("inventory_movements").insert({ ...parsed.data, reason: parsed.data.reason || null, unit_cost_cents: cost })
  if (error) return fail(dbMessage(error))
  return done(parsed.data.type === "entrada" ? "Entrada registrada." : "Saída registrada.")
}

export async function adjustStock(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      product_id: id,
      quantity: z.coerce.number({ message: "Informe a quantidade contada." }).int("Número inteiro.").min(0, "Não pode ser negativo.").max(100000),
      reason: z.string().trim().min(3, "Informe o motivo do ajuste.").max(200),
    })
    .safeParse({ product_id: fd.get("product_id"), quantity: fd.get("quantity"), reason: fd.get("reason") })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("adjust_stock", { p_product_id: parsed.data.product_id, p_new_quantity: parsed.data.quantity, p_reason: parsed.data.reason })
  if (error) return fail(dbMessage(error))
  return done("Estoque ajustado.")
}

export async function sellProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      product_id: id,
      quantity: z.coerce.number({ message: "Informe a quantidade." }).int().min(1, "Mínimo 1.").max(1000),
      payment_method_id: id.or(z.literal("")),
      customer_id: optId,
      paid: z.boolean(),
    })
    .safeParse({ product_id: fd.get("product_id"), quantity: fd.get("quantity"), payment_method_id: fd.get("payment_method_id") ?? "", customer_id: fd.get("customer_id") ?? "", paid: fd.get("paid") === "on" })
  if (!parsed.success) return zodFail(parsed.error)
  const price = money(fd.get("unit_price"), true)
  if (price === "invalid") return fail("Revise os campos destacados.", { unit_price: "Informe o preço unitário." })
  if (parsed.data.paid && !parsed.data.payment_method_id) return fail("Revise os campos destacados.", { payment_method_id: "Informe a forma de pagamento." })
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("register_product_sale", {
    p_product_id: parsed.data.product_id,
    p_quantity: parsed.data.quantity,
    p_unit_price_cents: price ?? 0,
    p_payment_method_id: parsed.data.payment_method_id || (null as unknown as string),
    p_customer_id: parsed.data.customer_id || undefined,
    p_paid: parsed.data.paid,
  })
  if (error) return fail(dbMessage(error))
  return done(parsed.data.paid ? "Venda registrada e lançada no financeiro." : "Venda registrada como pendente no financeiro.", true)
}

export async function cancelSale(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id, reason: z.string().trim().max(150).optional() }).safeParse({ id: fd.get("id"), reason: fd.get("reason") ?? "" })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  const { error } = await supabase.rpc("cancel_product_sale", { p_movement_id: parsed.data.id, p_reason: parsed.data.reason || undefined })
  if (error) return fail(dbMessage(error))
  return done("Venda estornada: estoque devolvido e receita removida.", true)
}

/* ---------------- Fornecedores e categorias ---------------- */

export async function saveSupplier(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      id: id.optional(),
      name: z.string().trim().min(2, "Informe o nome.").max(100),
      phone: z.string().trim().max(30).optional(),
      email: z.union([z.literal(""), z.string().trim().email("E-mail inválido.")]).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .safeParse({ id: fd.get("id") || undefined, name: fd.get("name"), phone: fd.get("phone") ?? "", email: fd.get("email") ?? "", notes: fd.get("notes") ?? "" })
  if (!parsed.success) return zodFail(parsed.error)
  const { id: sid, ...rest } = parsed.data
  const row = { name: rest.name, phone: rest.phone || null, email: rest.email || null, notes: rest.notes || null }
  const supabase = await ownerClient()
  const { error } = sid ? await supabase.from("suppliers").update(row).eq("id", sid) : await supabase.from("suppliers").insert(row)
  if (error) return fail(dbMessage(error))
  return done(sid ? "Fornecedor atualizado." : "Fornecedor cadastrado.")
}

export async function saveProductCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ id: id.optional(), name: z.string().trim().min(2, "Informe o nome.").max(60) }).safeParse({ id: fd.get("id") || undefined, name: fd.get("name") })
  if (!parsed.success) return zodFail(parsed.error)
  const supabase = await ownerClient()
  const { error } = parsed.data.id
    ? await supabase.from("product_categories").update({ name: parsed.data.name }).eq("id", parsed.data.id)
    : await supabase.from("product_categories").insert({ name: parsed.data.name })
  if (error) return fail(dbMessage(error))
  return done("Categoria salva.")
}

export async function deleteStockRow(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ table: z.enum(["suppliers", "product_categories"]), id }).safeParse({ table: fd.get("table"), id: fd.get("id") })
  if (!parsed.success) return fail("Dados inválidos.")
  const supabase = await ownerClient()
  // Produtos vinculados ficam sem fornecedor/categoria (on delete set null).
  const { error } = await supabase.from(parsed.data.table).delete().eq("id", parsed.data.id)
  if (error) return fail(dbMessage(error))
  return done("Excluído.")
}
