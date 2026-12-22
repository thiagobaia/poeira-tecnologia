import type { DiaSemana } from "@/generated/prisma/client";

export type ProfissionalItem = {
  id: string;
  nome: string;
  especialidade: string;
  ativo: boolean;
  foto: string | null;
  percentualComissao: number | null;
  diasTrabalho: DiaSemana[];
  /** Mês atual: o que faturou e a comissão dele em R$. */
  faturouMes?: number;
  comissaoMes?: number;
};
