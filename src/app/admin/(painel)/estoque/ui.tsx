"use client"

import * as React from "react"
import { ArrowDownToLine, ArrowUpFromLine, MoreHorizontal, Pencil, Plus, ShoppingBag, SlidersHorizontal, Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { CheckField, Field } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { centsToInput } from "@/lib/format"
import type { Tables } from "@/lib/database.types"
import type { Option } from "@/lib/queries/appointments"
import { addMovement, adjustStock, cancelSale, deleteProduct, deleteStockRow, saveProduct, saveProductCategory, saveSupplier, sellProduct } from "./actions"

type Product = Tables<"products">
type Named = { id: string; name: string }

export function ProductDialog({ p, categories, suppliers, trigger }: { p?: Product; categories: Named[]; suppliers: Named[]; trigger?: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger ?? <Button><Plus /> Novo produto</Button>} title={p ? "Editar produto" : "Novo produto"} action={saveProduct} wide>
      {(s) => (
        <>
          {p && <input type="hidden" name="id" value={p.id} />}
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
              <Input id="name" name="name" defaultValue={p?.name} maxLength={100} required />
            </Field>
            <Field label="Código (SKU)" name="sku">
              <Input id="sku" name="sku" defaultValue={p?.sku ?? ""} maxLength={40} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Categoria" name="category_id">
              <NativeSelect id="category_id" name="category_id" defaultValue={p?.category_id ?? ""}>
                <option value="">Sem categoria</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Fornecedor" name="supplier_id">
              <NativeSelect id="supplier_id" name="supplier_id" defaultValue={p?.supplier_id ?? ""}>
                <option value="">Sem fornecedor</option>
                {suppliers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Custo (R$)" name="cost" error={s.fieldErrors?.cost}>
              <Input id="cost" name="cost" inputMode="decimal" placeholder="0,00" defaultValue={p ? centsToInput(p.cost_cents) : ""} />
            </Field>
            <Field label="Preço venda (R$)" name="price" error={s.fieldErrors?.price}>
              <Input id="price" name="price" inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(p?.price_cents)} />
            </Field>
            <Field label="Estoque mínimo" name="min_quantity" error={s.fieldErrors?.min_quantity}>
              <Input id="min_quantity" name="min_quantity" type="number" min={0} defaultValue={p?.min_quantity ?? 0} />
            </Field>
            {!p && (
              <Field label="Quantidade inicial" name="initial_quantity" error={s.fieldErrors?.initial_quantity}>
                <Input id="initial_quantity" name="initial_quantity" type="number" min={0} defaultValue={0} />
              </Field>
            )}
          </div>
          {p && <p className="text-xs text-muted-foreground">A quantidade em estoque muda somente por entradas, saídas, vendas ou ajustes, para manter o histórico.</p>}
          <CheckField name="for_sale" defaultChecked={p?.for_sale ?? false} label="Vendido aos clientes" hint="Permite registrar vendas (gera receita no financeiro)." />
          {p && <CheckField name="active" defaultChecked={p.active} label="Ativo" />}
        </>
      )}
    </FormDialog>
  )
}

