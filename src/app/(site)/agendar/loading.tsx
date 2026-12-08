import { Skeleton } from "@/components/ui/skeleton"

export default function AgendarLoading() {
  return (
    <div role="status" aria-label="Carregando" className="mx-auto grid min-h-[80svh] max-w-4xl content-start gap-6 px-4 pt-28 pb-20 sm:px-6">
      <Skeleton className="h-9 w-64" />
      <div className="grid grid-cols-5 gap-1.5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-1" />)}</div>
      {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      <span className="sr-only">Carregando…</span>
    </div>
  )
}
