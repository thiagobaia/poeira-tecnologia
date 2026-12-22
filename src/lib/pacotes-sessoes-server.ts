import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  PACOTE_SESSOES_STATUS,
  calcularValidade,
  escolherPacotesParaServicos,
  pacoteEstaUsavel,
  sessoesRestantes,
  statusAposConsumo,
  statusAposRestaurar,
  type PacoteSessoesMatch,
  type PacoteSessoesView,
  type ValidadePreset,
} from "@/lib/pacotes-sessoes";

type Db = Prisma.TransactionClient | typeof prisma;

const PACOTE_INCLUDE = {
  cliente: { select: { id: true, nome: true } },
  pet: { select: { id: true, nome: true } },
  servico: { select: { id: true, nome: true, preco: true } },
} as const;

export function serializePacoteSessoes(pacote: {
  id: string;
  clienteId: string;
  petId: string | null;
  servicoId: string;
  totalSessoes: number;
  sessoesUsadas: number;
  precoTotal: { toString(): string } | number;
  validade: Date | null;
  status: string;
  permiteUsarExpirado: boolean;
  criadoEm: Date;
  cliente: { id: string; nome: string };
  pet: { id: string; nome: string } | null;
  servico: { id: string; nome: string; preco: { toString(): string } | number };
}): PacoteSessoesView {
  return {
    id: pacote.id,
    clienteId: pacote.clienteId,
    clienteNome: pacote.cliente.nome,
    petId: pacote.petId,
    petNome: pacote.pet?.nome ?? null,
    servicoId: pacote.servicoId,
    servicoNome: pacote.servico.nome,
    servicoPrecoAvulso: Number(pacote.servico.preco),
    totalSessoes: pacote.totalSessoes,
    sessoesUsadas: pacote.sessoesUsadas,
    sessoesRestantes: sessoesRestantes(pacote.totalSessoes, pacote.sessoesUsadas),
    precoTotal: Number(pacote.precoTotal),
    validade: pacote.validade?.toISOString() ?? null,
    status: pacote.status,
    permiteUsarExpirado: pacote.permiteUsarExpirado,
    criadoEm: pacote.criadoEm.toISOString(),
  };
}

export async function expirarPacotesSessoesVencidos(
  db: Db = prisma,
  unidadeId?: string | null,
) {
  const agora = new Date();
  await db.pacoteSessoes.updateMany({
    where: {
      status: PACOTE_SESSOES_STATUS.ATIVO,
      permiteUsarExpirado: false,
      validade: { lt: agora },
      ...(unidadeId ? { unidadeId } : {}),
    },
    data: { status: PACOTE_SESSOES_STATUS.EXPIRADO },
  });
}

export async function listarPacotesSessoes(unidadeId: string) {
  await expirarPacotesSessoesVencidos(prisma, unidadeId);
  const pacotes = await prisma.pacoteSessoes.findMany({
    where: { unidadeId },
    include: PACOTE_INCLUDE,
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });
  return pacotes.map(serializePacoteSessoes);
}

export async function listarPacotesSessoesDoCliente(
  unidadeId: string,
  clienteId: string,
) {
  await expirarPacotesSessoesVencidos(prisma, unidadeId);
  const pacotes = await prisma.pacoteSessoes.findMany({
    where: { unidadeId, clienteId },
    include: PACOTE_INCLUDE,
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });
  return pacotes.map(serializePacoteSessoes);
}

export async function listarPacotesSessoesDoPet(
  unidadeId: string,
  petId: string,
) {
  await expirarPacotesSessoesVencidos(prisma, unidadeId);
  const pacotes = await prisma.pacoteSessoes.findMany({
    where: { unidadeId, petId },
    include: PACOTE_INCLUDE,
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
  });
  return pacotes.map(serializePacoteSessoes);
}

export async function buscarPacotesAtivosParaAgendamento(
  unidadeId: string,
  clienteId: string,
  petId?: string | null,
) {
  await expirarPacotesSessoesVencidos(prisma, unidadeId);
  const pacotes = await prisma.pacoteSessoes.findMany({
    where: {
      unidadeId,
      clienteId,
      status: PACOTE_SESSOES_STATUS.ATIVO,
      OR: petId ? [{ petId }, { petId: null }] : [{ petId: null }],
    },
    include: PACOTE_INCLUDE,
    orderBy: { criadoEm: "asc" },
  });

  return pacotes
    .filter((pacote) => pacoteEstaUsavel(pacote))
    .map(serializePacoteSessoes);
}

