import type { NextRequest } from "next/server"
import { updateSession } from "@/lib/supabase/proxy"

export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  // Só o painel e o retorno de autenticação precisam de sessão; o site público fica leve.
  matcher: ["/admin/:path*", "/auth/:path*"],
}
