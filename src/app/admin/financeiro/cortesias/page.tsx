import { AdminCortesiasShell } from "@/components/admin/admin-cortesias-shell";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminFinanceiroCortesiasPage() {
  await requireSuperAdmin();

  const recentes = await prisma.cortesia.findMany({
    orderBy: { criadoEm: "desc" },
    take: 200,
    include: {
      subscription: {
        select: {
          account: { select: { nome: true, email: true } },
          plan: { select: { nome: true } },
        },
      },
      account: { select: { nome: true, email: true } },
    },
  });

  const adminIds = [...new Set(recentes.map((c) => c.aplicadoPor))];
  const admins =
    adminIds.length === 0
      ? []
      : await prisma.user.findMany({
          where: { id: { in: adminIds } },
          select: { id: true, nome: true, email: true },
        });
  const adminPorId = new Map(admins.map((a) => [a.id, a]));

  return (
    <AdminPageShell
      title="Cortesias"
      description="Cortesia real por tipo (plano / pacote / ferramenta / serviço). Nunca gera receita."
    >
      <AdminCortesiasShell
        historico={recentes.map((c) => {
          const admin = adminPorId.get(c.aplicadoPor);
          const conta =
            c.account ??
            c.subscription?.account ??
            { nome: "Conta removida", email: "—" };
          const itemNome =
            c.itemNome ??
            c.subscription?.plan?.nome ??
            "—";
          return {
            id: c.id,
            tipo: c.tipo,
            meses: c.meses,
            motivo: c.motivo,
            criadoEm: c.criadoEm.toISOString(),
            proximaCobrancaNova: c.proximaCobrancaNova?.toISOString() ?? null,
            clienteNome: conta.nome,
            clienteEmail: conta.email,
            itemNome,
            aplicadoPorNome: admin?.nome ?? "Admin",
            aplicadoPorEmail: admin?.email ?? c.aplicadoPor,
            valorIsentado:
              c.valorIsentado != null ? Number(c.valorIsentado) : null,
          };
        })}
      />
    </AdminPageShell>
  );
}
