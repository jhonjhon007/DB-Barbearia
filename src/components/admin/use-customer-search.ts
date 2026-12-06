"use client"

import * as React from "react"
import { searchCustomers } from "@/app/admin/(painel)/agendamentos/actions"

export type CustomerHit = { id: string; full_name: string; phone: string }

/** Busca com debounce; o resultado só vale para a consulta que o gerou (sem corrida entre respostas). */
export function useCustomerSearch(q: string, exclude?: string): CustomerHit[] {
  const term = q.trim()
  const [res, setRes] = React.useState<{ term: string; list: CustomerHit[] }>({ term: "", list: [] })
  React.useEffect(() => {
    if (term.length < 2) return
    let alive = true
    const t = setTimeout(() => {
      searchCustomers(term).then((list) => alive && setRes({ term, list }))
    }, 250)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [term])
  if (term.length < 2 || res.term !== term) return []
  return exclude ? res.list.filter((x) => x.id !== exclude) : res.list
}