export async function criarPacoteSessoes(params: {
  accountId: string;
  unidadeId: string;
  clienteId: string;
  petId: string;
  servicoId: string;
  totalSessoes: number;
  precoTotal: number;
  validadePreset?: ValidadePreset;
  permiteUsarExpirado?: boolean;
}) {
  const cliente = await prisma.cliente.findFirst({
    where: {
      id: params.clienteId,
      accountId: params.accountId,
      OR: [{ unidadeId: params.unidadeId }, { unidadeId: null }],
    },
    select: { id: true, nome: true },
  });
  if (!cliente) {
    return { ok: false as const, message: "Tutor não encontrado." };
  }

  const pet = await prisma.pet.findFirst({
    where: {
      id: params.petId,
      clienteId: params.clienteId,
      unidadeId: params.unidadeId,
    },
    select: { id: true },
  });
  if (!pet) {
    return { ok: false as const, message: "Pet não encontrado para este tutor." };
  }

  const servico = await prisma.servico.findFirst({
    where: {
      id: params.servicoId,
      accountId: params.accountId,
      ativo: true,
      OR: [{ unidadeId: params.unidadeId }, { unidadeId: null }],
    },
    select: { id: true, nome: true },
  });
  if (!servico) {
    return { ok: false as const, message: "Serviço não encontrado." };
  }

  const validade = calcularValidade(params.validadePreset ?? "none");

  const pacote = await prisma.$transaction(async (tx) => {
    const criado = await tx.pacoteSessoes.create({
      data: {
        clienteId: params.clienteId,
        petId: params.petId,
        servicoId: params.servicoId,
        unidadeId: params.unidadeId,
        totalSessoes: params.totalSessoes,
        precoTotal: params.precoTotal,
        validade,
        permiteUsarExpirado: params.permiteUsarExpirado ?? false,
        status: PACOTE_SESSOES_STATUS.ATIVO,
      },
      include: PACOTE_INCLUDE,
    });

    await tx.movimentoFinanceiro.create({
      data: {
        accountId: params.accountId,
        unidadeId: params.unidadeId,
        tipo: "RECEITA",
        origem: "PLANO",
        tipoReceita: "PACOTE",
        descricao: `Pacote de sessões — ${servico.nome} (${params.totalSessoes}x) — ${cliente.nome}`,
        valor: params.precoTotal,
        data: new Date(),
      },
    });

    return criado;
  });

  return { ok: true as const, pacote: serializePacoteSessoes(pacote) };
}

export async function cancelarPacoteSessoes(
  unidadeId: string,
  pacoteId: string,
) {
  const pacote = await prisma.pacoteSessoes.findFirst({
    where: { id: pacoteId, unidadeId },
  });
  if (!pacote) {
    return { ok: false as const, message: "Pacote não encontrado." };
  }
  if (pacote.status === PACOTE_SESSOES_STATUS.CANCELADO) {
    return { ok: false as const, message: "Pacote já está cancelado." };
  }

  await prisma.pacoteSessoes.update({
    where: { id: pacote.id },
    data: { status: PACOTE_SESSOES_STATUS.CANCELADO },
  });

  return { ok: true as const };
}

export async function consumirPacotesNoAgendamento(
  tx: Prisma.TransactionClient,
  params: {
    unidadeId: string | null;
    clienteId: string;
    petId?: string | null;
    servicoIds: string[];
  },
): Promise<Map<string, PacoteSessoesMatch>> {
  if (!params.unidadeId || params.servicoIds.length === 0) {
    return new Map();
  }

  await expirarPacotesSessoesVencidos(tx, params.unidadeId);

  const pacotes = await tx.pacoteSessoes.findMany({
    where: {
      unidadeId: params.unidadeId,
      clienteId: params.clienteId,
      servicoId: { in: params.servicoIds },
      status: PACOTE_SESSOES_STATUS.ATIVO,
      OR: params.petId
        ? [{ petId: params.petId }, { petId: null }]
        : [{ petId: null }],
    },
  });

  const escolhidos = escolherPacotesParaServicos(
    pacotes,
    params.servicoIds,
    params.petId ?? null,
  );

  for (const pacote of escolhidos.values()) {
    const usadas = pacote.sessoesUsadas + 1;
    await tx.pacoteSessoes.update({
      where: { id: pacote.id },
      data: {
        sessoesUsadas: usadas,
        status: statusAposConsumo(pacote.totalSessoes, usadas),
      },
    });
  }

  return escolhidos;
}

export async function restaurarPacotesSessoesDoAgendamento(
  tx: Prisma.TransactionClient,
  itens: Array<{
    cobertoPacote?: boolean;
    pacoteSessoesId?: string | null;
  }>,
) {
  for (const item of itens) {
    if (!item.cobertoPacote || !item.pacoteSessoesId) continue;
    const pacote = await tx.pacoteSessoes.findUnique({
      where: { id: item.pacoteSessoesId },
    });
    if (!pacote || pacote.status === PACOTE_SESSOES_STATUS.CANCELADO) continue;
    if (pacote.sessoesUsadas <= 0) continue;

    const usadas = pacote.sessoesUsadas - 1;
    await tx.pacoteSessoes.update({
      where: { id: pacote.id },
      data: {
        sessoesUsadas: usadas,
        status: statusAposRestaurar({
          status: pacote.status,
          totalSessoes: pacote.totalSessoes,
          sessoesUsadasApos: usadas,
          validade: pacote.validade,
          permiteUsarExpirado: pacote.permiteUsarExpirado,
        }),
      },
    });
  }
}
