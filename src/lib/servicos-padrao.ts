import type { Prisma } from "@/generated/prisma/client";
import { dadosServicosPadraoEstetica } from "@/lib/estetica";
import { isSubSegmentoPetshop, type SubSegmentoPetshopValue } from "@/lib/nicho";

type ServicoPadraoPet = {
  nome: string;
  categoria: string;
  iconeSlug: string;
  duracaoMinutos: number;
  /** Passeio em grupo: pets no mesmo horário. */
  capacidadePorHorario?: number;
  /** Hotel: diária por noite; creche: por dia. */
  tipo?: "HOSPEDAGEM" | "CRECHE";
};

/*
 * Pet nasce SEM preço inventado. Como `preco` não aceita nulo, o serviço é
 * criado com 0 e inativo: fora do site e do agendamento até o dono definir o
 * preço (editarServico reativa). O painel mostra "Preço a definir".
 *
 * Hotel e creche: tipos próprios (diária por noite e creche por dia), fora
 * da grade de horários; a duração fica só como registro.
 */
export const SERVICOS_PET: Record<SubSegmentoPetshopValue, ServicoPadraoPet[]> = {
  BANHO_TOSA: [
    { nome: "Banho", categoria: "Banho", iconeSlug: "banho", duracaoMinutos: 60 },
    { nome: "Banho e tosa", categoria: "Tosa", iconeSlug: "tosa", duracaoMinutos: 90 },
    { nome: "Tosa higiênica", categoria: "Tosa", iconeSlug: "tosa", duracaoMinutos: 30 },
    { nome: "Hidratação", categoria: "Banho", iconeSlug: "escova", duracaoMinutos: 30 },
    { nome: "Corte de unhas", categoria: "Cuidados", iconeSlug: "pata", duracaoMinutos: 15 },
  ],
  DOG_WALKER: [
    { nome: "Passeio 30 min", categoria: "Passeio", iconeSlug: "coleira", duracaoMinutos: 30, capacidadePorHorario: 6 },
    { nome: "Passeio 1 hora", categoria: "Passeio", iconeSlug: "coleira", duracaoMinutos: 60, capacidadePorHorario: 6 },
  ],
  HOTEL_CRECHE: [
    { nome: "Diária de hotel", categoria: "Hospedagem", iconeSlug: "cachorro", duracaoMinutos: 480, tipo: "HOSPEDAGEM" },
    { nome: "Creche (day care)", categoria: "Creche", iconeSlug: "cuidado", duracaoMinutos: 480, tipo: "CRECHE" },
  ],
  TOSADOR_AUTONOMO: [
    { nome: "Tosa completa", categoria: "Tosa", iconeSlug: "tosa", duracaoMinutos: 90 },
    { nome: "Tosa higiênica", categoria: "Tosa", iconeSlug: "tosa", duracaoMinutos: 30 },
    { nome: "Banho", categoria: "Banho", iconeSlug: "banho", duracaoMinutos: 60 },
  ],
};

export function dadosServicosPadraoPetshop(
  accountId: string,
  unidadeId: string,
  subSegmento: string | null | undefined,
) {
  if (!isSubSegmentoPetshop(subSegmento)) return [];
  return SERVICOS_PET[subSegmento].map((s) => ({
    accountId,
    unidadeId,
    nome: s.nome,
    categoria: s.categoria,
    iconeSlug: s.iconeSlug,
    duracaoMinutos: s.duracaoMinutos,
    capacidadePorHorario: s.capacidadePorHorario ?? 1,
    tipo: s.tipo ?? ("PADRAO" as const),
    preco: 0,
    ativo: false,
  }));
}

/**
 * Serviços padrão do subsegmento (pet shop e estética), aplicados quando o
 * subsegmento é gravado. Conta que já tem serviço não recebe de novo.
 */
export async function semearServicosPadrao(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    unidadeId: string;
    nicho: string;
    subSegmento: string | null | undefined;
  },
): Promise<void> {
  const { accountId, unidadeId, nicho, subSegmento } = params;
  const servicos =
    nicho === "PETSHOP"
      ? dadosServicosPadraoPetshop(accountId, unidadeId, subSegmento)
      : nicho === "ESTETICA"
        ? dadosServicosPadraoEstetica(accountId, unidadeId, subSegmento)
        : [];
  if (servicos.length === 0) return;
  const jaTem = await tx.servico.count({ where: { accountId } });
  if (jaTem > 0) return;
  await tx.servico.createMany({ data: servicos });
}
