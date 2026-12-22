import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { FerramentaVendasTable } from "@/components/admin/ferramenta-vendas-table";
import { prisma } from "@/lib/prisma";

export default async function AdminFerramentasVendasPage() {
  const [compras, ferramentas] = await Promise.all([
    prisma.compraFerramenta.findMany({
      orderBy: { criadoEm: "desc" },
      include: {
        account: { select: { nome: true, email: true } },
        ferramenta: { select: { id: true, nome: true } },
      },
    }),
    prisma.ferramenta.findMany({
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);

  return (
    <AdminPageShell
      title="Vendas de ferramentas"
      description="Compras de ferramentas digitais em todas as contas."
    >
      <FerramentaVendasTable
        vendas={compras.map((c) => ({
          id: c.id,
          email: c.account.email,
          clienteNome: c.account.nome,
          ferramentaId: c.ferramenta.id,
          ferramentaNome: c.ferramenta.nome,
          valorPago: c.valorPago.toString(),
          metodoPagamento: c.metodoPagamento,
          status: c.status,
          criadoEm: c.criadoEm.toISOString(),
        }))}
        ferramentas={ferramentas}
      />
    </AdminPageShell>
  );
}
