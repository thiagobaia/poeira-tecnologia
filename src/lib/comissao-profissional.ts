export function calcularValorComissao(
  receita: number,
  percentual: number | null,
): number {
  const pct = percentual ?? 0;
  return Math.round(receita * (pct / 100) * 100) / 100;
}

type ItemComissaoCompareceu = {
  cobertoPlano: boolean;
  valor: number;
  servico: { comissaoFixaPlano: number | null };
};

export function calcularComissaoCompareceu(params: {
  itens?: ItemComissaoCompareceu[];
  precoCobrado: number;
  cobertoPlanoLegado: boolean;
  servicoLegado?: { comissaoFixaPlano: number | null } | null;
  percentualComissao: number;
}): { valorComissao: number; usaComissaoFixa: boolean } {
  const {
    itens,
    precoCobrado,
    cobertoPlanoLegado,
    servicoLegado,
    percentualComissao,
  } = params;

  if (itens && itens.length > 0) {
    let total = 0;
    let usaComissaoFixa = false;

    for (const item of itens) {
      if (item.cobertoPlano) {
        if (item.servico.comissaoFixaPlano != null) {
          total += item.servico.comissaoFixaPlano;
          usaComissaoFixa = true;
        }
      } else {
        total += calcularValorComissao(item.valor, percentualComissao);
      }
    }

    return {
      valorComissao: Math.round(total * 100) / 100,
      usaComissaoFixa,
    };
  }

  if (cobertoPlanoLegado) {
    const fixa = servicoLegado?.comissaoFixaPlano;
    return {
      valorComissao: fixa != null ? Math.round(fixa * 100) / 100 : 0,
      usaComissaoFixa: fixa != null,
    };
  }

  return {
    valorComissao: calcularValorComissao(precoCobrado, percentualComissao),
    usaComissaoFixa: false,
  };
}

export function formatarPercentualComissao(
  percentual: number | null,
): string | null {
  if (percentual === null) {
    return null;
  }

  return Number(percentual).toFixed(2).replace(/\.?0+$/, "");
}

/** Percentual gravado no atendimento; fallback para cadastro atual em dados legados. */
export function resolverPercentualComissaoSnapshot(
  percentualAplicado: number | null,
  percentualCadastro: number | null,
): number | null {
  if (percentualAplicado !== null) {
    return percentualAplicado;
  }

  return percentualCadastro;
}

export function resolverValorComissaoAgendamento(
  precoCobrado: number,
  comissaoValor: number | null,
  percentualAplicado: number | null,
  percentualCadastro: number | null,
): number {
  if (comissaoValor !== null) {
    return comissaoValor;
  }

  const percentual = resolverPercentualComissaoSnapshot(
    percentualAplicado,
    percentualCadastro,
  );

  return calcularValorComissao(precoCobrado, percentual);
}
