import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards"
import { conversasEsperandoEquipe } from "@/lib/suporte-chamados"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

/** Conversas de suporte com mensagem que a equipe ainda não abriu. */
export async function GET() {
  try {
    const s = await requireSuperAdminOrAtendenteAction()
    const n = await conversasEsperandoEquipe(s.user.role === "SUPER_ADMIN" ? undefined : "SUPORTE")
    return NextResponse.json({ n }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ n: 0 })
  }
}
