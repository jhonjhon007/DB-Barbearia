import { NextResponse, type NextRequest } from "next/server"
import { createServerClient } from "@supabase/ssr"
import type { Database } from "@/lib/database.types"
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env"

// Rotas do painel que não exigem sessão.
const PUBLIC_ADMIN = ["/admin/login", "/admin/primeiro-acesso", "/admin/acesso"]

/**
 * Renova a sessão (cookies) e faz a checagem otimista de acesso ao painel.
 * A autorização real (proprietário) é verificada no servidor em cada página e
 * ação, e no banco pela RLS.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return response

  const supabase = createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v))
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims?.sub)
  const path = request.nextUrl.pathname

  if (path.startsWith("/admin") && !signedIn && !PUBLIC_ADMIN.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone()
    url.pathname = "/admin/login"
    url.search = ""
    if (path !== "/admin") url.searchParams.set("next", path)
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    return redirect
  }
  return response
}
