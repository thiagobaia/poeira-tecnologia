import { auth } from "@/lib/auth"
import { comRespostaNova } from "@/lib/suporte-chamados"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

/** Quantas conversas de suporte têm resposta nova (bolinha do menu). */
export async function GET() {
  const session = await auth()
  if (!session?.user?.accountId) return NextResponse.json({ n: 0 })
  const novas = await comRespostaNova(session.user.accountId)
  return NextResponse.json({ n: novas.length, id: novas[0] ?? null }, { headers: { "Cache-Control": "no-store" } })
}
