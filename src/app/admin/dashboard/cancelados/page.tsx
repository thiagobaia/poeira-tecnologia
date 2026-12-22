import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardContasList } from "@/components/admin/dashboard-contas-list";
import { AccountStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminDashboardCanceladosPage() {
  await requireSuperAdmin();

  const contas = await prisma.account.findMany({
    where: {
      isDemo: false,
      status: { in: [AccountStatus.CANCELADO, AccountStatus.VENCIDO] },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nome: true,
      email: true,
      status: true,
      createdAt: true,
      desativadaEm: true,
      excluidaEm: true,
    },
  });

  const items = contas.map((c) => {
    const ref = c.desativadaEm ?? c.excluidaEm ?? c.createdAt;
    return {
      id: c.id,
      nome: c.nome,
      email: c.email,
      badge:
        c.status === AccountStatus.CANCELADO ? "Cancelado" : "Trial vencido",
      detalhe: `Última mudança em ${ref.toLocaleDateString("pt-BR")}`,
      criadoEm: c.createdAt.toISOString(),
    };
  });

  return (
    <AdminPageShell
      title="Contas canceladas ou vencidas"
      description="Contas que saíram — cancelamentos e trials que expiraram sem conversão."
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <DashboardContasList
        items={items}
        colunaExtraLabel="Motivo"
        colunaExtraSecundaria="Detalhe"
      />
    </AdminPageShell>
  );
}
