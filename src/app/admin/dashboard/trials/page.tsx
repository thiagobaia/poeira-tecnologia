import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardTrialsList } from "@/components/admin/dashboard-trials-list";
import { AccountStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

type SearchParams = Promise<{ filtro?: string }>;

export default async function AdminDashboardTrialsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireSuperAdmin();
  const { filtro } = await searchParams;
  const agora = new Date();
  const em24h = new Date(agora.getTime() + 24 * 60 * 60 * 1000);

  const trials = await prisma.account.findMany({
    where: {
      isDemo: false,
      status: AccountStatus.TRIAL,
      trialExpiraEm: { gt: agora },
      ...(filtro === "vencendo" ? { trialExpiraEm: { gte: agora, lte: em24h } } : {}),
    },
    orderBy: { trialExpiraEm: "asc" },
    select: {
      id: true,
      nome: true,
      email: true,
      createdAt: true,
      trialExpiraEm: true,
    },
  });

  const items = trials.map((t) => {
    const diasRestantes = t.trialExpiraEm
      ? Math.max(
          0,
          Math.ceil(
            (t.trialExpiraEm.getTime() - agora.getTime()) /
              (1000 * 60 * 60 * 24),
          ),
        )
      : 0;
    return {
      id: t.id,
      nome: t.nome,
      email: t.email,
      criadoEm: t.createdAt.toISOString(),
      trialExpiraEm: t.trialExpiraEm?.toISOString() ?? null,
      diasRestantes,
    };
  });

  return (
    <AdminPageShell
      title={filtro === "vencendo" ? "Trials vencendo em 24h" : "Trials ativos"}
      description={
        filtro === "vencendo"
          ? "Contas em trial que expiram nas próximas 24 horas."
          : "Contas em período de teste ativo."
      }
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <DashboardTrialsList items={items} />
    </AdminPageShell>
  );
}
