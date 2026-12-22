import { CampanhaFormComercial } from "@/components/comercial/campanha-form";
import { BillingFrame } from "@/components/billing";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";

export default async function NovaCampanhaComercialPage() {
  await requireComercialOuAdmin();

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
    <BillingFrame title="Nova campanha" eyebrow="Comercial">
      <CampanhaFormComercial
        mode="create"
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
    </BillingFrame>
  );
}
