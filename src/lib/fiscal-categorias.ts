import type { OrigemMovimentoFinanceiro, TipoMovimentoFinanceiro } from "@/generated/prisma/client";

export type CategoriaFiscal =
  | "RECEITA_SERVICOS"
  | "RECEITA_PRODUTOS"
  | "RECEITA_PLANOS"
  | "DESPESA_DEDUCIVEL"
  | "DESPESA_NAO_DEDUCIVEL"
  | "COMISSOES_PAGAS";

export const CATEGORIAS_FISCAIS_FILTRO = [
  { value: "TODAS", label: "Todas" },
  { value: "RECEITAS", label: "Receitas" },
  { value: "DESPESA_DEDUCIVEL", label: "Despesas dedutíveis" },
  { value: "DESPESA_NAO_DEDUCIVEL", label: "Despesas não dedutíveis" },
  { value: "COMISSOES_PAGAS", label: "Comissões" },
] as const;

export const CATEGORIA_FISCAL_LABELS: Record<CategoriaFiscal, string> = {
  RECEITA_SERVICOS: "Receita de serviços",
  RECEITA_PRODUTOS: "Receita de produtos",
  RECEITA_PLANOS: "Receita de planos",
  DESPESA_DEDUCIVEL: "Despesa dedutível",
  DESPESA_NAO_DEDUCIVEL: "Despesa não dedutível",
  COMISSOES_PAGAS: "Comissão paga",
};

type MovimentoFiscalInput = {
  tipo: TipoMovimentoFinanceiro;
  origem: OrigemMovimentoFinanceiro;
  tipoReceita: string | null;
  dedutivel: boolean;
  numeroNF: string | null;
  cnpjFornecedor: string | null;
  cpfPrestador: string | null;
};

export function classificarCategoriaFiscal(movimento: MovimentoFiscalInput): CategoriaFiscal {
  if (movimento.tipo === "RECEITA") {
    if (movimento.origem === "PLANO") return "RECEITA_PLANOS";
    if (movimento.origem === "PRODUTO" || movimento.tipoReceita === "VENDA_PRODUTO") {
      return "RECEITA_PRODUTOS";
    }
    return "RECEITA_SERVICOS";
  }

  if (
    movimento.origem === "AGENDAMENTO" &&
    movimento.tipo === "DESPESA"
  ) {
    return "COMISSOES_PAGAS";
  }

  const temComprovante = Boolean(
    movimento.numeroNF || movimento.cnpjFornecedor || movimento.cpfPrestador,
  );

  if (movimento.dedutivel || temComprovante) {
    return "DESPESA_DEDUCIVEL";
  }

  return "DESPESA_NAO_DEDUCIVEL";
}

export function filtroIncluiCategoria(
  filtro: string,
  categoria: CategoriaFiscal,
): boolean {
  if (filtro === "TODAS") return true;
  if (filtro === "RECEITAS") {
    return (
      categoria === "RECEITA_SERVICOS" ||
      categoria === "RECEITA_PRODUTOS" ||
      categoria === "RECEITA_PLANOS"
    );
  }
  return filtro === categoria;
}
