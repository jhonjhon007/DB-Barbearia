// Remonta a cada navegação do painel: o conteúdo entra com um fade-up curto (CSS; desligado com "reduzir movimento").
export default function PainelTemplate({ children }: { children: React.ReactNode }) {
  return <div className="db-page">{children}</div>
}
