import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { DashboardContasList } from "@/components/admin/dashboard-contas-list";
import { AccountStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminDashboardConversaoPage() {
  await requireSuperAdmin();

  const agora = new Date();
  const inicioMesAnterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const fimMesAnterior = new Date(agora.getFullYear(), agora.getMonth(), 0, 23, 59, 59);

  const [contasMesAnterior, convertidas] = await Promise.all([
    prisma.account.findMany({
      where: {
        isDemo: false,
        createdAt: { gte: inicioMesAnterior, lte: fimMesAnterior },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nome: true,
        email: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.account.findMany({
      where: {
        isDemo: false,
        status: AccountStatus.ATIVO,
        createdAt: { gte: inicioMesAnterior, lte: fimMesAnterior },
      },
      select: { id: true },
    }),
  ]);

  const idsConvertidas = new Set(convertidas.map((c) => c.id));
  const total = contasMesAnterior.length;
  const totalConvertidas = convertidas.length;
  const taxa = total > 0 ? Math.round((totalConvertidas / total) * 100) : 0;

  const items = contasMesAnterior.map((c) => ({
    id: c.id,
    nome: c.nome,
    email: c.email,
    badge: idsConvertidas.has(c.id) ? "Convertido" : c.status,
    detalhe: idsConvertidas.has(c.id) ? "✓ Virou cliente" : "Não converteu",
    criadoEm: c.createdAt.toISOString(),
  }));

  return (
    <AdminPageShell
      title="Conversão trial → pagante"
      description={`Contas criadas no mês anterior — quem converteu vs quem não.`}
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Taxa de conversão
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-[var(--color-accent)]">
            {taxa}%
          </p>
        </div>
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Convertidas
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600">
            {totalConvertidas}
          </p>
        </div>
        <div className="admin-card admin-card--static p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Total de contas
          </p>
          <p className="mt-2 font-display text-3xl font-bold">{total}</p>
        </div>
      </div>

      <DashboardContasList
        items={items}
        colunaExtraLabel="Status"
        colunaExtraSecundaria="Conversão"
      />
    </AdminPageShell>
  );
}
