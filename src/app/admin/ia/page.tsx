import { requireSuperAdmin } from "@/lib/auth-guards"
import { prisma } from "@/lib/prisma"
import { AdminIAShell } from "@/components/admin/admin-ia-shell"

/** Estimativa grosseira Haiku (média input/output) — só exibição admin. */
const CUSTO_USD_POR_MTOK = 1.5

export default async function AdminIAPage() {
  await requireSuperAdmin()

  const [iaConfig, faqs, totalLogs, logsRecentes, topPerguntas, logsComFAQ, tokensAgg] =
    await Promise.all([
      prisma.iAConfig.findUnique({ where: { id: "singleton" } }),
      prisma.iAFAQ.findMany({ orderBy: [{ ativo: "desc" }, { usos: "desc" }] }),
      prisma.iALog.count(),
      prisma.iALog.findMany({
        orderBy: { criadoEm: "desc" },
        take: 500,
        select: {
          id: true,
          tipo: true,
          pergunta: true,
          resposta: true,
          usouFAQ: true,
          tokensUsados: true,
          criadoEm: true,
          accountId: true,
        },
      }),
      prisma.iALog.groupBy({
        by: ["pergunta"],
        _count: { pergunta: true },
        orderBy: { _count: { pergunta: "desc" } },
        take: 10,
        where: {
          criadoEm: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.iALog.count({ where: { usouFAQ: true } }),
      prisma.iALog.aggregate({
        _sum: { tokensUsados: true },
        _count: { tokensUsados: true },
      }),
    ])

  const taxaFAQ = totalLogs > 0 ? Math.round((logsComFAQ / totalLogs) * 100) : 0
  const totalTokens = tokensAgg._sum.tokensUsados ?? 0
  const logsComTokens = tokensAgg._count.tokensUsados ?? 0
  const custoEstimadoUsd =
    totalTokens > 0 ? (totalTokens / 1_000_000) * CUSTO_USD_POR_MTOK : null

  return (
    <AdminIAShell
      iaConfig={iaConfig}
      faqs={faqs}
      totalLogs={totalLogs}
      logsRecentes={logsRecentes}
      topPerguntas={topPerguntas.map((p) => ({
        pergunta: p.pergunta,
        total: p._count.pergunta,
      }))}
      taxaFAQ={taxaFAQ}
      logsComFAQ={logsComFAQ}
      totalTokens={totalTokens}
      logsComTokens={logsComTokens}
      custoEstimadoUsd={custoEstimadoUsd}
    />
  )
}
