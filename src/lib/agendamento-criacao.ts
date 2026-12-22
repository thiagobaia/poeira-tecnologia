import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { ScopeWhere } from "@/lib/unidade-scope";
import {
  calcUsosRestantes,
  expirarAssinaturasVencidas,
} from "@/lib/planos-server";
import { sessoesRestantes } from "@/lib/pacotes-sessoes";
import { consumirPacotesNoAgendamento } from "@/lib/pacotes-sessoes-server";

type ServicoParaAgendamento = {
  id: string;
  nome: string;
  preco: Prisma.Decimal;
  duracaoMinutos: number;
};

export type PlanoAtivoCliente = {
  id: string;
  planoId: string;
  planoNome: string;
  servicosCobertosIds: Set<string>;
  usosRestantes: number | null;
  limiteUsos: number | null;
};

export type CoberturaServicosResult = {
  servicosCobertos: ServicoParaAgendamento[];
  servicosNaoCobertos: ServicoParaAgendamento[];
  valorTotal: number;
  duracaoTotal: number;
};

export type PlanoCobriuResposta = {
  planoNome: string;
  servicosCobertos: string[];
  servicosNaoCobertos: string[];
  valorCobrado: number;
};

export type PacoteCobriuResposta = {
  servicosCobertos: string[];
  resumo: string;
};

export async function buscarPlanoAtivoCliente(
  accountId: string,
  clienteId: string,
  scopeWhere?: ScopeWhere,
): Promise<PlanoAtivoCliente | null> {
  const now = new Date();
  const where = scopeWhere ?? { accountId };

  await prisma.$transaction(async (tx) => {
    await expirarAssinaturasVencidas(tx, where);
  });

  const assinatura = await prisma.planoAssinatura.findFirst({
    where: {
      ...where,
      clienteId,
      status: "ATIVA",
      OR: [{ fimEm: null }, { fimEm: { gte: now } }],
    },
    include: {
      plano: {
        include: {
          servicos: { select: { servicoId: true } },
        },
      },
    },
    orderBy: { fimEm: "desc" },
  });

  if (!assinatura) {
    return null;
  }

  const limiteUsos = assinatura.plano.limiteUsos;
  const usosRestantes = calcUsosRestantes(
    limiteUsos,
    assinatura.usosConsumidos,
  );

  if (usosRestantes === 0) {
    return null;
  }

  return {
    id: assinatura.id,
    planoId: assinatura.planoId,
    planoNome: assinatura.plano.nome,
    servicosCobertosIds: new Set(
      assinatura.plano.servicos.map((ps) => ps.servicoId),
    ),
    usosRestantes,
    limiteUsos,
  };
}

export function calcularCoberturaServicos(
  servicos: ServicoParaAgendamento[],
  plano: PlanoAtivoCliente | null,
): CoberturaServicosResult {
  const servicosCobertos: ServicoParaAgendamento[] = [];
  const servicosNaoCobertos: ServicoParaAgendamento[] = [];

  let usosDisponiveis =
    plano?.usosRestantes == null ? Number.POSITIVE_INFINITY : plano.usosRestantes;

  for (const servico of servicos) {
    const noPlano =
      plano != null && plano.servicosCobertosIds.has(servico.id);

    if (noPlano && usosDisponiveis > 0) {
      servicosCobertos.push(servico);
      if (Number.isFinite(usosDisponiveis)) {
        usosDisponiveis--;
      }
    } else {
      servicosNaoCobertos.push(servico);
    }
  }

  const valorTotal = servicosNaoCobertos.reduce(
    (acc, s) => acc + Number(s.preco),
    0,
  );
  const duracaoTotal = servicos.reduce(
    (acc, s) => acc + s.duracaoMinutos,
    0,
  );

  return {
    servicosCobertos,
    servicosNaoCobertos,
    valorTotal,
    duracaoTotal,
  };
}