function MovementDialog({ p, type, trigger }: { p: Product; type: "entrada" | "saida"; trigger: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={`${type === "entrada" ? "Entrada" : "Saída"}: ${p.name}`} description={`Saldo atual: ${p.quantity}`} action={addMovement}>
      {(s) => (
        <>
          <input type="hidden" name="product_id" value={p.id} />
          <input type="hidden" name="type" value={type} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantidade" name="quantity" error={s.fieldErrors?.quantity} required>
              <Input id="quantity" name="quantity" type="number" min={1} max={type === "saida" ? p.quantity : undefined} required autoFocus />
            </Field>
            {type === "entrada" && (
              <Field label="Custo unitário (R$)" name="unit_cost" error={s.fieldErrors?.unit_cost} hint="Atualiza o custo do produto.">
                <Input id="unit_cost" name="unit_cost" inputMode="decimal" placeholder={centsToInput(p.cost_cents)} />
              </Field>
            )}
          </div>
          <Field label={type === "entrada" ? "Observação" : "Motivo"} name="reason" error={s.fieldErrors?.reason} required={type === "saida"}>
            <Input id="reason" name="reason" maxLength={200} placeholder={type === "entrada" ? "Nota fiscal, compra…" : "Uso no atendimento, perda, validade…"} />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

function AdjustDialog({ p, trigger }: { p: Product; trigger: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={`Ajustar contagem: ${p.name}`} description={`O sistema registra a diferença em relação ao saldo atual (${p.quantity}).`} action={adjustStock}>
      {(s) => (
        <>
          <input type="hidden" name="product_id" value={p.id} />
          <Field label="Quantidade contada" name="quantity" error={s.fieldErrors?.quantity} required>
            <Input id="quantity" name="quantity" type="number" min={0} defaultValue={p.quantity} required autoFocus />
          </Field>
          <Field label="Motivo" name="reason" error={s.fieldErrors?.reason} required>
            <Input id="reason" name="reason" maxLength={200} placeholder="Inventário, correção…" required />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

function SaleDialog({ p, methods, trigger }: { p: Product; methods: Option[]; trigger: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={`Vender: ${p.name}`} description={`Disponível: ${p.quantity}`} action={sellProduct} submitLabel="Registrar venda">
      {(s) => (
        <>
          <input type="hidden" name="product_id" value={p.id} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantidade" name="quantity" error={s.fieldErrors?.quantity} required>
              <Input id="quantity" name="quantity" type="number" min={1} max={p.quantity} defaultValue={1} required />
            </Field>
            <Field label="Preço unitário (R$)" name="unit_price" error={s.fieldErrors?.unit_price} required>
              <Input id="unit_price" name="unit_price" inputMode="decimal" defaultValue={centsToInput(p.price_cents)} required />
            </Field>
          </div>
          <Field label="Forma de pagamento" name="payment_method_id" error={s.fieldErrors?.payment_method_id}>
            <NativeSelect id="payment_method_id" name="payment_method_id" defaultValue={methods[0]?.id ?? ""}>
              <option value="">Não informado</option>
              {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </NativeSelect>
          </Field>
          <CheckField name="paid" defaultChecked label="Pagamento recebido agora" hint="Desmarque para lançar como receita pendente." />
        </>
      )}
    </FormDialog>
  )
}

export function ProductActions({ p, categories, suppliers, methods }: { p: Product; categories: Named[]; suppliers: Named[]; methods: Option[] }) {
  const ref = React.useRef<Record<string, HTMLButtonElement | null>>({})
  // Abre o diálogo depois que o menu fecha (evita conflito de foco entre os dois).
  const open = (k: string) => setTimeout(() => ref.current[k]?.click(), 0)
  const hidden = (k: string) => <button ref={(el) => { ref.current[k] = el }} type="button" hidden aria-hidden tabIndex={-1} />
  return (
    <div className="flex items-center justify-end gap-1">
      {p.for_sale && p.active && (
        <Button size="sm" variant="outline" disabled={p.quantity === 0} onClick={() => open("venda")}><ShoppingBag /> Vender</Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label={`Ações de ${p.name}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => open("entrada")}><ArrowDownToLine /> Entrada</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open("saida")} disabled={p.quantity === 0}><ArrowUpFromLine /> Saída</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open("ajuste")}><SlidersHorizontal /> Ajustar contagem</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ProductDialog p={p} categories={categories} suppliers={suppliers} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Editar ${p.name}`}><Pencil /></Button>} />
      <ConfirmAction
        trigger={<Button size="icon-sm" variant="ghost" aria-label={`Excluir ${p.name}`}><Trash2 /></Button>}
        title={`Excluir ${p.name}?`}
        description="Só é possível excluir produtos sem movimentações. Com histórico, desative o produto."
        action={deleteProduct}
        fields={{ id: p.id }}
        confirmLabel="Excluir"
        destructive
      />
      <MovementDialog p={p} type="entrada" trigger={hidden("entrada")} />
      <MovementDialog p={p} type="saida" trigger={hidden("saida")} />
      <AdjustDialog p={p} trigger={hidden("ajuste")} />
      {p.for_sale && <SaleDialog p={p} methods={methods} trigger={hidden("venda")} />}
    </div>
  )
}

export function CancelSaleButton({ id }: { id: string }) {
  return (
    <ConfirmAction
      trigger={<Button size="sm" variant="ghost"><Undo2 /> Estornar</Button>}
      title="Estornar esta venda?"
      description="A quantidade volta ao estoque e a receita da venda é removida do financeiro. Não é possível se o caixa do dia já foi fechado."
      action={cancelSale}
      fields={{ id }}
      confirmLabel="Estornar"
      destructive
    />
  )
}

export function SupplierDialog({ s: sup, trigger }: { s?: Tables<"suppliers">; trigger?: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger ?? <Button variant="outline"><Plus /> Fornecedor</Button>} title={sup ? "Editar fornecedor" : "Novo fornecedor"} action={saveSupplier}>
      {(s) => (
        <>
          {sup && <input type="hidden" name="id" value={sup.id} />}
          <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
            <Input id="name" name="name" defaultValue={sup?.name} maxLength={100} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Telefone" name="phone">
              <Input id="phone" name="phone" inputMode="tel" defaultValue={sup?.phone ?? ""} maxLength={30} />
            </Field>
            <Field label="E-mail" name="email" error={s.fieldErrors?.email}>
              <Input id="email" name="email" type="email" defaultValue={sup?.email ?? ""} />
            </Field>
          </div>
          <Field label="Observações" name="notes">
            <Textarea id="notes" name="notes" defaultValue={sup?.notes ?? ""} maxLength={500} />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

export function ProductCategoryDialog({ c, trigger }: { c?: Named; trigger?: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger ?? <Button variant="outline"><Plus /> Categoria</Button>} title={c ? "Editar categoria" : "Nova categoria"} action={saveProductCategory}>
      {(s) => (
        <>
          {c && <input type="hidden" name="id" value={c.id} />}
          <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
            <Input id="name" name="name" defaultValue={c?.name} maxLength={60} required />
          </Field>
        </>
      )}
    </FormDialog>
  )
}

export function RowMenu({ table, id, name, edit }: { table: "suppliers" | "product_categories"; id: string; name: string; edit: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      {edit}
      <ConfirmAction
        trigger={<Button size="icon-sm" variant="ghost" aria-label={`Excluir ${name}`}><Trash2 /></Button>}
        title={`Excluir ${name}?`}
        description="Os produtos vinculados continuam cadastrados, apenas sem este vínculo."
        action={deleteStockRow}
        fields={{ table, id }}
        confirmLabel="Excluir"
        destructive
      />
    </div>
  )
}

