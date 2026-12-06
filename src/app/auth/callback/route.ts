import { NextResponse, type NextRequest } from "next/server"
import type { EmailOtpType } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"

// Retorno dos links enviados por e-mail (primeiro acesso e redefinição de senha).
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const nextParam = url.searchParams.get("next") ?? "/admin"
  const next = nextParam.startsWith("/admin") && !nextParam.startsWith("//") ? nextParam : "/admin"
  const supabase = await createClient()

  const code = url.searchParams.get("code")
  const tokenHash = url.searchParams.get("token_hash")
  const type = url.searchParams.get("type") as EmailOtpType | null

  let ok = false
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error
  }

  const target = new URL(ok ? next : "/admin/login?erro=link", url.origin)
  return NextResponse.redirect(target)
}
