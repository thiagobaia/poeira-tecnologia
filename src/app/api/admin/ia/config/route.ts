import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { systemPromptTenant, systemPromptSuporte } = await request.json()

  await prisma.iAConfig.upsert({
    where: { id: "singleton" },
    update: { systemPromptTenant, systemPromptSuporte },
    create: { id: "singleton", systemPromptTenant, systemPromptSuporte },
  })

  return NextResponse.json({ message: "Configuração salva!" })
}
