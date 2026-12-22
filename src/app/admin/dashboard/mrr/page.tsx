import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardAssinaturasList } from "@/components/admin/dashboard-assinaturas-list";
import { SubscriptionStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";

type SearchParams = Promise<{ visao?: string }>;

export default async function AdminDashboardMrrPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireSuperAdmin();
  const params = await searchParams;
  const eAnual = params.visao === "arr";

  const agora = new Date();

  const subs = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ATIVA,
      OR: [{ cortesiaAte: null }, { cortesiaAte: { lte: agora } }],
    },
    orderBy: { criadaEm: "desc" },
    select: {
      id: true,
      precoPagoNoMomento: true,
      criadaEm: true,
      proximaCobranca: true,
      cortesiaAte: true,
      account: { select: { id: true, nome: true, email: true } },
      plan: { select: { nome: true } },
    },
  });

  const cortesiaCount = await prisma.subscription.count({
    where: {
      status: SubscriptionStatus.ATIVA,
      cortesiaAte: { gt: agora },
    },
  });

  const mrr = subs.reduce((acc, s) => acc + Number(s.precoPagoNoMomento), 0);
  const total = eAnual ? mrr * 12 : mrr;

  const items = subs.map((s) => ({
    id: s.id,
    accountId: s.account.id,
    nome: s.account.nome,
    email: s.account.email,
    plano: s.plan.nome,
    valor: Number(s.precoPagoNoMomento),
    valorFormatado: formatarMoeda(
      eAnual
        ? Number(s.precoPagoNoMomento) * 12
        : Number(s.precoPagoNoMomento),
    ),
    desde: s.criadaEm.toISOString(),
    proximaCobranca: s.proximaCobranca?.toISOString() ?? null,
  }));

  return (
    <AdminPageShell
      title={eAnual ? "ARR — Receita anual recorrente" : "MRR — Receita mensal recorrente"}
      description={
        eAnual
          ? "Projeção anual das assinaturas ativas pagantes."
          : "Todas as assinaturas ativas pagantes (excluindo cortesias)."
      }
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            {eAnual ? "ARR" : "MRR"}
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600">
            {formatarMoeda(total)}
          </p>
        </div>
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Assinaturas ativas
          </p>
          <p className="mt-2 font-display text-3xl font-bold">{subs.length}</p>
        </div>
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Em cortesia (excluídas)
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-muted">
            {cortesiaCount}
          </p>
        </div>
      </div>

      <DashboardAssinaturasList items={items} anual={eAnual} />
    </AdminPageShell>
  );
}
