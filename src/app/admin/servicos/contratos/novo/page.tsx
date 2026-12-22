import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { ContratoServicoForm } from "@/components/admin/contrato-servico-form";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function NovoContratoServicoPage() {
  const servicos = await prisma.servicoPlataforma.findMany({
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });

  return (
    <AdminPageShell
      title="Novo contrato"
      description="Selecione cliente, tipo e valor. O sistema gera o link do Mercado Pago."
      actions={
        <Link
          href="/admin/servicos/contratos"
          className="text-[15px] text-muted hover:text-foreground"
        >
          ← Voltar
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <ContratoServicoForm servicos={servicos} />
      </AdminCard>
    </AdminPageShell>
  );
}
