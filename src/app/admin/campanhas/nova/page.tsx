import { AdminCampanhaNovaForm } from "@/components/admin/admin-campanha-nova-form";
import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export default async function AdminNovaCampanhaPage() {
  const [planos, pacotes] = await Promise.all([
    prisma.plan.findMany({
      where: { ativo: true },
      orderBy: { preco: "asc" },
      select: { id: true, nome: true, preco: true },
    }),
    prisma.pacote.findMany({
      where: { ativo: true },
      orderBy: { preco: "asc" },
      select: { id: true, nome: true, preco: true },
    }),
  ]);

  return (
    <AdminPageShell
      title="Nova campanha"
      actions={
        <Link
          href="/admin/campanhas"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para campanhas
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <AdminCampanhaNovaForm
          planos={planos.map((p) => ({
            id: p.id,
            nome: p.nome,
            preco: p.preco.toString(),
            tipo: "PLANO" as const,
          }))}
          pacotes={pacotes.map((p) => ({
            id: p.id,
            nome: p.nome,
            preco: p.preco.toString(),
            tipo: "PACOTE" as const,
          }))}
        />
      </AdminCard>
    </AdminPageShell>
  );
}
