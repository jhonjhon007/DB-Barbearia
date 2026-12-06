"use client"

import { ArrowDown, ArrowUp, Pencil, Plus, Scissors, Tag, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NativeSelect } from "@/components/ui/native-select"
import { Field } from "@/components/form"
import { ConfirmAction, FormDialog, InlineAction } from "@/components/admin/ui"
import { EmptyState, Pill } from "@/components/admin/status"
import { ImageUpload } from "@/components/admin/image-upload"
import { centsToInput, durationLabel, money } from "@/lib/format"
import { publicMediaUrl } from "@/lib/supabase/env"
import type { Tables } from "@/lib/database.types"
import { deleteCategory, deleteService, moveService, saveCategory, saveService, toggleService } from "./actions"

type Service = Tables<"services">
type Category = Tables<"service_categories">

function Check({ name, defaultChecked, label }: { name: string; defaultChecked?: boolean; label: string }) {
  return (
    <label className="flex h-10 items-center gap-2.5 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-[#C6A15B]" />
      {label}
    </label>
  )
}

export function ServiceDialog({ service, categories, trigger }: { service?: Service; categories: Category[]; trigger: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={service ? "Editar serviço" : "Novo serviço"} action={saveService} wide>
      {(s) => (
        <>
          {service && <input type="hidden" name="id" value={service.id} />}
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div className="grid gap-4">
              <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
                <Input id="name" name="name" defaultValue={service?.name} maxLength={80} required />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Preço (R$)" name="price" error={s.fieldErrors?.price} required>
                  <Input id="price" name="price" inputMode="decimal" placeholder="0,00" defaultValue={centsToInput(service?.price_cents)} required />
                </Field>
                <Field label="Duração (min)" name="duration_minutes" error={s.fieldErrors?.duration_minutes} required>
                  <Input id="duration_minutes" name="duration_minutes" type="number" min={5} max={480} step={5} defaultValue={service?.duration_minutes ?? ""} required />
                </Field>
              </div>
              <Field label="Categoria" name="category_id">
                <NativeSelect id="category_id" name="category_id" defaultValue={service?.category_id ?? ""}>
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Field label="Imagem (opcional)">
              <ImageUpload name="image_path" folder="servicos" defaultPath={service?.image_path} aspect="aspect-square" />
            </Field>
          </div>
          <Field label="Descrição" name="description" error={s.fieldErrors?.description} hint="Aparece no site e no agendamento.">
            <Textarea id="description" name="description" defaultValue={service?.description ?? ""} maxLength={500} />
          </Field>
          <Check name="active" defaultChecked={service?.active ?? true} label="Ativo (visível no site e no agendamento)" />
        </>
      )}
    </FormDialog>
  )
}

function CategoryDialog({ category, trigger }: { category?: Category; trigger: React.ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={category ? "Editar categoria" : "Nova categoria"} action={saveCategory}>
      {(s) => (
        <>
          {category && <input type="hidden" name="id" value={category.id} />}
          <Field label="Nome" name="name" error={s.fieldErrors?.name} required>
            <Input id="name" name="name" defaultValue={category?.name} maxLength={60} required />
          </Field>
          <Field label="Ordem de exibição" name="sort_order" hint="Menor aparece primeiro.">
            <Input id="sort_order" name="sort_order" type="number" min={0} max={999} defaultValue={category?.sort_order ?? 0} />
          </Field>
          <Check name="active" defaultChecked={category?.active ?? true} label="Ativa" />
        </>
      )}
    </FormDialog>
  )
}

export function ServicesView({ services, categories }: { services: Service[]; categories: Category[] }) {
  const catName = new Map(categories.map((c) => [c.id, c.name]))
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="grid content-start gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Serviços ({services.length})</h2>
          <ServiceDialog categories={categories} trigger={<Button size="sm"><Plus /> Novo serviço</Button>} />
        </div>
        {services.length === 0 ? (
          <EmptyState
            icon={Scissors}
            title="Nenhum serviço cadastrado"
            description="Cadastre os serviços com preço e duração reais. Eles aparecem no site e no agendamento online."
            action={<ServiceDialog categories={categories} trigger={<Button><Plus /> Cadastrar primeiro serviço</Button>} />}
          />
        ) : (
          <ul className="grid gap-2">
            {services.map((s, i) => {
              const img = publicMediaUrl(s.image_path)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 sm:flex-nowrap">
                  <div className="flex flex-col">
                    <InlineAction action={moveService} fields={{ id: s.id, dir: "up" }}>
                      <Button variant="ghost" size="icon-sm" disabled={i === 0} aria-label="Mover para cima"><ArrowUp /></Button>
                    </InlineAction>
                    <InlineAction action={moveService} fields={{ id: s.id, dir: "down" }}>
                      <Button variant="ghost" size="icon-sm" disabled={i === services.length - 1} aria-label="Mover para baixo"><ArrowDown /></Button>
                    </InlineAction>
                  </div>
                  <div className="size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={img} alt="" className="size-full object-cover" /> : <Scissors className="m-auto mt-4 size-5 text-muted-foreground" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{s.name}</p>
                      {!s.active && <Pill>Inativo</Pill>}
                      {s.category_id && <Pill tone="gold">{catName.get(s.category_id)}</Pill>}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                      {money(s.price_cents)} · {durationLabel(s.duration_minutes)}
                    </p>
                  </div>
                  <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
                    <InlineAction action={toggleService} fields={{ id: s.id, active: String(!s.active) }}>
                      <Button variant="outline" size="sm">{s.active ? "Desativar" : "Ativar"}</Button>
                    </InlineAction>
                    <ServiceDialog service={s} categories={categories} trigger={<Button variant="ghost" size="icon" aria-label="Editar"><Pencil /></Button>} />
                    <ConfirmAction
                      trigger={<Button variant="ghost" size="icon" aria-label="Excluir"><Trash2 /></Button>}
                      title={`Excluir “${s.name}”?`}
                      description="Se o serviço já tiver agendamentos, a exclusão é bloqueada para preservar o histórico — nesse caso, desative-o."
                      action={deleteService}
                      fields={{ id: s.id }}
                      confirmLabel="Excluir"
                      destructive
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <aside className="grid content-start gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Categorias</h2>
          <CategoryDialog trigger={<Button size="sm" variant="outline"><Plus /> Nova</Button>} />
        </div>
        {categories.length === 0 ? (
          <EmptyState icon={Tag} title="Sem categorias" description="Opcional: agrupe serviços (ex.: Cabelo, Barba)." className="py-8" />
        ) : (
          <ul className="grid gap-2">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
                {!c.active && <Pill>Inativa</Pill>}
                <CategoryDialog category={c} trigger={<Button variant="ghost" size="icon-sm" aria-label="Editar"><Pencil /></Button>} />
                <ConfirmAction
                  trigger={<Button variant="ghost" size="icon-sm" aria-label="Excluir"><Trash2 /></Button>}
                  title={`Excluir categoria “${c.name}”?`}
                  description="Os serviços desta categoria não são apagados; ficam sem categoria."
                  action={deleteCategory}
                  fields={{ id: c.id }}
                  confirmLabel="Excluir"
                  destructive
                />
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
