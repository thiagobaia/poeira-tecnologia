import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardContasList } from "@/components/admin/dashboard-contas-list";
import { DashboardPeriodoTabs } from "@/components/admin/dashboard-periodo-tabs";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

type SearchParams = Promise<{ periodo?: string }>;

export default async function AdminDashboardNovosPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireSuperAdmin();
  const { periodo = "hoje" } = await searchParams;

  const agora = new Date();
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const inicio =
    periodo === "mes"
      ? new Date(agora.getFullYear(), agora.getMonth(), 1)
      : periodo === "semana"
        ? new Date(hoje.getTime() - 7 * 24 * 60 * 60 * 1000)
        : hoje;

  const contas = await prisma.account.findMany({
    where: { isDemo: false, createdAt: { gte: inicio } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nome: true,
      email: true,
      status: true,
      createdAt: true,
    },
  });

  const items = contas.map((c) => ({
    id: c.id,
    nome: c.nome,
    email: c.email,
    badge: c.status,
    criadoEm: c.createdAt.toISOString(),
  }));

  return (
    <AdminPageShell
      title="Novas contas"
      description="Contas criadas no período selecionado."
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <div className="mb-5">
        <DashboardPeriodoTabs
          basePath="/admin/dashboard/novos"
          param="periodo"
          atual={periodo}
          opcoes={[
            { valor: "hoje", label: "Hoje" },
            { valor: "semana", label: "Últimos 7 dias" },
            { valor: "mes", label: "Mês atual" },
          ]}
        />
      </div>

      <DashboardContasList items={items} colunaExtraLabel="Status" />
    </AdminPageShell>
  );
}
