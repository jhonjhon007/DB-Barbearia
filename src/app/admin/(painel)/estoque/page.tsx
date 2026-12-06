import type { Metadata } from "next"
import Link from "next/link"
import { Boxes, Package, Pencil, Tags, Truck } from "lucide-react"
import { cn } from "cn"
import { PageHeader } from "@/components/admin/shell"
import { Panel, Pill, Stat } from "@/components/admin/status"
import { EmptyState } from "@/components/admin/ui"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/server"
import { loadOptions } from "@/lib/queries/common"
import { fmt, money } from "@/lib/format"
import { CancelSaleButton, ProductActions, ProductCategoryDialog, ProductDialog, RowMenu, SupplierDialog } from "./ui"

export const metadata: Metadata = { title: "Estoque" }

const TABS = [
  { key: "produtos", label: "Produtos" },
  { key: "movimentacoes", label: "Vendas e movimentações" },
  { key: "fornecedores", label: "Fornecedores" },
  { key: "categorias", label: "Categorias" },
] as const

const MOV_LABEL = { entrada: "Entrada", saida: "Saída", venda: "Venda", ajuste: "Ajuste" } as const

export default async function EstoquePage({ searchParams }: PageProps<"/admin/estoque">) {
  const sp = await searchParams
  const tab = TABS.find((t) => t.key === sp.aba)?.key ?? "produtos"
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : ""
  const filtro = typeof sp.filtro === "string" ? sp.filtro : "ativos"
  const supabase = await createClient()
  const [prods, cats, sups, opts] = await Promise.all([
    supabase.from("products").select("*").order("name"),
    supabase.from("product_categories").select("id, name").order("name"),
    supabase.from("suppliers").select("*").order("name"),
    loadOptions(),
  ])
  const all = prods.data ?? []
  const categories = cats.data ?? []
  const suppliers = sups.data ?? []
  const catName = new Map(categories.map((c) => [c.id, c.name]))
  const supName = new Map(suppliers.map((c) => [c.id, c.name]))
  const active = all.filter((p) => p.active)
  const low = active.filter((p) => p.min_quantity > 0 && p.quantity <= p.min_quantity)
  const stockValue = active.reduce((sum, p) => sum + p.quantity * p.cost_cents, 0)
  const term = q.toLocaleLowerCase("pt-BR")
  const shown = all
    .filter((p) => (filtro === "inativos" ? !p.active : filtro === "baixo" ? low.includes(p) : filtro === "todos" ? true : p.active))
    .filter((p) => !term || p.name.toLocaleLowerCase("pt-BR").includes(term) || (p.sku ?? "").toLowerCase().includes(term))

  const href = (params: Record<string, string>) => `/admin/estoque?${new URLSearchParams({ aba: tab, ...(q ? { q } : {}), filtro, ...params })}`

  return (
    <>
      <PageHeader
        title="Estoque"
        description="Produtos de uso e de venda. Toda alteração de quantidade fica registrada."
        actions={<ProductDialog categories={categories} suppliers={suppliers} />}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Produtos ativos" value={active.length} />
        <Stat label="Abaixo do mínimo" value={low.length} tone={low.length ? "danger" : undefined} />
        <Stat label="Valor em estoque (custo)" value={money(stockValue)} tone="gold" />
        <Stat label="Itens à venda" value={active.filter((p) => p.for_sale).length} />
      </div>

      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border" aria-label="Seções do estoque">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/estoque?aba=${t.key}`} className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap", tab === t.key ? "border-gold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")} aria-current={tab === t.key ? "page" : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "produtos" && (
        <>
          <form className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="aba" value="produtos" />
            <input type="hidden" name="filtro" value={filtro} />
            <Input name="q" defaultValue={q} placeholder="Buscar produto ou código" className="max-w-xs" />
            <Button type="submit" variant="outline">Buscar</Button>
            <div className="flex flex-wrap gap-1">
              {[["ativos", "Ativos"], ["baixo", "Estoque baixo"], ["inativos", "Inativos"], ["todos", "Todos"]].map(([k, l]) => (
                <Button key={k} asChild size="sm" variant={filtro === k ? "secondary" : "ghost"}><Link href={href({ filtro: k })}>{l}</Link></Button>
              ))}
            </div>
          </form>
          {shown.length === 0 ? (
            <EmptyState icon={Package} title={all.length ? "Nenhum produto neste filtro" : "Nenhum produto cadastrado"} description={all.length ? undefined : "Cadastre os produtos usados na barbearia e os que você vende."} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {shown.map((p) => {
                const isLow = p.min_quantity > 0 && p.quantity <= p.min_quantity
                return (
                  <li key={p.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        {p.name}
                        {!p.active && <Pill>Inativo</Pill>}
                        {p.for_sale && <Pill tone="gold">À venda</Pill>}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[p.sku, p.category_id && catName.get(p.category_id), p.supplier_id && supName.get(p.supplier_id)].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <p className={cn("font-heading text-lg font-semibold tabular-nums", p.quantity === 0 ? "text-destructive" : isLow ? "text-warning" : "")}>{p.quantity}</p>
                        <p className="text-xs text-muted-foreground">{p.min_quantity > 0 ? `mín. ${p.min_quantity}` : "em estoque"}</p>
                      </div>
                      <div className="hidden text-right sm:block">
                        <p className="tabular-nums">{p.for_sale ? money(p.price_cents) : money(p.cost_cents)}</p>
                        <p className="text-xs text-muted-foreground">{p.for_sale ? "venda" : "custo"}</p>
                      </div>
                      <ProductActions p={p} categories={categories} suppliers={suppliers} methods={opts.methods} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      {tab === "movimentacoes" && <Movements />}

      {tab === "fornecedores" && (
        <Panel title="Fornecedores" actions={<SupplierDialog />}>
          {suppliers.length === 0 ? (
            <EmptyState icon={Truck} title="Nenhum fornecedor" className="py-8" />
          ) : (
            <ul className="divide-y divide-border">
              {suppliers.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{[s.phone, s.email].filter(Boolean).join(" · ") || "Sem contato"} · {all.filter((p) => p.supplier_id === s.id).length} produto(s)</p>
                  </div>
                  <RowMenu table="suppliers" id={s.id} name={s.name} edit={<SupplierDialog s={s} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Editar ${s.name}`}><Pencil /></Button>} />} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "categorias" && (
        <Panel title="Categorias de produto" actions={<ProductCategoryDialog />}>
          {categories.length === 0 ? (
            <EmptyState icon={Tags} title="Nenhuma categoria" className="py-8" />
          ) : (
            <ul className="divide-y divide-border">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <span className="flex-1">{c.name}</span>
                  <span className="text-xs text-muted-foreground">{all.filter((p) => p.category_id === c.id).length} produto(s)</span>
                  <RowMenu table="product_categories" id={c.id} name={c.name} edit={<ProductCategoryDialog c={c} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Editar ${c.name}`}><Pencil /></Button>} />} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  )
}

async function Movements() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("inventory_movements")
    .select("id, type, quantity, unit_price_cents, unit_cost_cents, reason, created_at, product:products(name), customer:customers(full_name)")
    .order("created_at", { ascending: false })
    .limit(150)
  const list = data ?? []
  const saleIds = list.filter((m) => m.type === "venda").map((m) => m.id)
  const { data: txs } = saleIds.length
    ? await supabase.from("financial_transactions").select("source_id, deleted_at, status").eq("source", "venda_produto").in("source_id", saleIds)
    : { data: [] }
  const tx = new Map((txs ?? []).map((t) => [t.source_id, t]))
  if (list.length === 0) return <EmptyState icon={Boxes} title="Nenhuma movimentação" description="Entradas, saídas, vendas e ajustes aparecem aqui." />
  return (
    <Panel title="Últimas movimentações" description="Movimentações não podem ser editadas nem apagadas: corrija com um ajuste ou estorno.">
      <ul className="divide-y divide-border">
        {list.map((m) => {
          const t = tx.get(m.id)
          const reverted = m.type === "venda" && !!t?.deleted_at
          const sign = m.type === "entrada" || (m.type === "ajuste" && m.quantity > 0) ? "+" : m.type === "ajuste" ? "" : "−"
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-sm">
              <span className="w-24 shrink-0 text-xs text-muted-foreground tabular-nums">{fmt(m.created_at, "dd/MM HH:mm")}</span>
              <Pill tone={m.type === "venda" ? "gold" : m.type === "entrada" ? "success" : m.type === "saida" ? "warning" : "info"}>{MOV_LABEL[m.type]}</Pill>
              <span className={cn("min-w-0 flex-1 truncate", reverted && "line-through opacity-60")}>
                {m.product?.name} <span className="text-muted-foreground">{m.reason && m.reason !== "Venda" ? `· ${m.reason}` : ""}{m.customer ? ` · ${m.customer.full_name}` : ""}</span>
              </span>
              <span className="tabular-nums">{sign}{Math.abs(m.quantity)}</span>
              {m.type === "venda" && <span className="w-24 text-right tabular-nums">{money(m.quantity * (m.unit_price_cents ?? 0))}</span>}
              {m.type === "venda" && (reverted ? <Pill>Estornada</Pill> : <>{t?.status === "pendente" && <Pill tone="warning">A receber</Pill>}<CancelSaleButton id={m.id} /></>)}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
