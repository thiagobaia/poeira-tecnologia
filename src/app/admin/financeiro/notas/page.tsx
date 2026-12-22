import { AdminFinanceiroNotas } from "@/components/admin/admin-financeiro-notas";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { getMesAtualRange, resolveFiltroPeriodo } from "@/lib/financeiro-periodo";
import { prisma } from "@/lib/prisma";

function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type Props = {
  searchParams: Promise<{ inicio?: string; fim?: string }>;
};

export default async function AdminFinanceiroNotasPage({ searchParams }: Props) {
  await requireSuperAdmin();
  const params = await searchParams;
  const mes = getMesAtualRange();
  const inicioStr = params.inicio ?? ymd(mes.inicio);
  const fimStr = params.fim ?? ymd(mes.fim);
  const range = resolveFiltroPeriodo({
    tipo: "custom",
    inicio: inicioStr,
    fim: fimStr,
  });

  const notas = await prisma.notaFiscal.findMany({
    where: { criadoEm: { gte: range.inicio, lte: range.fim } },
    orderBy: { criadoEm: "desc" },
    take: 200,
    include: { account: { select: { nome: true, email: true } } },
  });

  return (
    <AdminPageShell
      title="Notas fiscais"
      description="Anexe o PDF da NF a qualquer transação. O cliente baixa no painel."
    >
      <AdminFinanceiroNotas
        inicio={inicioStr}
        fim={fimStr}
        notas={notas.map((n) => ({
          id: n.id,
          transacaoTipo: n.transacaoTipo,
          transacaoId: n.transacaoId,
          numero: n.numero,
          arquivo: n.arquivo,
          criadoEm: n.criadoEm.toISOString(),
          clienteNome: n.account.nome,
          clienteEmail: n.account.email,
        }))}
      />
    </AdminPageShell>
  );
}
