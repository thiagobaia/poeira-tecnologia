import { prisma } from "@/lib/prisma"
import { matchFAQ } from "@/lib/ia/match-faq"

export async function getIAConfig() {
  return prisma.iAConfig.findUnique({ where: { id: "singleton" } })
}

/** @deprecated Prefer matchFAQ + responderPergunta; mantido para compat. */
export async function buscarFAQRelevante(pergunta: string): Promise<{
  id: string
  pergunta: string
  resposta: string
} | null> {
  const faqs = await prisma.iAFAQ.findMany({
    where: { ativo: true },
    select: { id: true, pergunta: true, resposta: true },
    orderBy: { usos: "desc" },
  })
  return matchFAQ(pergunta, faqs)
}

export async function registrarLog({
  tipo,
  accountId,
  pergunta,
  resposta,
  usouFAQ,
  faqId,
  tokensUsados,
}: {
  tipo: string
  accountId?: string | null
  pergunta: string
  resposta: string
  usouFAQ: boolean
  faqId?: string
  tokensUsados?: number
}) {
  await prisma.iALog.create({
    data: {
      tipo,
      accountId: accountId ?? null,
      pergunta,
      resposta,
      usouFAQ,
      faqId,
      tokensUsados: tokensUsados ?? null,
    },
  })

  if (faqId) {
    await prisma.iAFAQ.update({
      where: { id: faqId },
      data: { usos: { increment: 1 } },
    })
  }
}
