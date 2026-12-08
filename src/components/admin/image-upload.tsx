"use client"

import * as React from "react"
import { ImagePlus, Loader2, X } from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { publicMediaUrl } from "@/lib/supabase/env"
import { Button } from "@/components/ui/button"

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"]
const MAX = 5 * 1024 * 1024

/**
 * Envia a imagem para o bucket público e grava o caminho num campo oculto (name).
 * O arquivo antigo é removido pela Server Action ao salvar.
 */
export function ImageUpload({
  name,
  folder,
  defaultPath,
  aspect = "aspect-[4/3]",
  label = "Enviar imagem",
  onChange,
}: {
  name: string
  folder: string
  defaultPath?: string | null
  aspect?: string
  label?: string
  /** Avisado quando a imagem é enviada, trocada ou removida (ex.: pré-visualização ao vivo). */
  onChange?: (path: string) => void
}) {
  const [path, setPathState] = React.useState(defaultPath ?? "")
  const setPath = (p: string) => {
    setPathState(p)
    onChange?.(p)
  }
  const [busy, setBusy] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  async function onFile(file: File) {
    if (!TYPES.includes(file.type)) return toast.error("Use uma imagem JPG, PNG, WEBP ou AVIF.")
    if (file.size > MAX) return toast.error("A imagem deve ter no máximo 5 MB.")
    setBusy(true)
    try {
      const ext = file.type.split("/")[1].replace("jpeg", "jpg")
      const newPath = `${folder}/${crypto.randomUUID()}.${ext}`
      const { error } = await createClient().storage.from("public-media").upload(newPath, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      })
      if (error) throw error
      setPath(newPath)
    } catch {
      toast.error("Não foi possível enviar a imagem. Tente novamente.")
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const url = publicMediaUrl(path)
  return (
    <div className="grid gap-2">
      <input type="hidden" name={name} value={path} />
      <div className={`relative overflow-hidden rounded-lg border border-dashed border-input bg-muted/40 ${aspect}`}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Pré-visualização" className="size-full object-cover" />
        ) : (
          <button type="button" onClick={() => inputRef.current?.click()} className="grid size-full place-items-center text-muted-foreground hover:text-foreground">
            <span className="grid justify-items-center gap-1 text-xs">
              <ImagePlus className="size-6" />
              {label}
            </span>
          </button>
        )}
        {busy && (
          <div className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="size-6 animate-spin text-gold" />
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
          <ImagePlus /> {url ? "Trocar" : label}
        </Button>
        {url && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setPath("")} disabled={busy}>
            <X /> Remover
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void onFile(f)
        }}
      />
    </div>
  )
}
