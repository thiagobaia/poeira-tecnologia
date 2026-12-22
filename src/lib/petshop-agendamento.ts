import type { Prisma } from "@/generated/prisma/client";
import { formatarData } from "@/lib/format";
import { isNichoPetshop } from "@/lib/nicho";
import {
  INTERVALO_RETORNO_DIAS_DEFAULT,
  calcularProximoRetorno,
  isIntervaloRetornoDias,
  isPortePet,
} from "@/lib/petshop";
import { prisma } from "@/lib/prisma";

export const PET_SELECT_RESUMO = {
  id: true,
  nome: true,
  raca: true,
  porte: true,
  fotoUrl: true,
  temperamento: true,
  alergias: true,
  observacoes: true,
  vacinas: {
    orderBy: { dataAplicacao: "desc" as const },
    take: 1,
    select: { nome: true, dataAplicacao: true },
  },
} as const;

export type PetResumoAgendamento = {
  id: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  fotoUrl: string | null;
  temperamento: string | null;
  alergias: string | null;
  observacoes: string | null;
  ultimaVacinaNome: string | null;
  ultimaVacinaData: string | null;
};

type PetResumoSource = {
  id: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  fotoUrl: string | null;
  temperamento: string | null;
  alergias: string | null;
  observacoes: string | null;
  vacinas?: Array<{ nome: string; dataAplicacao: Date }>;
};

export function mapPetResumo(
  pet: PetResumoSource | null | undefined,
): PetResumoAgendamento | null {
  if (!pet) return null;
  const ultima = pet.vacinas?.[0];
  return {
    id: pet.id,
    nome: pet.nome,
    raca: pet.raca,
    porte: pet.porte,
    fotoUrl: pet.fotoUrl,
    temperamento: pet.temperamento,
    alergias: pet.alergias,
    observacoes: pet.observacoes,
    ultimaVacinaNome: ultima?.nome ?? null,
    ultimaVacinaData: ultima ? formatarData(ultima.dataAplicacao) : null,
  };
}

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function resolverPetParaAgendamento(
  db: DbClient,
  params: {
    isPetshop: boolean;
    clienteId: string;
    unidadeId: string | null;
    petId?: string | null;
    petNovo?: {
      nome?: string | null;
      raca?: string | null;
      porte?: string | null;
    };
  },
): Promise<{ petId: string | null; error?: string }> {
  if (!params.isPetshop) {
    return { petId: null };
  }

  if (!params.unidadeId) {
    return { petId: null, error: "Unidade inválida para cadastrar o pet." };
  }

  if (params.petId) {
    const pet = await db.pet.findFirst({
      where: {
        id: params.petId,
        clienteId: params.clienteId,
        unidadeId: params.unidadeId,
      },
      select: { id: true },
    });
    if (!pet) {
      return { petId: null, error: "Pet não encontrado para este tutor." };
    }
    return { petId: pet.id };
  }

  const nome = params.petNovo?.nome?.trim() ?? "";
  const raca = params.petNovo?.raca?.trim() ?? "";
  const porte = params.petNovo?.porte?.trim() ?? "";

  if (nome.length < 2) {
    return { petId: null, error: "Selecione ou cadastre o pet do tutor." };
  }
  if (!isPortePet(porte)) {
    return { petId: null, error: "Informe o porte do pet." };
  }

  const created = await db.pet.create({
    data: {
      clienteId: params.clienteId,
      unidadeId: params.unidadeId,
      nome,
      raca: raca || null,
      porte,
    },
  });

  return { petId: created.id };
}

export async function registrarProximoRetornoPet(
  db: DbClient,
  params: {
    petId: string | null | undefined;
    unidadeId: string | null;
    concluidoEm?: Date;
  },
) {
  if (!params.petId) return;

  let dias = INTERVALO_RETORNO_DIAS_DEFAULT;
  if (params.unidadeId) {
    const config = await db.horarioConfig.findUnique({
      where: { unidadeId: params.unidadeId },
      select: { intervaloRetornoDias: true },
    });
    if (config && isIntervaloRetornoDias(config.intervaloRetornoDias)) {
      dias = config.intervaloRetornoDias;
    }
  }

  await db.pet.update({
    where: { id: params.petId },
    data: {
      proximoRetorno: calcularProximoRetorno(
        params.concluidoEm ?? new Date(),
        dias,
      ),
    },
  });
}

export async function unidadeAtualEhPetshop(
  accountId: string,
  unidadeId: string | null,
): Promise<boolean> {
  if (!unidadeId) return false;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { nicho: true },
  });
  return isNichoPetshop(unidade?.nicho);
}
