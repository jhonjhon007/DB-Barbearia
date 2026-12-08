"use client"

import * as React from "react"
import { ExternalLink, Image as ImageIcon, MessageSquareQuote, Pencil, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, SubmitButton, useActionFeedback, useToastAction } from "@/components/form"
import { ConfirmAction, FormDialog } from "@/components/admin/ui"
import { EmptyState, Panel, Pill } from "@/components/admin/status"
import { ImageUpload } from "@/components/admin/image-upload"
import { formatPhone } from "@/lib/format"
import { publicMediaUrl } from "@/lib/supabase/env"
import type { Tables } from "@/lib/database.types"
import { deleteRow, saveGalleryImage, saveHighlight, saveSiteSettings, saveTestimonial } from "./actions"

const PreviewContext = React.createContext<() => void>(() => {})

export function SitePreviewProvider({ children }: { children: React.ReactNode }) {
  const [v, setV] = React.useState(0)
  const reload = React.useCallback(() => setV((x) => x + 1), [])
  return (
    <PreviewContext.Provider value={reload}>
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="grid min-w-0 content-start gap-6">{children}</div>
        <aside className="hidden xl:block">
          <div className="sticky top-6 overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-xs text-muted-foreground">Pré-visualização do site (celular)</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" onClick={reload} aria-label="Atualizar"><RefreshCw /></Button>
                <Button variant="ghost" size="icon-sm" asChild><a href="/" target="_blank" aria-label="Abrir site"><ExternalLink /></a></Button>
              </div>
            </div>
            <div className="mx-auto my-3 h-[720px] w-[390px] max-w-full origin-top overflow-hidden rounded-[1.6rem] border-4 border-[#1d1f24]">
              <iframe key={v} src="/?preview=1" title="Pré-visualização" className="h-full w-full" />
            </div>
          </div>
        </aside>
      </div>
    </PreviewContext.Provider>
  )
}

function useReloadPreview() {
  return React.useContext(PreviewContext)
}

export function SettingsForm({ s }: { s: Tables<"barbershop_settings"> }) {
  const reload = useReloadPreview()
  const [state, action] = useToastAction(saveSiteSettings)
  useActionFeedback(state, reload)
  const e = state.fieldErrors ?? {}
  return (
    <form action={action} className="grid gap-6">
      <Panel title="Identidade e capa" description="Primeira impressão do site.">
        <div className="grid gap-4 md:grid-cols-[1fr_280px]">
          <div className="grid content-start gap-4">
            <Field label="Nome da barbearia" name="name" error={e.name} required>
              <Input id="name" name="name" defaultValue={s.name} maxLength={80} required />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Slogan" name="slogan" error={e.slogan}>
                <Input id="slogan" name="slogan" defaultValue={s.slogan ?? ""} maxLength={120} />
              </Field>
              <Field label="Posicionamento" name="positioning" error={e.positioning}>
                <Input id="positioning" name="positioning" defaultValue={s.positioning ?? ""} maxLength={120} />
              </Field>
            </div>
            <Field label="Título da capa" name="hero_title" error={e.hero_title} hint="Vazio = usa o nome da barbearia.">
              <Input id="hero_title" name="hero_title" defaultValue={s.hero_title ?? ""} maxLength={120} />
            </Field>
            <Field label="Subtítulo da capa" name="hero_subtitle" error={e.hero_subtitle}>
              <Textarea id="hero_subtitle" name="hero_subtitle" defaultValue={s.hero_subtitle ?? ""} maxLength={240} />
            </Field>
            <Field label="Descrição curta (Google e redes sociais)" name="description" error={e.description}>
              <Textarea id="description" name="description" defaultValue={s.description ?? ""} maxLength={300} />
            </Field>
          </div>
          <div className="grid content-start gap-4">
            <Field label="Logotipo" hint="Arquivo original da marca (PNG ou WEBP, até 5 MB). Vazio = logotipo oficial já instalado no site.">
              <ImageUpload name="logo_path" folder="marca" defaultPath={s.logo_path} aspect="aspect-square" />
            </Field>
            <Field label="Imagem de compartilhamento (opcional)" hint="Aparece quando o link do site é enviado no WhatsApp e redes sociais. Vazio = usa o logotipo. Até 5 MB.">
              <ImageUpload name="hero_image_path" folder="site" defaultPath={s.hero_image_path} aspect="aspect-[4/5]" />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel title="Sobre">
        <div className="grid gap-4">
          <Field label="Título" name="about_title" error={e.about_title}>
            <Input id="about_title" name="about_title" defaultValue={s.about_title ?? ""} maxLength={120} />
          </Field>
          <Field label="Texto" name="about_text" error={e.about_text} hint="Conte a história e a proposta da barbearia.">
            <Textarea id="about_text" name="about_text" defaultValue={s.about_text ?? ""} maxLength={2000} className="min-h-36" />
          </Field>
        </div>
      </Panel>

      <Panel title="Contato e endereço">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp" name="whatsapp" error={e.whatsapp} hint="DDD + número.">
            <Input id="whatsapp" name="whatsapp" inputMode="tel" defaultValue={formatPhone(s.whatsapp)} />
          </Field>
          <Field label="Instagram (usuário)" name="instagram" error={e.instagram}>
            <Input id="instagram" name="instagram" defaultValue={s.instagram ?? ""} placeholder="barbeariaoficial_db" />
          </Field>
          <Field label="E-mail de contato" name="email" error={e.email}>
            <Input id="email" name="email" type="email" defaultValue={s.email ?? ""} />
          </Field>
          <Field label="Contato para privacidade (LGPD)" name="privacy_contact" error={e.privacy_contact} hint="E-mail ou WhatsApp para pedidos sobre dados pessoais.">
            <Input id="privacy_contact" name="privacy_contact" defaultValue={s.privacy_contact ?? ""} />
          </Field>
          <Field label="Endereço" name="address_line" error={e.address_line} className="sm:col-span-2">
            <Input id="address_line" name="address_line" defaultValue={s.address_line ?? ""} maxLength={160} />
          </Field>
          <Field label="Cidade" name="city" error={e.city}>
            <Input id="city" name="city" defaultValue={s.city ?? ""} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="UF" name="state" error={e.state}>
              <Input id="state" name="state" defaultValue={s.state ?? ""} maxLength={40} />
            </Field>
            <Field label="País" name="country" error={e.country}>
              <Input id="country" name="country" defaultValue={s.country ?? ""} />
            </Field>
          </div>
        </div>
      </Panel>
      <div className="sticky bottom-3 z-10 flex justify-end">
        <SubmitButton size="lg" className="shadow-xl shadow-black/50">Salvar conteúdo do site</SubmitButton>
      </div>
    </form>
  )
}