export async function criarAgendamentoMultiServico(
  tx: Prisma.TransactionClient,
  params: {
    accountId: string;
    unidadeId: string | null;
    clienteId: string;
    clienteNome: string;
    profissionalId: string;
    servicoIds: string[];
    servicos: ServicoParaAgendamento[];
    dataHoraInicio: Date;
    dataHoraFim: Date;
    status: "CONFIRMADO" | "AGUARDANDO";
    origemCriacao: "RECEPCAO" | "APP";
    tipoEntrada: "AGENDADO" | "ENCAIXE" | "PRESENCIAL";
    chamadoEm?: Date | null;
    plano: PlanoAtivoCliente | null;
    petId?: string | null;
    usarPacote?: boolean;
    enderecoBusca?: string | null;
    instrucoesEspeciais?: string | null;
  },
): Promise<{
  agendamento: { id: string };
  planoCobriu: PlanoCobriuResposta | null;
  pacoteCobriu: PacoteCobriuResposta | null;
}> {
  const {
    servicos,
    plano,
    servicoIds,
    dataHoraInicio,
    clienteNome,
    profissionalId,
    accountId,
    unidadeId,
  } = params;

  const pacotesPorServico = params.usarPacote
    ? await consumirPacotesNoAgendamento(tx, {
        unidadeId,
        clienteId: params.clienteId,
        petId: params.petId ?? null,
        servicoIds,
      })
    : new Map();

  const servicosParaPlano = servicos.filter((s) => !pacotesPorServico.has(s.id));
  const { servicosCobertos, servicosNaoCobertos, valorTotal } =
    calcularCoberturaServicos(servicosParaPlano, plano);
  const duracaoTotal = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);

  const agendamento = await tx.agendamento.create({
    data: {
      accountId,
      unidadeId,
      clienteId: params.clienteId,
      profissionalId: params.profissionalId,
      servicoId: servicoIds[0],
      dataHoraInicio: params.dataHoraInicio,
      dataHoraFim: params.dataHoraFim,
      status: params.status,
      precoCobrado: valorTotal,
      duracaoTotalMinutos: duracaoTotal,
      valorTotal,
      origemCriacao: params.origemCriacao,
      tipoEntrada: params.tipoEntrada,
      chamadoEm: params.chamadoEm ?? null,
      petId: params.petId ?? null,
      enderecoBusca: params.enderecoBusca ?? null,
      instrucoesEspeciais: params.instrucoesEspeciais ?? null,
    },
  });

  for (const servico of servicos) {
    const pacote = pacotesPorServico.get(servico.id);
    const cobertoPacote = Boolean(pacote);
    const cobertoPlano =
      !cobertoPacote && servicosCobertos.some((s) => s.id === servico.id);
    await tx.agendamentoItem.create({
      data: {
        agendamentoId: agendamento.id,
        servicoId: servico.id,
        valor: cobertoPacote || cobertoPlano ? 0 : Number(servico.preco),
        duracaoMinutos: servico.duracaoMinutos,
        cobertoPlano: cobertoPlano,
        planoAssinaturaId: cobertoPlano && plano ? plano.id : null,
        cobertoPacote,
        pacoteSessoesId: pacote?.id ?? null,
      },
    });
  }

  if (servicosCobertos.length > 0 && plano) {
    for (const servico of servicosCobertos) {
      await tx.planoUso.create({
        data: {
          assinaturaId: plano.id,
          agendamentoId: agendamento.id,
          servicoId: servico.id,
        },
      });
    }

    await tx.planoAssinatura.update({
      where: { id: plano.id },
      data: { usosConsumidos: { increment: servicosCobertos.length } },
    });
  }

  const planoCobriu =
    servicosCobertos.length > 0 && plano
      ? {
          planoNome: plano.planoNome,
          servicosCobertos: servicosCobertos.map((s) => s.nome),
          servicosNaoCobertos: servicosNaoCobertos.map((s) => s.nome),
          valorCobrado: valorTotal,
        }
      : null;

  const cobertosPacote = servicos.filter((s) => pacotesPorServico.has(s.id));
  const pacoteCobriu =
    cobertosPacote.length > 0
      ? {
          servicosCobertos: cobertosPacote.map((s) => s.nome),
          resumo: cobertosPacote
            .map((s) => {
              const pacote = pacotesPorServico.get(s.id)!;
              const restantes = sessoesRestantes(
                pacote.totalSessoes,
                pacote.sessoesUsadas + 1,
              );
              return `${s.nome} (${restantes}/${pacote.totalSessoes})`;
            })
            .join(", "),
        }
      : null;

  return { agendamento, planoCobriu, pacoteCobriu };
}
