import {
  calcularTodosSlots,
  horariosEfetivosProfissional,
  regrasTurno,
  validarHorarioDisponivel,
  type SlotAgendamento,
} from "@/lib/agenda-disponibilidade";
import {
  addMinutes,
  combineDateAndTimeBR,
  endOfDayBR,
  startOfDayBR,
} from "@/lib/agenda-date";
import {
  criarAgendamentoMultiServico,
} from "@/lib/agendamento-criacao";
import {
  HORARIO_CONFIG_DEFAULTS,
  getHorarioConfig,
  toRegrasAgendamentoProfissional,
  type HorarioConfigData,
} from "@/lib/horario-config";
import { isNichoPetshop } from "@/lib/nicho";
import {
  INTERVALO_RETORNO_DIAS_DEFAULT,
  PORTE_VALUES,
  isIntervaloRetornoDias,
} from "@/lib/petshop";
import { resolverPetParaAgendamento } from "@/lib/petshop-agendamento";
import {
  criarEstadia,
  disponibilidadeEstadia,
  isTipoEstadia,
  noitesEntre,
  WHERE_FORA_DE_ESTADIA,
} from "@/lib/hospedagem";
import type { Prisma } from "@/generated/prisma/client";
import { travarAgenda } from "@/lib/agenda-trava";
import { prisma } from "@/lib/prisma";
import { idsClientesPorTelefone } from "@/lib/telefone-busca";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import type { ScopeWhere } from "@/lib/unidade-scope";
import { validarRegrasFuncionamentoAgendamento } from "@/lib/agenda-validacao";
import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const storeAgendarSchema = z.object({
  servicoIds: z.array(z.string().min(1)).min(1, "Selecione ao menos um serviço."),
  profissionalId: z.string().nullable().optional(),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  horaInicio: z.string().trim().regex(timeRegex, "Horário inválido."),
  clienteNome: z.string().trim().min(2, "Informe seu nome."),
  clienteTelefone: z.string().trim().min(8, "Informe um telefone válido."),
  clienteEmail: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.email("E-mail inválido.").optional()),
  petId: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.string().min(1).optional()),
  petNome: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.string().min(2).max(80).optional()),
  petRaca: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.string().min(2).max(80).optional()),
  petPorte: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.enum(PORTE_VALUES).optional()),
  /** Passeio em grupo: pets já cadastrados do tutor que vão no mesmo horário. */
  petIds: z.array(z.string().min(1)).max(30).optional(),
});

export function codigoAgendamentoStore(id: string): string {
  return id.slice(-8).toUpperCase();
}

export type StoreAgendarInput = z.infer<typeof storeAgendarSchema>;

async function loadDisponibilidadeContext(
  scopeWhere: ScopeWhere,
  profissionalId: string,
  dateKey: string,
  /** Remarcação: o próprio agendamento não ocupa o horário. */
  excluirAgendamentoId?: string | null,
  db: Prisma.TransactionClient | typeof prisma = prisma,
) {
  const dayStart = startOfDayBR(dateKey);
  const dayEnd = endOfDayBR(dateKey);

  const profissional = await db.profissional.findFirst({
    where: { id: profissionalId, ...scopeWhere, ativo: true },
    include: { horariosTrabalho: true },
  });

  if (!profissional) return null;

  const [bloqueios, agendamentos, horariosFuncionamento] = await Promise.all([
    db.bloqueioAgenda.findMany({
      where: {
        profissionalId,
        dataInicio: { lte: dayEnd },
        dataFim: { gte: dayStart },
      },
    }),
    db.agendamento.findMany({
      where: {
        ...scopeWhere,
        profissionalId,
        ...(excluirAgendamentoId ? { id: { not: excluirAgendamentoId } } : {}),
        dataHoraInicio: { lte: dayEnd },
        dataHoraFim: { gte: dayStart },
        // Hotel e creche não ocupam a grade de horários do profissional.
        AND: [WHERE_FORA_DE_ESTADIA],
      },
      select: {
        id: true,
        dataHoraInicio: true,
        dataHoraFim: true,
        status: true,
        servicoId: true,
      },
    }),
    db.horarioFuncionamento.findMany({
      where: scopeWhere,
    }),
  ]);

  return {
    profissional,
    bloqueios,
    agendamentos,
    horariosFuncionamento,
  };
}

