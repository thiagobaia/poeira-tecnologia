import { requireSuperAdminAction } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const faqs = await prisma.iAFAQ.findMany({
    orderBy: [{ ativo: "desc" }, { usos: "desc" }],
  })

  return NextResponse.json({ faqs })
}

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction()
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { pergunta, resposta, categoria } = await request.json()

  const faq = await prisma.iAFAQ.create({
    data: { pergunta, resposta, categoria: categoria || null },
  })

  return NextResponse.json({ faq })
}
