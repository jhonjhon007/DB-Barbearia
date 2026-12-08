"use client"

import * as React from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react"

export type GalleryItem = { id: string; src: string; caption: string | null; width?: number; height?: number }

type Tile = { item: GalleryItem; index: number; className?: string; sizes: string; featured?: boolean; delay?: number }

/**
 * Galeria com ampliação (dialog nativo: Esc fecha, setas navegam). A foto ampliada não é cortada.
 * layout "featured": 1ª foto em destaque (portfólio) + demais em grade + cartão de chamada (`aside`).
 */
export function Gallery({ items, layout = "grid", aside }: { items: GalleryItem[]; layout?: "grid" | "featured"; aside?: React.ReactNode }) {
  const ref = React.useRef<HTMLDialogElement>(null)
  const [index, setIndex] = React.useState<number | null>(null)
  const current = index === null ? null : items[index]
  const open = (i: number) => {
    setIndex(i)
    ref.current?.showModal()
  }
  const close = () => ref.current?.close()
  const step = React.useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length])

  const tile = ({ item: g, index: i, className, sizes, featured, delay = 0 }: Tile) => (
    <button
      key={g.id}
      type="button"
      onClick={() => open(i)}
      data-reveal="zoom"
      style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}
      className={`group relative block w-full overflow-hidden rounded-xl border border-white/5 bg-card text-left focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none ${className ?? "aspect-[4/5]"}`}
      aria-label={`Ampliar foto: ${g.caption || "trabalho da DB Barbearia"}`}
    >
      <Image src={g.src} alt={g.caption || "Trabalho da DB Barbearia"} fill sizes={sizes} className="object-cover object-[50%_25%] transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-gold/0 ring-inset transition-[box-shadow] duration-300 group-hover:ring-gold/50" />
      {g.caption && (
        <span className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent leading-snug ${featured ? "p-5 pt-16 text-base sm:p-6 sm:text-lg" : "p-3 pt-10 text-xs sm:text-sm"}`}>
          {featured && <span className="mb-1.5 block text-xs font-medium tracking-[0.25em] text-gold uppercase">Destaque</span>}
          {g.caption}
        </span>
      )}
      <span aria-hidden className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/50 opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
        <Expand className="size-4" />
      </span>
    </button>
  )

  return (
    <>
      {layout === "featured" && items.length > 0 ? (
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          {tile({ item: items[0], index: 0, featured: true, sizes: "(min-width:1024px) 640px, 100vw", className: "aspect-[4/5]" })}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-rows-2">
            {items.slice(1, aside ? 4 : 5).map((g, k) => tile({ item: g, index: k + 1, sizes: "(min-width:1024px) 300px, 50vw", className: "aspect-[4/5] lg:aspect-auto lg:h-full", delay: (k + 1) * 110 }))}
            {aside && (
              <div data-reveal="zoom" style={{ "--reveal-delay": "440ms" } as React.CSSProperties} className="flex aspect-[4/5] min-w-0 flex-col justify-end rounded-xl [&_[data-slot=button]]:h-auto [&_[data-slot=button]]:min-h-10 [&_[data-slot=button]]:w-full [&_[data-slot=button]]:py-2 [&_[data-slot=button]]:whitespace-normal [&_[data-slot=button]]:text-center border border-gold/25 bg-[radial-gradient(ellipse_at_top,rgba(198,161,91,0.18),transparent_70%)] bg-card p-4 sm:p-6 lg:aspect-auto lg:h-full">
                {aside}
              </div>
            )}
          </div>
          {items.length > (aside ? 4 : 5) && (
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 lg:col-span-2">
              {items.slice(aside ? 4 : 5).map((g, k) => <li key={g.id}>{tile({ item: g, index: k + (aside ? 4 : 5), sizes: "(min-width:768px) 25vw, 50vw", delay: (k % 4) * 90 })}</li>)}
            </ul>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
          {items.map((g, i) => <li key={g.id}>{tile({ item: g, index: i, sizes: "(min-width:768px) 25vw, 50vw", delay: (i % 4) * 90 })}</li>)}
        </ul>
      )}

      <dialog
        ref={ref}
        onClose={() => setIndex(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1)
          if (e.key === "ArrowLeft") step(-1)
        }}
        aria-label={current?.caption || "Foto ampliada"}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-foreground backdrop:bg-black/80"
      >
        {current && (
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 px-4 py-16" onClick={(e) => e.target === e.currentTarget && close()}>
            <div className="relative h-full w-full max-w-4xl">
              <Image key={current.id} src={current.src} alt={current.caption || "Trabalho da DB Barbearia"} fill sizes="100vw" className="object-contain" />
            </div>
            {current.caption && <p className="max-w-xl text-center text-sm text-muted-foreground">{current.caption}</p>}
            <button type="button" onClick={close} aria-label="Fechar" autoFocus className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X className="size-5" /></button>
            {items.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Foto anterior" className="absolute top-1/2 left-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronLeft className="size-5" /></button>
                <button type="button" onClick={() => step(1)} aria-label="Próxima foto" className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20"><ChevronRight className="size-5" /></button>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}