async function getHorarioConfigForScope(
  accountId: string,
  unidadeId: string | null,
): Promise<HorarioConfigData> {
  if (unidadeId) {
    const config = await prisma.horarioConfig.findUnique({
      where: { unidadeId },
    });
    if (config) {
      return {
        intervaloEntreAtendimentos: config.intervaloEntreAtendimentos,
        antecedenciaMinimaHoras: config.antecedenciaMinimaHoras,
        limiteMaximoDias: config.limiteMaximoDias,
        toleranciaAtrasoMinutos: config.toleranciaAtrasoMinutos,
        duracaoMaximaMinutos: config.duracaoMaximaMinutos,
        horarioAlmocoInicio: config.horarioAlmocoInicio,
        horarioAlmocoFim: config.horarioAlmocoFim,
        horarioAlmocoAtivo: config.horarioAlmocoAtivo,
        intervaloRetornoDias: isIntervaloRetornoDias(config.intervaloRetornoDias)
          ? config.intervaloRetornoDias
          : INTERVALO_RETORNO_DIAS_DEFAULT,
      };
    }
    // Não procurar a unidade aberta na tela: no WhatsApp não existe página, e isso quebrava.
    return HORARIO_CONFIG_DEFAULTS;
  }
  return getHorarioConfig(accountId);
}

export async function listarSlotsStore(params: {
  accountId: string;
  scopeWhere: ScopeWhere;
  unidadeId: string | null;
  profissionalId: string | null;
  dateKey: string;
  servicoIds: string[];
  excluirAgendamentoId?: string | null;
}): Promise<{
  slots: SlotAgendamento[];
  /** Mapa horário → profissionalId quando "sem preferência" */
  slotProfissionais?: Record<string, string>;
}> {
  const { accountId, scopeWhere, unidadeId, profissionalId, dateKey, servicoIds, excluirAgendamentoId } =
    params;

  const servicos = await prisma.servico.findMany({
    where: { id: { in: servicoIds }, ...scopeWhere, ativo: true },
  });

  if (servicos.length !== servicoIds.length || servicos.length === 0) {
    return { slots: [] };
  }

  const duracaoMinutos = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
  const horarioConfig = await getHorarioConfigForScope(accountId, unidadeId);
  const turno = regrasTurno(servicos);

  if (profissionalId) {
    const context = await loadDisponibilidadeContext(
      scopeWhere,
      profissionalId,
      dateKey,
      excluirAgendamentoId,
    );
    if (!context) return { slots: [] };

    return {
      slots: calcularTodosSlots({
        dateKey,
        duracaoMinutos,
        horariosTrabalho: horariosEfetivosProfissional(
          context.profissional,
          context.horariosFuncionamento,
        ),
        horariosFuncionamento: context.horariosFuncionamento,
        bloqueios: context.bloqueios,
        agendamentos: context.agendamentos,
        regras: {
          ...toRegrasAgendamentoProfissional(horarioConfig, context.profissional),
          ...turno,
        },
      }),
    };
  }

  // Sem preferência: união de slots de todos os profissionais ativos
  const profissionais = await prisma.profissional.findMany({
    where: { ...scopeWhere, ativo: true },
    select: { id: true },
    orderBy: { nome: "asc" },
  });

  const slotMap = new Map<string, string>();
  const disponiveis = new Map<string, SlotAgendamento>();

  for (const pro of profissionais) {
    const context = await loadDisponibilidadeContext(
      scopeWhere,
      pro.id,
      dateKey,
      excluirAgendamentoId,
    );
    if (!context) continue;

    const slots = calcularTodosSlots({
      dateKey,
      duracaoMinutos,
      horariosTrabalho: horariosEfetivosProfissional(
        context.profissional,
        context.horariosFuncionamento,
      ),
      horariosFuncionamento: context.horariosFuncionamento,
      bloqueios: context.bloqueios,
      agendamentos: context.agendamentos,
      regras: {
        ...toRegrasAgendamentoProfissional(horarioConfig, context.profissional),
        ...turno,
      },
    });

    for (const slot of slots) {
      if (slot.disponivel && !disponiveis.has(slot.hora)) {
        disponiveis.set(slot.hora, slot);
        slotMap.set(slot.hora, pro.id);
      }
    }
  }

  const slots = [...disponiveis.values()].sort((a, b) =>
    a.hora.localeCompare(b.hora),
  );

  return {
    slots,
    slotProfissionais: Object.fromEntries(slotMap),
  };
}

