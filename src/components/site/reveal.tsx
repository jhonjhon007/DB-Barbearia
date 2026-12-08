"use client"

import * as React from "react"
import { usePathname } from "next/navigation"

/**
 * Revelação ao rolar (fade-up) para elementos com `data-reveal`, sem dependências.
 * - Sem JavaScript, tudo aparece normalmente (o estado oculto só existe depois que este componente roda).
 * - O que já está na tela ao carregar é marcado como visível antes de ativar o efeito: não pisca.
 * - Respeita "reduzir movimento" do sistema (o CSS desliga o efeito).
 * Atraso sequencial: `style={{ "--reveal-delay": "120ms" }}`.
 */
export function RevealOnScroll() {
  const pathname = usePathname()
  React.useEffect(() => {
    const root = document.documentElement
    const pending = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])"))
    const vh = window.innerHeight
    for (const el of pending) {
      const r = el.getBoundingClientRect()
      if (r.top < vh && r.bottom > 0) el.dataset.shown = ""
    }
    root.dataset.revealOn = ""
    if (!("IntersectionObserver" in window)) {
      pending.forEach((el) => (el.dataset.shown = ""))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            ;(e.target as HTMLElement).dataset.shown = ""
            io.unobserve(e.target)
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    )
    pending.filter((el) => !("shown" in el.dataset)).forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [pathname])
  return null
}
