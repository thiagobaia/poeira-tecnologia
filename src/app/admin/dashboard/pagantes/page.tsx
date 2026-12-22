import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardContasList } from "@/components/admin/dashboard-contas-list";
import { AccountStatus, SubscriptionStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export default async function AdminDashboardPagantesPage() {
  await requireSuperAdmin();

  const contas = await prisma.account.findMany({
    where: { isDemo: false, status: AccountStatus.ATIVO },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      nome: true,
      email: true,
      createdAt: true,
      subscriptions: {
        where: { status: SubscriptionStatus.ATIVA },
        select: {
          precoPagoNoMomento: true,
          proximaCobranca: true,
          cortesiaAte: true,
          plan: { select: { nome: true } },
        },
      },
    },
  });

  const items = contas.map((c) => {
    const sub = c.subscriptions[0];
    return {
      id: c.id,
      nome: c.nome,
      email: c.email,
      badge: sub?.plan.nome ?? "—",
      valor: sub ? formatarMoeda(sub.precoPagoNoMomento.toString()) : "—",
      criadoEm: c.createdAt.toISOString(),
      detalhe:
        sub?.cortesiaAte && sub.cortesiaAte > new Date()
          ? "Em cortesia"
          : sub?.proximaCobranca
            ? `Próx: ${sub.proximaCobranca.toLocaleDateString("pt-BR")}`
            : "",
    };
  });

  return (
    <AdminPageShell
      title="Clientes pagantes"
      description="Contas com assinatura ativa."
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <DashboardContasList
        items={items}
        colunaExtraLabel="Plano · valor"
        colunaExtraSecundaria="Próxima cobrança"
      />
    </AdminPageShell>
  );
}
