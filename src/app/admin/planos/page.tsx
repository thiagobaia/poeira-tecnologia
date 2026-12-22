import { Dinheiro } from "@/components/admin-novo/kit";
import { PlanosGrade } from "@/components/admin-novo/planos-grade";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { Plus } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminPlanosPage() {
  await requireSuperAdmin();
  const [planos, porPlano] = await Promise.all([
    prisma.plan.findMany({ orderBy: [{ ativo: "desc" }, { preco: "asc" }] }),
    prisma.subscription.groupBy({ by: ["planId"], where: { status: "ATIVA" }, _count: true, _sum: { precoPagoNoMomento: true } }),
  ]);
  const uso = Object.fromEntries(porPlano.map((p) => [p.planId, p]));
  const lista = planos.map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: Number(p.preco),
    descricao: p.descricao,
    maxUnidades: p.maxUnidades,
    temDominioCustom: p.temDominioCustom,
    temCrmWhatsapp: p.temCrmWhatsapp,
    destaque: p.destaque,
    features: p.features,
    ativo: p.ativo,
    oculto: p.oculto,
    assinantes: uso[p.id]?._count ?? 0,
    receita: Number(uso[p.id]?._sum.precoPagoNoMomento ?? 0),
  }));
  const total = lista.reduce((a, p) => a + p.receita, 0);

  return (
    <div className="admin-novo space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.035em] text-foreground">Planos</h1>
          <p className="mt-2 text-[15px] text-muted">
            O que aparece na sua página de preços. Hoje rendem <b className="font-semibold text-foreground"><Dinheiro valor={total} /></b> por mês.
          </p>
        </div>
        <Link href="/admin/planos/novo" className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white shadow-sm hover:opacity-90">
          <Plus className="size-4" aria-hidden /> Novo plano
        </Link>
      </header>
      <PlanosGrade planos={lista} />
    </div>
  );
}
