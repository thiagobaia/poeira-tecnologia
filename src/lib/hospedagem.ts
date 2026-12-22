import "server-only";

import type { Prisma, TipoServico } from "@/generated/prisma/client";
import {
  combineDateAndTimeBR,
  formatarHora,
  getDiaSemanaFromDateKey,
  startOfDayBR,
  toDateKeyBR,
} from "@/lib/agenda-date";
import { travarAgenda } from "@/lib/agenda-trava";
import { prisma } from "@/lib/prisma";
import { dateToTimeString } from "@/lib/validations/profissional";

/**
 * Hotel e creche pet. A reserva é um agendamento por pet, fora da grade de
 * horários: hospedagem ocupa uma vaga por noite (do dia do check-in até a
 * véspera do check-out); creche ocupa uma vaga no dia. O check-in é o
 * COMPARECEU (gera a receita, como nos atendimentos); o check-out só marca a
 * saída em `checkoutEm`.
 */

export type TipoEstadia = Extract<TipoServico, "HOSPEDAGEM" | "CRECHE">;

export const TIPOS_ESTADIA: TipoEstadia[] = ["HOSPEDAGEM", "CRECHE"];

export function isTipoEstadia(tipo: string | null | undefined): tipo is TipoEstadia {
  return tipo === "HOSPEDAGEM" || tipo === "CRECHE";
}

/** Filtro de agendamento que NÃO é estadia (grade de horários do profissional). */
export const WHERE_FORA_DE_ESTADIA: Prisma.AgendamentoWhereInput = {
  OR: [{ servicoId: null }, { servico: { tipo: "PADRAO" } }],
};

/**
 * No hotel as estadias têm tela própria (Reservas e Estadias): a agenda e a
 * fila de horários ficam só com banho, tosa e o resto.
 */
export async function filtroHorariosDaUnidade(
  unidadeId: string | null | undefined,
): Promise<Prisma.AgendamentoWhereInput> {
  if (!unidadeId) return {};
  const u = await prisma.unidade.findUnique({ where: { id: unidadeId }, select: { subSegmento: true } });
  return u?.subSegmento === "HOTEL_CRECHE" ? { AND: [WHERE_FORA_DE_ESTADIA] } : {};
}

/** Hotel que também atende com hora marcada (banho, tosa) ganha a aba Horários. */
export async function hotelTemHorarios(unidadeId: string): Promise<boolean> {
  return (await prisma.servico.count({ where: { unidadeId, ativo: true, tipo: "PADRAO" } })) > 0;
}

export const MAX_NOITES = 60;
const CHECKOUT_HORA = "12:00";

