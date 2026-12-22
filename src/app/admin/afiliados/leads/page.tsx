import { AdminAfiliadosLeads } from "@/components/admin/admin-afiliados-leads";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminAfiliadosLeadsPage() {
  await requireSuperAdmin();

  const [leads, afiliados] = await Promise.all([
    prisma.afiliadoLead.findMany({
      include: {
        afiliado: { select: { id: true, nome: true } },
      },
      orderBy: { criadoEm: "desc" },
    }),
    prisma.afiliado.findMany({
      select: { id: true, nome: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  const accountIds = leads
    .map((l) => l.accountId)
    .filter((id): id is string => Boolean(id));

  const comissoes =
    accountIds.length > 0
      ? await prisma.comissao.groupBy({
          by: ["accountId"],
          where: { accountId: { in: accountIds } },
          _sum: { valorComissao: true },
        })
      : [];

  const comissaoPorConta = new Map(
    comissoes.map((c) => [c.accountId, Number(c._sum.valorComissao ?? 0)]),
  );

  return (
    <AdminPageShell
      title="Leads de afiliados"
      description="Indicações manuais enviadas pelos afiliados, com status de conversão."
    >
      <AdminAfiliadosLeads
        afiliados={afiliados}
        leads={leads.map((l) => ({
          id: l.id,
          nome: l.nome,
          whatsapp: l.whatsapp,
          empresa: l.empresa,
          convertido: l.convertido,
          criadoEm: l.criadoEm.toISOString(),
          afiliadoId: l.afiliadoId,
          afiliadoNome: l.afiliado.nome,
          comissaoGerada: String(
            l.accountId ? (comissaoPorConta.get(l.accountId) ?? 0) : 0,
          ),
        }))}
      />
    </AdminPageShell>
  );
}