export async function listarPetsStorePorTelefone(params: {
  accountId: string;
  scopeWhere: ScopeWhere;
  unidadeId: string | null;
  nicho: string | null;
  telefone: string;
}) {
  if (!isNichoPetshop(params.nicho) || !params.unidadeId) return [];
  const ids = await idsClientesPorTelefone(params.scopeWhere, params.telefone);
  if (ids.length === 0) return [];

  const cliente = await prisma.cliente.findFirst({
    where: { ...params.scopeWhere, id: { in: ids } },
    select: { id: true },
  });
  if (!cliente) return [];

  return prisma.pet.findMany({
    where: { clienteId: cliente.id, unidadeId: params.unidadeId },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, raca: true, porte: true, fotoUrl: true },
  });
}

/** Tutor/cliente do agendamento público: pelo login do app, pelo telefone ou novo. */
export async function resolverClienteStore(params: {
  accountId: string;
  scopeWhere: ScopeWhere;
  unidadeId: string | null;
  clienteId: string | null;
  nome: string;
  telefone: string;
  email?: string;
}) {
  const { accountId, scopeWhere, unidadeId } = params;
  const input = {
    clienteNome: params.nome,
    clienteTelefone: params.telefone,
    clienteEmail: params.email,
  };
  let cliente = params.clienteId
    ? await prisma.cliente.findFirst({
        where: { id: params.clienteId, accountId },
      })
    : await prisma.cliente.findFirst({
        where: {
          ...scopeWhere,
          id: { in: await idsClientesPorTelefone(scopeWhere, input.clienteTelefone) },
        },
      });

  if (!cliente) {
    const pessoaGlobalId = await resolverPessoaGlobal(
      null,
      input.clienteTelefone,
    );
    cliente = await prisma.cliente.create({
      data: {
        accountId,
        unidadeId,
        nome: input.clienteNome,
        telefone: input.clienteTelefone,
        email: input.clienteEmail ?? null,
        pessoaGlobalId,
        criadoPor: "APP",
      },
    });
  } else if (input.clienteEmail && !cliente.email) {
    cliente = await prisma.cliente.update({
      where: { id: cliente.id },
      data: { email: input.clienteEmail },
    });
  }

  return cliente;
}

export async function criarAgendamentoStore(params: {
  accountId: string;
  scopeWhere: ScopeWhere;
  unidadeId: string | null;
  nicho?: string | null;
  input: StoreAgendarInput;
  /** Quando "sem preferência", profissional resolvido pelo slot */
  profissionalResolvidoId?: string | null;
  /** Cliente já identificado (app logado): dispensa a busca por telefone. */
  clienteId?: string | null;
}): Promise<
  | {
      ok: true;
      agendamentoId: string;
      codigo: string;
      dataHoraInicio: string;
      dataHoraFim: string;
      profissionalNome: string;
      servicosNomes: string[];
      valorTotal: number;
      duracaoMinutos: number;
      /** Passeio em grupo: quantos pets foram agendados. */
      pets: number;
    }
  | { ok: false; error: string }
