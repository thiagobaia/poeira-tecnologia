import type { AlvoComPreco, PrecoVigente } from "@/lib/resolver-preco-vigente";
import { resolverPrecoVigente } from "@/lib/resolver-preco-vigente";

function arredondar2(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export type PrecoCheckout = PrecoVigente & {
  /** Preço após cupom % (sobre precoFinal vigente). */
  precoComCupom: number;
  descontoCupomPercentual: number;
};

/**
 * Preço cobrado no checkout: vigente (campanha/promo) + cupom afiliado.
 * Nunca usa `plano.preco` cru como valor final.
 */
export async function resolverPrecoCheckout(
  plano: AlvoComPreco,
  descontoCupomPercentual = 0,
  agora: Date = new Date(),
): Promise<PrecoCheckout> {
  const vigente = await resolverPrecoVigente("PLANO", plano, agora);
  const desconto = Math.max(0, Math.min(100, descontoCupomPercentual));
  const precoComCupom = arredondar2(
    vigente.precoFinal * (1 - desconto / 100),
  );

  return {
    ...vigente,
    precoComCupom,
    descontoCupomPercentual: desconto,
  };
}
