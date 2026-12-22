type DecimalLike = number | string | { toString(): string };

export type ProdutoPromoFields = {
  precoPromo: DecimalLike | null;
  promoInicio: Date | null;
  promoFim: Date | null;
  precoVenda: DecimalLike;
};

export function decimalToNumber(value: DecimalLike | null | undefined): number | null {
  if (value == null) return null;
  return Number(value);
}

export function calcEmPromocao(
  produto: ProdutoPromoFields,
  now: Date = new Date(),
): boolean {
  if (produto.precoPromo == null) return false;
  if (produto.promoInicio && now < produto.promoInicio) return false;
  if (produto.promoFim && now > produto.promoFim) return false;
  return true;
}

export function calcPrecoAtual(produto: ProdutoPromoFields, now?: Date): number {
  const emPromocao = calcEmPromocao(produto, now);
  if (emPromocao && produto.precoPromo != null) {
    return Number(produto.precoPromo);
  }
  return Number(produto.precoVenda);
}

export function calcDiasSemVenda(ultimaVenda: Date | null, now: Date = new Date()): number {
  if (!ultimaVenda) return 9999;
  const diffMs = now.getTime() - ultimaVenda.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function calcGiroEstoque(totalVendido30dias: number, estoque: number): number {
  if (estoque <= 0) return 0;
  return totalVendido30dias / estoque;
}
