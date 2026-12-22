import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { DashboardBackLink } from "@/components/admin/dashboard-back-link";
import { SubscriptionStatus } from "@/generated/prisma/client";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function AdminDashboardTicketMedioPage() {
  await requireSuperAdmin();

  const agora = new Date();

  const subs = await prisma.subscription.findMany({
    where: {
      status: SubscriptionStatus.ATIVA,
      OR: [{ cortesiaAte: null }, { cortesiaAte: { lte: agora } }],
    },
    select: {
      precoPagoNoMomento: true,
      plan: { select: { id: true, nome: true } },
    },
  });

  const porPlano = new Map<
    string,
    { nome: string; quantidade: number; total: number; valores: number[] }
  >();
  for (const s of subs) {
    const chave = s.plan.id;
    const atual = porPlano.get(chave);
    const preco = Number(s.precoPagoNoMomento);
    if (atual) {
      atual.quantidade += 1;
      atual.total += preco;
      atual.valores.push(preco);
    } else {
      porPlano.set(chave, {
        nome: s.plan.nome,
        quantidade: 1,
        total: preco,
        valores: [preco],
      });
    }
  }

  const planosArray = [...porPlano.values()]
    .map((p) => ({
      ...p,
      medio: p.total / p.quantidade,
    }))
    .sort((a, b) => b.total - a.total);

  const totalMrr = planosArray.reduce((acc, p) => acc + p.total, 0);
  const totalClientes = subs.length;
  const ticketGeral = totalClientes > 0 ? totalMrr / totalClientes : 0;

  return (
    <AdminPageShell
      title="Ticket médio"
      description="Detalhamento do valor médio por plano ativo."
      eyebrow="Dashboard"
      actions={<DashboardBackLink />}
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <AdminCard static className="p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Ticket médio geral
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-[var(--color-accent)]">
            {formatarMoeda(ticketGeral)}
          </p>
        </AdminCard>
        <AdminCard static className="p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            Clientes pagantes
          </p>
          <p className="mt-2 font-display text-3xl font-bold">
            {totalClientes}
          </p>
        </AdminCard>
        <AdminCard static className="p-5">
          <p className="text-xs uppercase tracking-widest text-muted">
            MRR total
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600">
            {formatarMoeda(totalMrr)}
          </p>
        </AdminCard>
      </div>

      <AdminCard static className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-border text-muted">
                <th className="px-4 py-3 font-medium">Plano</th>
                <th className="px-4 py-3 font-medium">Clientes</th>
                <th className="px-4 py-3 font-medium">Total MRR</th>
                <th className="px-4 py-3 font-medium">Ticket médio</th>
                <th className="px-4 py-3 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody>
              {planosArray.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-muted"
                  >
                    Nenhum plano com assinaturas ativas.
                  </td>
                </tr>
              ) : (
                planosArray.map((p) => (
                  <tr key={p.nome} className="border-b border-border/70">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {p.nome}
                    </td>
                    <td className="px-4 py-3">{p.quantidade}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">
                      {formatarMoeda(p.total)}
                    </td>
                    <td className="px-4 py-3">{formatarMoeda(p.medio)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href="/admin/planos"
                        className="rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-foreground/5"
                      >
                        Ver plano
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </AdminPageShell>
  );
}
