// Apenas valores públicos (URL do projeto e chave publishable). Nenhum segredo no front.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""
// Endereço público: produção usa NEXT_PUBLIC_SITE_URL; nas prévias da Vercel (sem essa variável) usa o endereço
// estável da branch, para que links de e-mail do Auth e o canonical não apontem para localhost.
const vercelHost = process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL || process.env.VERCEL_BRANCH_URL || process.env.NEXT_PUBLIC_VERCEL_URL || process.env.VERCEL_URL
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")).replace(/\/$/, "")

export function assertSupabaseEnv() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("Configuração ausente: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.")
  }
}

export function publicMediaUrl(path: string | null | undefined) {
  if (!path) return null
  return `${SUPABASE_URL}/storage/v1/object/public/public-media/${path}`
}
