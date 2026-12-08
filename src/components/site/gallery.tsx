"use client"

import * as React from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

export type GalleryItem = { id: string; src: string; caption: string | null; width?: number; height?: number }

/** Grade da galeria com ampliação (dialog nativo: Esc fecha, setas navegam). A foto ampliada não é cortada. */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const ref = React.useRef<HTMLDialogElement>(null)
  const [index, setIndex] = React.useState<number | null>(null)
  const current = index === null ? null : items[index]
  const open = (i: number) => {
    setIndex(i)
    ref.current?.showModal()
  }
  const close = () => ref.current?.close()
  const step = React.useCallback((d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length])

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        {items.map((g, i) => (
          <li key={g.id}>
            <button type="button" onClick={() => open(i)} className="group relative block aspect-[4/5] w-full overflow-hidden rounded-xl bg-card text-left focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none" aria-label={`Ampliar foto: ${g.caption || "trabalho da DB Barbearia"}`}>
              <Image src={g.src} alt={g.caption || "Trabalho da DB Barbearia"} fill sizes="(min-width:768px) 25vw, 50vw" className="object-cover object-[50%_30%] transition-transform duration-500 group-hover:scale-105" />
              {g.caption && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 p-3 pt-8 text-xs leading-snug sm:text-sm">{g.caption}</span>}
            </button>
          </li>
        ))}
      </ul>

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