> {
  const { accountId, scopeWhere, unidadeId, input } = params;

  const profissionalId =
    input.profissionalId && input.profissionalId !== "qualquer"
      ? input.profissionalId
      : params.profissionalResolvidoId ?? null;

  if (!profissionalId) {
    return {
      ok: false,
      error: "Selecione um profissional ou tente outro horário.",
    };
  }

  const servicos = await prisma.servico.findMany({
    where: { id: { in: input.servicoIds }, ...scopeWhere, ativo: true },
  });

  if (servicos.length !== input.servicoIds.length) {
    return { ok: false, error: "Um ou mais serviços não foram encontrados." };
  }

  const duracaoTotal = servicos.reduce((acc, s) => acc + s.duracaoMinutos, 0);
  const horarioConfig = await getHorarioConfigForScope(accountId, unidadeId);
  const turno = regrasTurno(servicos);

  if (
    horarioConfig.duracaoMaximaMinutos > 0 &&
    duracaoTotal > horarioConfig.duracaoMaximaMinutos
  ) {
    return {
      ok: false,
      error: `A duração total (${duracaoTotal} min) excede o limite configurado.`,
    };
  }

  const context = await loadDisponibilidadeContext(
    scopeWhere,
    profissionalId,
    input.dateKey,
  );

  if (!context) {
    return { ok: false, error: "Profissional não encontrado." };
  }

  const horariosFuncionamento = context.horariosFuncionamento;
  if (horariosFuncionamento.length > 0) {
    const validacaoRegras = validarRegrasFuncionamentoAgendamento({
      dateKey: input.dateKey,
      horaInicio: input.horaInicio,
      duracaoMinutos: duracaoTotal,
      horariosFuncionamento,
      horarioConfig,
      profissionalAlmoco: context.profissional,
      nicho: params.nicho,
    });

    if (!validacaoRegras.valido) {
      return { ok: false, error: validacaoRegras.message };
    }
  }

  const conferirHorario = (ctx: NonNullable<typeof context>) =>
    validarHorarioDisponivel({
      dateKey: input.dateKey,
      horaInicio: input.horaInicio,
      duracaoMinutos: duracaoTotal,
      horariosTrabalho: horariosEfetivosProfissional(
        ctx.profissional,
        ctx.horariosFuncionamento,
      ),
      horariosFuncionamento: ctx.horariosFuncionamento,
      bloqueios: ctx.bloqueios,
      agendamentos: ctx.agendamentos,
      regras: {
        ...toRegrasAgendamentoProfissional(horarioConfig, ctx.profissional),
        ...turno,
      },
      nicho: params.nicho,
    });
  const validacao = conferirHorario(context);

  if (!validacao.disponivel) {
    return {
      ok: false,
      error: validacao.motivo ?? "Horário indisponível.",
    };
  }

  const dataHoraInicio = combineDateAndTimeBR(input.dateKey, input.horaInicio);
  const dataHoraFim = addMinutes(dataHoraInicio, duracaoTotal);

  const cliente = await resolverClienteStore({
    accountId,
    scopeWhere,
    unidadeId,
    clienteId: params.clienteId ?? null,
    nome: input.clienteNome,
    telefone: input.clienteTelefone,
    email: input.clienteEmail,
  });

  const isPetshop = isNichoPetshop(params.nicho);
  // Passeio em grupo: o tutor escolhe quais pets vão (e pode cadastrar um
  // novo). Cada pet vira um agendamento próprio no mesmo turno.
  const emGrupo = isPetshop && (turno.capacidadeSlot ?? 1) > 1;
  const petIdsPedidos = emGrupo
    ? [...new Set([...(input.petIds ?? []), ...(input.petId ? [input.petId] : [])])]
    : [];
  const petIds: string[] = [];
  for (const id of petIdsPedidos) {
    const r = await resolverPetParaAgendamento(prisma, {
      isPetshop,
      clienteId: cliente.id,
      unidadeId,
      petId: id,
    });
    if (r.error || !r.petId) return { ok: false, error: r.error ?? "Pet não encontrado." };
    petIds.push(r.petId);
  }
  if (!emGrupo || input.petNome) {
    const petResult = await resolverPetParaAgendamento(prisma, {
      isPetshop,
      clienteId: cliente.id,
      unidadeId,
      petId: emGrupo ? undefined : input.petId,
      petNovo: {
        nome: input.petNome,
        raca: input.petRaca,
        porte: input.petPorte,
      },
    });
    if (petResult.error) {
      return { ok: false, error: petResult.error };
    }
    petIds.push(petResult.petId as string);
  }
  if (emGrupo && petIds.length === 0) {
    return { ok: false, error: "Escolha pelo menos um pet para o passeio." };
  }

  const resultado = await prisma.$transaction(async (tx) => {
    await travarAgenda(tx, profissionalId);
    const atual = await loadDisponibilidadeContext(
      scopeWhere,
      profissionalId,
      input.dateKey,
      undefined,
      tx,
    );
    const livre = atual ? conferirHorario(atual).disponivel : false;
    if (!livre && !emGrupo) {
      return {
        ids: [] as string[],
        erro: "Esse horário acabou de ser preenchido. Escolha outro.",
      };
    }
    if (emGrupo) {
      // Confere a vaga de novo dentro da transação (dois tutores ao mesmo tempo).
      const ocupados = await tx.agendamento.count({
        where: {
          profissionalId,
          servicoId: turno.turnoServicoId,
          dataHoraInicio,
          status: { not: "CANCELADO" },
        },
      });
      const restam = (turno.capacidadeSlot ?? 1) - ocupados;
      if (petIds.length > restam) {
        return {
          ids: [] as string[],
          erro:
            restam <= 0
              ? "Esse passeio acabou de lotar. Escolha outro horário."
              : `Esse passeio tem só ${restam} ${restam === 1 ? "vaga" : "vagas"}. Escolha menos pets ou outro horário.`,
        };
      }
    }
    const criados: string[] = [];
    for (const petId of emGrupo ? petIds : [petIds[0] ?? null]) {
      const { agendamento } = await criarAgendamentoMultiServico(tx, {
        accountId,
        unidadeId,
        clienteId: cliente!.id,
        clienteNome: cliente!.nome,
        profissionalId,
        servicoIds: input.servicoIds,
        servicos,
        dataHoraInicio,
        dataHoraFim,
        status: "CONFIRMADO",
        origemCriacao: "APP",
        tipoEntrada: "AGENDADO",
        plano: null,
        petId,
      });
      criados.push(agendamento.id);
    }
    return { ids: criados, erro: null };
  });
  if (resultado.erro !== null) return { ok: false, error: resultado.erro };
  const agendamento = { id: resultado.ids[0] };

  const valorTotal =
    servicos.reduce((acc, s) => acc + Number(s.preco), 0) * resultado.ids.length;

  return {
    ok: true,
    agendamentoId: agendamento.id,
    codigo: codigoAgendamentoStore(agendamento.id),
    dataHoraInicio: dataHoraInicio.toISOString(),
    dataHoraFim: dataHoraFim.toISOString(),
    profissionalNome: context.profissional.nome,
    servicosNomes: servicos.map((s) => s.nome),
    valorTotal,
    duracaoMinutos: duracaoTotal,
    pets: resultado.ids.length,
  };
}

