import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { PlanoForm } from "@/components/admin/plano-form";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

function toDatetimeLocalValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type EditarPlanoPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarPlanoPage({ params }: EditarPlanoPageProps) {
  const { id } = await params;

  const plano = await prisma.plan.findUnique({
    where: { id },
  });

  if (!plano) {
    notFound();
  }

  return (
    <AdminPageShell
      title="Editar plano"
      description={`Atualize as informações do plano "${plano.nome}".`}
      actions={
        <Link
          href="/admin/planos"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para planos
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <PlanoForm
          mode="edit"
          plano={{
            id: plano.id,
            nome: plano.nome,
            preco: plano.preco.toString(),
            descricao: plano.descricao,
            maxUnidades: plano.maxUnidades,
            temDominioCustom: plano.temDominioCustom,
            temCrmWhatsapp: plano.temCrmWhatsapp,
            liberaChefes: plano.liberaChefes,
            limiteUsoChefesUsd: plano.limiteUsoChefesUsd?.toString() ?? null,
            destaque: plano.destaque,
            oculto: plano.oculto,
            features: plano.features,
            temasLiberados: plano.temasLiberados,
            paletasLiberadas: plano.paletasLiberadas,
            precoPromocional: plano.precoPromocional?.toString() ?? null,
            precoPromocionalInicio: plano.precoPromocionalInicio
              ? toDatetimeLocalValue(plano.precoPromocionalInicio)
              : null,
            precoPromocionalFim: plano.precoPromocionalFim
              ? toDatetimeLocalValue(plano.precoPromocionalFim)
              : null,
          }}
        />
      </AdminCard>
    </AdminPageShell>
  );
}
