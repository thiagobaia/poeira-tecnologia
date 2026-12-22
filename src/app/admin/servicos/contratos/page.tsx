import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { ContratosServicoTable } from "@/components/admin/contratos-servico-table";
import { Button } from "@/components/ui/button";
import { CONTRATO_SERVICO_TIPOS } from "@/lib/servicos-plataforma";
import { prisma } from "@/lib/prisma";

export default async function AdminContratosServicoPage() {
  const contratos = await prisma.contratoServico.findMany({
    orderBy: { criadoEm: "desc" },
    include: {
      servico: { select: { nome: true } },
      account: { select: { nome: true, email: true } },
    },
  });

  return (
    <AdminPageShell
      title="Contratos"
      description="Feche o serviço com o cliente, defina o valor e gere a cobrança."
      actions={
        <Button href="/admin/servicos/contratos/novo" className="shrink-0">
          Novo contrato
        </Button>
      }
    >
      <ContratosServicoTable
        tipos={[...CONTRATO_SERVICO_TIPOS]}
        contratos={contratos.map((c) => ({
          id: c.id,
          tipo: c.tipo,
          status: c.status,
          valor: c.valor?.toString() ?? null,
          linkPagamento: c.linkPagamento,
          criadoEm: c.criadoEm.toISOString(),
          servicoNome: c.servico.nome,
          clienteNome: c.account.nome,
          clienteEmail: c.account.email,
          proximaCobranca: c.proximaCobranca?.toISOString() ?? null,
        }))}
      />
    </AdminPageShell>
  );
}