const textoOpcional = z.preprocess((value) => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, z.string().optional());

/** Reserva pública de hotel (check-in e check-out) ou creche (um dia). */
export const storeEstadiaSchema = z.object({
  servicoId: z.string().min(1, "Escolha o serviço."),
  checkinKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  checkinHora: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : undefined),
    z.string().regex(timeRegex, "Horário inválido.").optional(),
  ),
  checkoutKey: textoOpcional,
  clienteNome: z.string().trim().min(2, "Informe seu nome."),
  clienteTelefone: z.string().trim().min(8, "Informe um telefone válido."),
  clienteEmail: z.preprocess((value) => {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }, z.email("E-mail inválido.").optional()),
  petIds: z.array(z.string().min(1)).max(30).optional(),
  petNome: textoOpcional,
  petRaca: textoOpcional,
  petPorte: textoOpcional,
});

export async function criarEstadiaStore(params: {
  accountId: string;
  scopeWhere: ScopeWhere;
  unidadeId: string | null;
  input: z.infer<typeof storeEstadiaSchema>;
  clienteId?: string | null;
}) {
  const { accountId, scopeWhere, unidadeId, input } = params;
  if (!unidadeId) return { ok: false as const, error: "Unidade inválida." };
  // Confere a vaga antes de cadastrar tutor e pet (a criação confere de novo).
  const previa = await disponibilidadeEstadiaStore({
    unidadeId,
    scopeWhere,
    servicoId: input.servicoId,
    inicioKey: input.checkinKey,
    dias: Math.max(
      1,
      input.checkoutKey && input.checkoutKey > input.checkinKey
        ? noitesEntre(input.checkinKey, input.checkoutKey)
        : 1,
    ),
  });
  if (!previa) return { ok: false as const, error: "Serviço não encontrado." };
  const qtdPets = (input.petIds?.length ?? 0) + (input.petNome ? 1 : 0);
  const semVaga = previa.dias.find((d) => d.livres < Math.max(qtdPets, 1));
  if (semVaga) {
    const [, m, dd] = semVaga.dateKey.split("-");
    return {
      ok: false as const,
      error:
        semVaga.livres === 0
          ? `Sem vaga no dia ${dd}/${m}. Escolha outras datas.`
          : `No dia ${dd}/${m} só ${semVaga.livres === 1 ? "resta 1 vaga" : `restam ${semVaga.livres} vagas`}.`,
    };
  }
  const cliente = await resolverClienteStore({
    accountId,
    scopeWhere,
    unidadeId,
    clienteId: params.clienteId ?? null,
    nome: input.clienteNome,
    telefone: input.clienteTelefone,
    email: input.clienteEmail,
  });
  const petIds = [...(input.petIds ?? [])];
  if (input.petNome) {
    const novo = await resolverPetParaAgendamento(prisma, {
      isPetshop: true,
      clienteId: cliente.id,
      unidadeId,
      petNovo: { nome: input.petNome, raca: input.petRaca, porte: input.petPorte },
    });
    if (novo.error || !novo.petId) {
      return { ok: false as const, error: novo.error ?? "Não foi possível cadastrar o pet." };
    }
    petIds.push(novo.petId);
  }
  const r = await criarEstadia({
    accountId,
    unidadeId,
    clienteId: cliente.id,
    petIds,
    servicoId: input.servicoId,
    checkinKey: input.checkinKey,
    checkinHora: input.checkinHora,
    checkoutKey: input.checkoutKey,
    origem: "APP",
  });
  if (!r.ok) return r;
  return {
    ok: true as const,
    agendamentoId: r.ids[0],
    codigo: codigoAgendamentoStore(r.ids[0]),
    dataHoraInicio: r.dataHoraInicio.toISOString(),
    dataHoraFim: r.dataHoraFim.toISOString(),
    profissionalNome: r.tipo === "HOSPEDAGEM" ? `${r.noites} ${r.noites === 1 ? "noite" : "noites"}` : "Creche",
    servicosNomes: [r.servicoNome],
    valorTotal: r.total,
    pets: r.ids.length,
  };
}

/** Dias com vaga pro site: hospedagem por noite, creche por dia. */
export async function disponibilidadeEstadiaStore(params: {
  unidadeId: string;
  scopeWhere: ScopeWhere;
  servicoId: string;
  inicioKey: string;
  dias: number;
}) {
  const [unidade, servico] = await Promise.all([
    prisma.unidade.findUnique({
      where: { id: params.unidadeId },
      select: { id: true, vagasHospedagem: true, vagasCreche: true },
    }),
    prisma.servico.findFirst({
      where: { id: params.servicoId, ...params.scopeWhere, ativo: true },
      select: { tipo: true },
    }),
  ]);
  if (!unidade || !servico || !isTipoEstadia(servico.tipo)) return null;
  const dias = await disponibilidadeEstadia(unidade, servico.tipo, params.inicioKey, params.dias);
  return { tipo: servico.tipo, dias };
}
