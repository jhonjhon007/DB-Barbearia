import { Skeleton } from "@/components/ui/skeleton"

// Exibido enquanto a página do painel carrega dados no servidor (evita tela parada ao trocar de módulo).
export default function PainelLoading() {
  return (
    <div role="status" aria-label="Carregando" className="db-fade grid gap-6">
      <div className="grid gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <div className="grid gap-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  )
}