export function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function noitesEntre(checkinKey: string, checkoutKey: string): number {
  const a = new Date(`${checkinKey}T12:00:00Z`).getTime();
  const b = new Date(`${checkoutKey}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** O mesmo pet em duas estadias ao mesmo tempo ocupava duas vagas e cobrava dobrado. */
async function petJaReservado(
  db: Prisma.TransactionClient,
  unidadeId: string,
  petIds: string[],
  inicio: Date,
  fim: Date,
  excluirId?: string,
): Promise<string | null> {
  const outra = await db.agendamento.findFirst({
    where: {
      unidadeId,
      petId: { in: petIds },
      ...(excluirId ? { id: { not: excluirId } } : {}),
      status: { not: "CANCELADO" },
      checkoutEm: null,
      servico: { tipo: { in: TIPOS_ESTADIA } },
      dataHoraInicio: { lt: fim },
      dataHoraFim: { gt: inicio },
    },
    select: { dataHoraInicio: true, dataHoraFim: true, pet: { select: { nome: true } } },
  });
  if (!outra) return null;
  const dia = (d: Date) => toDateKeyBR(d).slice(5).split("-").reverse().join("/");
  const [de, ate] = [dia(outra.dataHoraInicio), dia(outra.dataHoraFim)];
  return `${outra.pet?.nome ?? "Esse pet"} já tem reserva ${de === ate ? `em ${de}` : `de ${de} a ${ate}`}.`;
}

/** Datas que a estadia ocupa: noites (hospedagem) ou o próprio dia (creche). */
export function diasOcupados(
  tipo: TipoEstadia,
  inicioKey: string,
  fimKey: string,
): string[] {
  if (tipo === "CRECHE") return [inicioKey];
  const dias: string[] = [];
  for (let d = inicioKey; d < fimKey; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

export type OcupacaoDia = { hospedagem: number; creche: number };

/** Pets por dia no período [inicioKey, fimKey). Cancelado não ocupa vaga. */
export async function ocupacaoPorDia(
  unidadeId: string,
  inicioKey: string,
  fimKey: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
  /** Reserva que está sendo remarcada: não conta contra ela mesma. */
  excluirId?: string,
): Promise<Map<string, OcupacaoDia>> {
  const reservas = await db.agendamento.findMany({
    where: {
      unidadeId,
      ...(excluirId ? { id: { not: excluirId } } : {}),
      status: { not: "CANCELADO" },
      servico: { tipo: { in: TIPOS_ESTADIA } },
      dataHoraInicio: { lt: startOfDayBR(fimKey) },
      dataHoraFim: { gt: startOfDayBR(inicioKey) },
    },
    select: { dataHoraInicio: true, dataHoraFim: true, checkoutEm: true, servico: { select: { tipo: true } } },
  });
  const mapa = new Map<string, OcupacaoDia>();
  for (let d = inicioKey; d < fimKey; d = somarDias(d, 1)) {
    mapa.set(d, { hospedagem: 0, creche: 0 });
  }
  for (const r of reservas) {
    const tipo = r.servico?.tipo;
    if (!isTipoEstadia(tipo)) continue;
    // Saiu antes do combinado: as noites que sobraram voltam a ficar livres.
    const fim = r.checkoutEm && r.checkoutEm < r.dataHoraFim ? r.checkoutEm : r.dataHoraFim;
    for (const d of diasOcupados(tipo, toDateKeyBR(r.dataHoraInicio), toDateKeyBR(fim))) {
      const dia = mapa.get(d);
      if (!dia) continue;
      if (tipo === "HOSPEDAGEM") dia.hospedagem += 1;
      else dia.creche += 1;
    }
  }
  return mapa;
}

/**
 * Dias fechados (sem vaga): toda a equipe ativa com folga/feriado cobrindo o
 * dia inteiro. É o "Fechar datas" da Hospedagem, o mesmo bloqueio de
 * "Folga ou feriado" da Agenda.
 */
export async function diasFechados(
  unidadeId: string,
  dias: string[],
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<Set<string>> {
  const fechados = new Set<string>();
  if (dias.length === 0) return fechados;
  const ordenados = [...dias].sort();
  const profissionais = await db.profissional.findMany({
    where: { unidadeId, ativo: true },
    select: {
      id: true,
      bloqueiosAgenda: {
        where: {
          dataInicio: { lte: startOfDayBR(somarDias(ordenados[ordenados.length - 1], 1)) },
          dataFim: { gte: startOfDayBR(ordenados[0]) },
        },
        select: { dataInicio: true, dataFim: true },
      },
    },
  });
  if (profissionais.length === 0) return fechados;
  for (const d of ordenados) {
    const inicio = startOfDayBR(d).getTime();
    const fim = startOfDayBR(somarDias(d, 1)).getTime() - 60_000;
    const todos = profissionais.every((p) =>
      p.bloqueiosAgenda.some((b) => b.dataInicio.getTime() <= inicio && b.dataFim.getTime() >= fim),
    );
    if (todos) fechados.add(d);
  }
  return fechados;
}

export type DiaDisponivel = {
  dateKey: string;
  ocupados: number;
  vagas: number;
  livres: number;
};

/** Vagas livres por dia pro tipo (hospedagem por noite, creche por dia). */
export async function disponibilidadeEstadia(
  unidade: { id: string; vagasHospedagem: number; vagasCreche: number },
  tipo: TipoEstadia,
  inicioKey: string,
  dias: number,
): Promise<DiaDisponivel[]> {
  const fimKey = somarDias(inicioKey, dias);
  const mapa = await ocupacaoPorDia(unidade.id, inicioKey, fimKey);
  const vagas = tipo === "HOSPEDAGEM" ? unidade.vagasHospedagem : unidade.vagasCreche;
  return [...mapa.entries()].map(([dateKey, oc]) => {
    const ocupados = tipo === "HOSPEDAGEM" ? oc.hospedagem : oc.creche;
    return { dateKey, ocupados, vagas, livres: Math.max(0, vagas - ocupados) };
  });
}

/** Janela de funcionamento do dia (creche e horário de check-in). */
async function janelaDoDia(
  unidadeId: string,
  dateKey: string,
): Promise<{ inicio: string; fim: string } | null> {
  const dia = await prisma.horarioFuncionamento.findFirst({
    where: { unidadeId, diaSemana: getDiaSemanaFromDateKey(dateKey) },
  });
  if (!dia) return null;
  return { inicio: dateToTimeString(dia.horaInicio), fim: dateToTimeString(dia.horaFim) };
}

export type NovaEstadia = {
  accountId: string;
  unidadeId: string;
  clienteId: string;
  petIds: string[];
  servicoId: string;
  checkinKey: string;
  /** "HH:MM"; creche usa a abertura do dia. */
  checkinHora?: string | null;
  /** Só hospedagem. */
  checkoutKey?: string | null;
  origem: "APP" | "RECEPCAO";
  observacao?: string | null;
};

export type ResultadoEstadia =
  | {
      ok: true;
      ids: string[];
      tipo: TipoEstadia;
      servicoNome: string;
      noites: number;
      precoUnitario: number;
      total: number;
      dataHoraInicio: Date;
      dataHoraFim: Date;
    }
  | { ok: false; error: string };

/**
 * Cria a reserva (um agendamento por pet) conferindo a vaga de cada dia
 * dentro da transação. Valor = diária × noites × pets (creche: preço × pets).
 */
export async function criarEstadia(params: NovaEstadia): Promise<ResultadoEstadia> {
  const { unidadeId, petIds } = params;
  const pets = [...new Set(petIds)];
  if (pets.length === 0) return { ok: false, error: "Escolha pelo menos um pet." };

  const [unidade, servico, profissional] = await Promise.all([
    prisma.unidade.findFirst({
      where: { id: unidadeId, accountId: params.accountId },
      select: { id: true, vagasHospedagem: true, vagasCreche: true },
    }),
    prisma.servico.findFirst({
      where: { id: params.servicoId, unidadeId, ativo: true },
    }),
    prisma.profissional.findFirst({
      where: { unidadeId, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true },
    }),
  ]);
  if (!unidade) return { ok: false, error: "Unidade não encontrada." };
  if (!servico || !isTipoEstadia(servico.tipo)) {
    return { ok: false, error: "Serviço de hospedagem ou creche não encontrado." };
  }
  if (!profissional) {
    return { ok: false, error: "Cadastre um cuidador na equipe antes de receber reservas." };
  }
  const tipo = servico.tipo;

  const hojeKey = toDateKeyBR(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.checkinKey) || params.checkinKey < hojeKey) {
    return { ok: false, error: "Escolha uma data a partir de hoje." };
  }

  let checkoutKey = params.checkinKey;
  let noites = 1;
  if (tipo === "HOSPEDAGEM") {
    checkoutKey = params.checkoutKey ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkoutKey)) {
      return { ok: false, error: "Escolha a data de check-out." };
    }
    noites = noitesEntre(params.checkinKey, checkoutKey);
    if (noites < 1) return { ok: false, error: "O check-out precisa ser depois do check-in." };
    if (noites > MAX_NOITES) {
      return { ok: false, error: `A estadia pode ter até ${MAX_NOITES} noites.` };
    }
  }

  const janela = await janelaDoDia(unidadeId, params.checkinKey);
  const horaEntrada =
    params.checkinHora && /^([01]\d|2[0-3]):[0-5]\d$/.test(params.checkinHora)
      ? params.checkinHora
      : (janela?.inicio ?? "08:00");
  const dataHoraInicio = combineDateAndTimeBR(params.checkinKey, horaEntrada);
  const dataHoraFim =
    tipo === "HOSPEDAGEM"
      ? combineDateAndTimeBR(checkoutKey, CHECKOUT_HORA)
      : combineDateAndTimeBR(params.checkinKey, janela?.fim ?? "18:00");
  if (dataHoraFim <= dataHoraInicio) {
    return { ok: false, error: "Horário de entrada depois do fim do dia." };
  }

  const petsValidos = await prisma.pet.findMany({
    where: { id: { in: pets }, clienteId: params.clienteId, unidadeId },
    select: { id: true },
  });
  if (petsValidos.length !== pets.length) {
    return { ok: false, error: "Pet não encontrado para este tutor." };
  }

  const precoUnitario = Number(servico.preco) * noites;
  const dias = diasOcupados(tipo, params.checkinKey, checkoutKey);
  const vagas = tipo === "HOSPEDAGEM" ? unidade.vagasHospedagem : unidade.vagasCreche;

  const fechados = await diasFechados(unidadeId, dias);
  if (fechados.size > 0) {
    const [, m, dd] = [...fechados][0].split("-");
    return { ok: false, error: `Dia ${dd}/${m} está fechado. Escolha outras datas.` };
  }

  const resultado = await prisma.$transaction(async (tx) => {
    await travarAgenda(tx, unidadeId);
    const repetido = await petJaReservado(tx, unidadeId, pets, dataHoraInicio, dataHoraFim);
    if (repetido) return { erro: repetido, ids: [] as string[] };
    const mapa = await ocupacaoPorDia(unidadeId, dias[0], somarDias(dias[dias.length - 1], 1), tx);
    for (const d of dias) {
      const oc = mapa.get(d);
      const ocupados = tipo === "HOSPEDAGEM" ? (oc?.hospedagem ?? 0) : (oc?.creche ?? 0);
      if (ocupados + pets.length > vagas) {
        const livres = Math.max(0, vagas - ocupados);
        const [, m, dd] = d.split("-");
        return {
          erro:
            livres === 0
              ? `Sem vaga no dia ${dd}/${m}. Escolha outras datas.`
              : `No dia ${dd}/${m} só ${livres === 1 ? "resta 1 vaga" : `restam ${livres} vagas`}.`,
          ids: [] as string[],
        };
      }
    }
    const ids: string[] = [];
    for (const petId of pets) {
      const ag = await tx.agendamento.create({
        data: {
          accountId: params.accountId,
          unidadeId,
          clienteId: params.clienteId,
          profissionalId: profissional.id,
          servicoId: servico.id,
          petId,
          dataHoraInicio,
          dataHoraFim,
          status: "CONFIRMADO",
          precoCobrado: precoUnitario,
          valorTotal: precoUnitario,
          duracaoTotalMinutos: Math.round(
            (dataHoraFim.getTime() - dataHoraInicio.getTime()) / 60_000,
          ),
          origemCriacao: params.origem,
          tipoEntrada: "AGENDADO",
          instrucoesEspeciais: params.observacao ?? null,
        },
      });
      await tx.agendamentoItem.create({
        data: {
          agendamentoId: ag.id,
          servicoId: servico.id,
          valor: precoUnitario,
          duracaoMinutos: ag.duracaoTotalMinutos ?? 0,
        },
      });
      ids.push(ag.id);
    }
    return { erro: null, ids };
  });
  if (resultado.erro !== null) return { ok: false, error: resultado.erro };

  return {
    ok: true,
    ids: resultado.ids,
    tipo,
    servicoNome: servico.nome,
    noites: tipo === "HOSPEDAGEM" ? noites : 0,
    precoUnitario,
    total: precoUnitario * pets.length,
    dataHoraInicio,
    dataHoraFim,
  };
}

/**
 * Troca as datas de uma reserva (o mesmo pet, tutor e serviço): confere vaga
 * e dia fechado sem contar a própria reserva e recalcula o valor.
 */
export async function remarcarEstadia(params: {
  unidadeId: string;
  agendamentoId: string;
  checkinKey: string;
  checkoutKey?: string | null;
}): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const reserva = await prisma.agendamento.findFirst({
    where: { id: params.agendamentoId, unidadeId: params.unidadeId },
    select: {
      id: true,
      petId: true,
      status: true,
      dataHoraInicio: true,
      servico: { select: { id: true, tipo: true, preco: true } },
      unidade: { select: { vagasHospedagem: true, vagasCreche: true } },
    },
  });
  if (!reserva || !reserva.servico || !isTipoEstadia(reserva.servico.tipo)) {
    return { ok: false, error: "Reserva não encontrada." };
  }
  if (reserva.status === "CANCELADO" || reserva.status === "COMPARECEU") {
    return { ok: false, error: "Só dá pra remarcar reserva que ainda não entrou." };
  }
  const tipo = reserva.servico.tipo;
  const hojeKey = toDateKeyBR(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.checkinKey) || params.checkinKey < hojeKey) {
    return { ok: false, error: "Escolha uma data a partir de hoje." };
  }
  let checkoutKey = params.checkinKey;
  let noites = 1;
  if (tipo === "HOSPEDAGEM") {
    checkoutKey = params.checkoutKey ?? "";
    noites = noitesEntre(params.checkinKey, checkoutKey);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkoutKey) || noites < 1) {
      return { ok: false, error: "O check-out precisa ser depois do check-in." };
    }
    if (noites > MAX_NOITES) {
      return { ok: false, error: `A estadia pode ter até ${MAX_NOITES} noites.` };
    }
  }

  const dias = diasOcupados(tipo, params.checkinKey, checkoutKey);
  const fechados = await diasFechados(params.unidadeId, dias);
  if (fechados.size > 0) {
    const [, m, dd] = [...fechados][0].split("-");
    return { ok: false, error: `Dia ${dd}/${m} está fechado. Escolha outras datas.` };
  }

  const janela = await janelaDoDia(params.unidadeId, params.checkinKey);
  const horaEntrada = formatarHora(reserva.dataHoraInicio);
  const dataHoraInicio = combineDateAndTimeBR(params.checkinKey, horaEntrada);
  const dataHoraFim =
    tipo === "HOSPEDAGEM"
      ? combineDateAndTimeBR(checkoutKey, CHECKOUT_HORA)
      : combineDateAndTimeBR(params.checkinKey, janela?.fim ?? "18:00");
  const valor = Number(reserva.servico.preco) * noites;
  const vagas =
    tipo === "HOSPEDAGEM" ? reserva.unidade?.vagasHospedagem ?? 0 : reserva.unidade?.vagasCreche ?? 0;

  const erro = await prisma.$transaction(async (tx) => {
    await travarAgenda(tx, params.unidadeId);
    if (reserva.petId) {
      const repetido = await petJaReservado(
        tx,
        params.unidadeId,
        [reserva.petId],
        dataHoraInicio,
        dataHoraFim,
        reserva.id,
      );
      if (repetido) return repetido;
    }
    const mapa = await ocupacaoPorDia(
      params.unidadeId,
      dias[0],
      somarDias(dias[dias.length - 1], 1),
      tx,
      reserva.id,
    );
    for (const d of dias) {
      const oc = mapa.get(d);
      const ocupados = tipo === "HOSPEDAGEM" ? (oc?.hospedagem ?? 0) : (oc?.creche ?? 0);
      if (ocupados + 1 > vagas) {
        const [, m, dd] = d.split("-");
        return `Sem vaga no dia ${dd}/${m}. Escolha outras datas.`;
      }
    }
    const duracao = Math.round((dataHoraFim.getTime() - dataHoraInicio.getTime()) / 60_000);
    await tx.agendamento.update({
      where: { id: reserva.id },
      data: {
        dataHoraInicio,
        dataHoraFim,
        precoCobrado: valor,
        valorTotal: valor,
        duracaoTotalMinutos: duracao,
      },
    });
    await tx.agendamentoItem.updateMany({
      where: { agendamentoId: reserva.id, servicoId: reserva.servico!.id },
      data: { valor, duracaoMinutos: duracao },
    });
    return null;
  });
  if (erro) return { ok: false, error: erro };
  return { ok: true, total: valor };
}

export type EstadiaResumo = {
  id: string;
  tipo: TipoEstadia;
  servicoNome: string;
  petNome: string;
  petRaca: string | null;
  petFoto: string | null;
  alergias: string | null;
  observacoes: string | null;
  instrucoes: string | null;
  tutorNome: string;
  tutorTelefone: string;
  checkinKey: string;
  checkinHora: string;
  checkoutKey: string;
  status: string;
  /** Já fez check-in (COMPARECEU). */
  hospedado: boolean;
  saiu: boolean;
  valor: number;
};

/** Estadias que tocam o dia: entram, saem, estão hospedadas ou na creche. */
export async function estadiasDoDia(
  unidadeId: string,
  dateKey: string,
): Promise<EstadiaResumo[]> {
  const reservas = await prisma.agendamento.findMany({
    where: {
      unidadeId,
      status: { not: "CANCELADO" },
      servico: { tipo: { in: TIPOS_ESTADIA } },
      dataHoraInicio: { lt: startOfDayBR(somarDias(dateKey, 1)) },
      OR: [
        { dataHoraFim: { gte: startOfDayBR(dateKey) } },
        // Passou do dia de sair e ninguém registrou: o pet ainda está aqui.
        ...(dateKey === toDateKeyBR(new Date())
          ? [{ status: "COMPARECEU" as const, checkoutEm: null, servico: { tipo: "HOSPEDAGEM" as const } }]
          : []),
      ],
    },
    orderBy: { dataHoraInicio: "asc" },
    select: {
      id: true,
      status: true,
      dataHoraInicio: true,
      dataHoraFim: true,
      checkoutEm: true,
      precoCobrado: true,
      instrucoesEspeciais: true,
      servico: { select: { nome: true, tipo: true } },
      cliente: { select: { nome: true, telefone: true } },
      pet: { select: { nome: true, raca: true, fotoUrl: true, alergias: true, observacoes: true } },
    },
  });
  return reservas.flatMap((r) => {
    const tipo = r.servico?.tipo;
    if (!isTipoEstadia(tipo)) return [];
    return [
      {
        id: r.id,
        tipo,
        servicoNome: r.servico?.nome ?? "",
        petNome: r.pet?.nome ?? "Pet",
        petRaca: r.pet?.raca ?? null,
        petFoto: r.pet?.fotoUrl ?? null,
        alergias: r.pet?.alergias ?? null,
        observacoes: r.pet?.observacoes ?? null,
        instrucoes: r.instrucoesEspeciais,
        tutorNome: r.cliente.nome,
        tutorTelefone: r.cliente.telefone,
        checkinKey: toDateKeyBR(r.dataHoraInicio),
        checkinHora: formatarHora(r.dataHoraInicio),
        checkoutKey: toDateKeyBR(r.dataHoraFim),
        status: r.status,
        hospedado: r.status === "COMPARECEU",
        saiu: Boolean(r.checkoutEm),
        valor: Number(r.precoCobrado),
      },
    ];
  });
}

/** KPIs do dashboard com o módulo Hospedagem ligado. */
export async function kpisHospedagem(
  unidadeId: string,
  agora: Date,
): Promise<import("@/lib/painel-pet").PainelPetKpi[]> {
  const hojeKey = toDateKeyBR(agora);
  const [unidade, estadias] = await Promise.all([
    prisma.unidade.findUniqueOrThrow({
      where: { id: unidadeId },
      select: { vagasHospedagem: true, vagasCreche: true },
    }),
    estadiasDoDia(unidadeId, hojeKey),
  ]);
  const hotel = estadias.filter((e) => e.tipo === "HOSPEDAGEM");
  const hospedesHoje = hotel.filter((e) => e.checkinKey <= hojeKey && e.checkoutKey > hojeKey).length;
  const entradas = hotel.filter((e) => e.checkinKey === hojeKey).length;
  const saidas = hotel.filter((e) => e.checkoutKey === hojeKey).length;
  const creche = estadias.filter((e) => e.tipo === "CRECHE").length;
  return [
    {
      id: "hospedes-hoje",
      rotulo: "Hóspedes hoje",
      valor: `${hospedesHoje} de ${unidade.vagasHospedagem}`,
      detalhe: hospedesHoje >= unidade.vagasHospedagem ? "hotel lotado" : "ocupação do hotel",
      icone: "cachorro",
      href: "/hospedagem",
      cheio: unidade.vagasHospedagem > 0 && hospedesHoje >= unidade.vagasHospedagem,
    },
    {
      id: "checkin-checkout",
      rotulo: "Check-ins e check-outs hoje",
      valor: `${entradas} / ${saidas}`,
      detalhe: `${entradas} ${entradas === 1 ? "entrada" : "entradas"}, ${saidas} ${saidas === 1 ? "saída" : "saídas"}`,
      icone: "coleira",
      href: "/hospedagem",
    },
    {
      id: "creche-hoje",
      rotulo: "Creche hoje",
      valor: `${creche} de ${unidade.vagasCreche}`,
      detalhe: creche >= unidade.vagasCreche ? "creche lotada" : "pets no day care",
      icone: "cuidado",
      href: "/hospedagem",
      cheio: unidade.vagasCreche > 0 && creche >= unidade.vagasCreche,
    },
  ];
}
