import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"

/** Remove a imagem antiga do bucket quando ela foi trocada ou removida. Falha silenciosa (não bloqueia o salvamento). */
export async function removeReplacedImage(supabase: SupabaseClient, oldPath: string | null | undefined, newPath: string | null | undefined) {
  if (oldPath && oldPath !== newPath) {
    const { error } = await supabase.storage.from("public-media").remove([oldPath])
    if (error) console.error("[storage] remove", error.message)
  }
}

/** Aceita apenas caminhos do nosso bucket gerados pelo upload (pasta/uuid.ext). */
export function sanitizeImagePath(v: FormDataEntryValue | null, folder: string): string | null {
  const s = typeof v === "string" ? v.trim() : ""
  if (!s) return null
  const re = new RegExp(`^${folder}/[0-9a-f-]{36}\\.(jpg|png|webp|avif)$`)
  return re.test(s) ? s : null
}