function Check({ name, defaultChecked, label }: { name: string; defaultChecked?: boolean; label: string }) {
  return (
    <label className="flex items-center gap-2.5 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-[#C6A15B]" />
      {label}
    </label>
  )
}

function Del({ id, table, title }: { id: string; table: string; title: string }) {
  return <ConfirmAction trigger={<Button variant="ghost" size="icon-sm" aria-label="Remover"><Trash2 /></Button>} title={title} action={deleteRow} fields={{ id, table }} confirmLabel="Remover" destructive />
}

export function HighlightsPanel({ items }: { items: Tables<"site_highlights">[] }) {
  const reload = useReloadPreview()
  const fields = (h?: Tables<"site_highlights">) =>
    function F(s: { fieldErrors?: Record<string, string> }) {
      return (
        <>
          {h && <input type="hidden" name="id" value={h.id} />}
          <Field label="Título" name="title" error={s.fieldErrors?.title} required>
            <Input id="title" name="title" defaultValue={h?.title} maxLength={80} required />
          </Field>
          <Field label="Descrição" name="description" error={s.fieldErrors?.description}>
            <Textarea id="description" name="description" defaultValue={h?.description ?? ""} maxLength={300} />
          </Field>
          <Field label="Ordem" name="sort_order">
            <Input id="sort_order" name="sort_order" type="number" min={0} max={999} defaultValue={h?.sort_order ?? 0} />
          </Field>
          <Check name="active" defaultChecked={h?.active ?? true} label="Exibir no site" />
        </>
      )
    }
  return (
    <Panel
      title="Diferenciais"
      description="O que torna a barbearia única. Apenas fatos reais."
      actions={<FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Adicionar</Button>} title="Novo diferencial" action={saveHighlight} onSuccess={reload}>{fields()}</FormDialog>}
    >
      {items.length === 0 ? (
        <EmptyState icon={Sparkles} title="Nenhum diferencial" description="A seção fica oculta no site enquanto estiver vazia." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {items.map((h) => (
            <li key={h.id} className="flex items-start gap-3 rounded-lg border border-border px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{h.title} {!h.active && <Pill className="ml-1">Oculto</Pill>}</p>
                {h.description && <p className="line-clamp-2 text-xs text-muted-foreground">{h.description}</p>}
              </div>
              <FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label="Editar"><Pencil /></Button>} title="Editar diferencial" action={saveHighlight} onSuccess={reload}>{fields(h)}</FormDialog>
              <Del id={h.id} table="site_highlights" title="Remover diferencial?" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function GalleryPanel({ items }: { items: Tables<"gallery_images">[] }) {
  const reload = useReloadPreview()
  const fields = (g?: Tables<"gallery_images">) =>
    function F(s: { fieldErrors?: Record<string, string> }) {
      return (
        <>
          {g && <input type="hidden" name="id" value={g.id} />}
          <Field label="Imagem" error={s.fieldErrors?.image_path} required>
            <ImageUpload name="image_path" folder="galeria" defaultPath={g?.image_path} aspect="aspect-square" />
          </Field>
          <Field label="Legenda" name="caption">
            <Input id="caption" name="caption" defaultValue={g?.caption ?? ""} maxLength={140} />
          </Field>
          <Field label="Ordem" name="sort_order">
            <Input id="sort_order" name="sort_order" type="number" min={0} max={999} defaultValue={g?.sort_order ?? 0} />
          </Field>
          <Check name="active" defaultChecked={g?.active ?? true} label="Exibir no site" />
        </>
      )
    }
  return (
    <Panel
      title="Galeria"
      description="Fotos reais de cortes. A foto de menor ordem aparece em destaque no Portfólio, logo após a capa."
      actions={<FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Adicionar foto</Button>} title="Nova foto" action={saveGalleryImage} onSuccess={reload}>{fields()}</FormDialog>}
    >
      {items.length === 0 ? (
        <EmptyState icon={ImageIcon} title="Galeria vazia" description="A seção fica oculta no site enquanto não houver fotos." className="py-8" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((g) => (
            <li key={g.id} className="overflow-hidden rounded-lg border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={publicMediaUrl(g.image_path) ?? ""} alt={g.caption ?? ""} className={`aspect-square w-full object-cover ${g.active ? "" : "opacity-40"}`} />
              <div className="flex items-center gap-1 px-2 py-1">
                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{g.caption || "Sem legenda"}</span>
                <FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label="Editar"><Pencil /></Button>} title="Editar foto" action={saveGalleryImage} onSuccess={reload}>{fields(g)}</FormDialog>
                <Del id={g.id} table="gallery_images" title="Remover foto?" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function TestimonialsPanel({ items }: { items: Tables<"testimonials">[] }) {
  const reload = useReloadPreview()
  const fields = (t?: Tables<"testimonials">) =>
    function F(s: { fieldErrors?: Record<string, string> }) {
      return (
        <>
          {t && <input type="hidden" name="id" value={t.id} />}
          <Field label="Nome do cliente" name="author_name" error={s.fieldErrors?.author_name} required>
            <Input id="author_name" name="author_name" defaultValue={t?.author_name} maxLength={80} required />
          </Field>
          <Field label="Depoimento (texto real do cliente)" name="content" error={s.fieldErrors?.content} required>
            <Textarea id="content" name="content" defaultValue={t?.content} maxLength={600} required />
          </Field>
          <Field label="Ordem" name="sort_order">
            <Input id="sort_order" name="sort_order" type="number" min={0} max={999} defaultValue={t?.sort_order ?? 0} />
          </Field>
          <Check name="authorized" defaultChecked={t?.authorized} label="O cliente autorizou a publicação" />
          <Check name="published" defaultChecked={t?.published} label="Publicar no site" />
          {s.fieldErrors?.published && <p className="text-xs text-destructive">{s.fieldErrors.published}</p>}
        </>
      )
    }
  return (
    <Panel
      title="Depoimentos"
      description="Somente depoimentos reais e autorizados aparecem no site."
      actions={<FormDialog trigger={<Button size="sm" variant="outline"><Plus /> Adicionar</Button>} title="Novo depoimento" action={saveTestimonial} onSuccess={reload}>{fields()}</FormDialog>}
    >
      {items.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title="Nenhum depoimento" description="A seção fica oculta no site enquanto não houver depoimentos publicados." className="py-8" />
      ) : (
        <ul className="grid gap-2">
          {items.map((t) => (
            <li key={t.id} className="flex items-start gap-3 rounded-lg border border-border px-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">{t.author_name}</p>
                  {t.published ? <Pill tone="success">Publicado</Pill> : t.authorized ? <Pill>Autorizado</Pill> : <Pill tone="warning">Sem autorização</Pill>}
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">“{t.content}”</p>
              </div>
              <FormDialog trigger={<Button variant="ghost" size="icon-sm" aria-label="Editar"><Pencil /></Button>} title="Editar depoimento" action={saveTestimonial} onSuccess={reload}>{fields(t)}</FormDialog>
              <Del id={t.id} table="testimonials" title="Remover depoimento?" />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
