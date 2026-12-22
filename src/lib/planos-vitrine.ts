import "server-only";

import { parsePlanoFeatures } from "@/lib/plan-features";
import { prisma } from "@/lib/prisma";
import { resolverPrecosVigentesEmLote } from "@/lib/resolver-preco-vigente";

export type PlanoVitrine = {
  id: string;
  nome: string;
  preco: number;
  /** Preço com promoção ou campanha ativa no banco (null = sem promoção). */
  precoPromocional: number | null;
  maxUnidades: number;
  /** O que o plano inclui, cadastrado no admin. */
  features: string[];
  /** Plano marcado como destaque no admin. */
  destaque: boolean;
};

/** Planos visíveis da vitrine (sem Trial, que é oculto, e sem Fundador). */
export async function obterPlanosVitrine(): Promise<PlanoVitrine[]> {
  const planos = await prisma.plan.findMany({
    where: { ativo: true, oculto: false, tipo: "NORMAL", preco: { gt: 0 } },
    orderBy: { preco: "asc" },
  });
  const vigentes = await resolverPrecosVigentesEmLote("PLANO", planos);
  return planos.map((p) => {
    const v = vigentes.get(p.id);
    const promo = v && v.precoFinal < v.precoOriginal ? v.precoFinal : null;
    return {
      id: p.id,
      nome: p.nome,
      preco: Number(p.preco),
      precoPromocional: promo,
      maxUnidades: p.maxUnidades,
      features: parsePlanoFeatures(p.features ?? ""),
      destaque: p.destaque,
    };
  });
}
