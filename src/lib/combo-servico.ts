import { PLATAFORMA_INSIGHTS_CONFIG } from "@/lib/plataforma-insights-config";

export type ServicoComboComponente = {
  id: string;
  nome: string;
  preco: number;
  duracaoMinutos: number;
};

export type ComboPrefillData = {
  nome: string;
  categoria: "Combo";
  preco: number;
  duracaoMinutos: number;
  servicosVinculados: ServicoComboComponente[];
  descontoPercentual: number;
};

export function calcularComboPrefill(
  servicos: ServicoComboComponente[],
  descontoPercentual = PLATAFORMA_INSIGHTS_CONFIG.descontoComboPercentual,
): ComboPrefillData {
  const nome = servicos.map((s) => s.nome).join(" + ");
  const precoBruto = servicos.reduce((acc, s) => acc + s.preco, 0);
  const duracaoMinutos = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
  const preco = precoBruto * (1 - descontoPercentual / 100);

  return {
    nome,
    categoria: "Combo",
    preco: Math.round(preco * 100) / 100,
    duracaoMinutos,
    servicosVinculados: servicos,
    descontoPercentual,
  };
}

export function buildComboNovoHref(
  basePath: string,
  servicoAId: string,
  servicoBId: string,
): string {
  const params = new URLSearchParams({
    combo: "1",
    servicoA: servicoAId,
    servicoB: servicoBId,
  });
  return `${basePath}/catalogo/servicos/novo?${params.toString()}`;
}

export function isComboCategoria(categoria: string | null | undefined): boolean {
  return categoria?.trim().toLowerCase() === "combo";
}
