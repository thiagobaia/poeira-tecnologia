"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
export type { ClienteListItem } from "@/lib/clientes-listagem-shared";
import { formatarHora, toDateKeyBR } from "@/lib/agenda-date";
import {
  STATUS_AGENDAMENTO_LABELS,
} from "@/lib/agenda-status";
import { formatarData } from "@/lib/format";
import {
  getNomeServicos,
  getServicosDoAgendamento,
} from "@/lib/agendamento-servicos";
import { isNichoEstetica } from "@/lib/nicho";
import { petTemVacinaAtrasada } from "@/lib/petshop";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  buildScopeWhereWithLegacy,
  getUnidadeIdForCreate,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import { normalizarTelefonePessoaGlobal } from "@/lib/resolver-pessoa-global";
import {
  clienteSchema,
  parseClienteFormData,
} from "@/lib/validations/cliente";
import { revalidatePath } from "next/cache";

export type ClienteActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ClienteHistoricoResumo = {
  totalVisitas: number;
  ultimaVisita: string | null;
  ticketMedio: number;
  servicoMaisFrequente: string | null;
};

export type ClienteHistoricoItem = {
  id: string;
  /** Dia no fuso de Brasília (AAAA-MM-DD). */
  dia: string;
  data: string;
  horario: string;
  servicoNome: string;
  profissionalNome: string;
  status: string;
  statusLabel: string;
  cobertoPlano: boolean;
  precoCobrado: number;
};

function calcularResumoHistorico(
  agendamentos: Array<{
    status: string;
    dataHoraInicio: Date;
    precoCobrado: { toString(): string };
    itens?: Array<{
      servicoId: string;
      duracaoMinutos: number;
      valor: { toString(): string };
      cobertoPlano: boolean;
      servico?: { nome: string } | null;
    }>;
    servico?: {
      id?: string;
      nome?: string;
      duracaoMinutos?: number;
      preco?: { toString(): string };
    } | null;
    servicoId?: string | null;
  }>,
): ClienteHistoricoResumo {
  const visitas = agendamentos.filter(
    (agendamento) => agendamento.status === "COMPARECEU",
  );
  const totalVisitas = visitas.length;

  const ultimaVisitaDate =
    totalVisitas > 0
      ? visitas.reduce(
          (max, visita) =>
            visita.dataHoraInicio > max ? visita.dataHoraInicio : max,
          visitas[0].dataHoraInicio,
        )
      : null;

  const ticketMedio =
    totalVisitas > 0
      ? visitas.reduce(
          (sum, visita) => sum + Number(visita.precoCobrado),
          0,
        ) / totalVisitas
      : 0;

  const servicoCounts = new Map<string, number>();

  for (const visita of visitas) {
    for (const servico of getServicosDoAgendamento(visita)) {
      if (!servico.nome) continue;
      servicoCounts.set(
        servico.nome,
        (servicoCounts.get(servico.nome) ?? 0) + 1,
      );
    }
  }

  let servicoMaisFrequente: string | null = null;
  let maxCount = 0;

  for (const [nome, count] of servicoCounts) {
    if (count > maxCount) {
      maxCount = count;
      servicoMaisFrequente = nome;
    }
  }

  return {
    totalVisitas,
    ultimaVisita: ultimaVisitaDate ? formatarData(ultimaVisitaDate) : null,
    ticketMedio,
    servicoMaisFrequente,
  };
}

function revalidateClientesPaths(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/clientes"));
}

export async function buscarHistoricoCliente(
  tenantSlug: string,
  clienteId: string,
) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, ...scopeWhere },
  });

  if (!cliente) {
    return null;
  }

  const agendamentos = await prisma.agendamento.findMany({
    where: { ...scopeWhere, clienteId },
    include: {
      servico: true,
      profissional: true,
      itens: { include: { servico: true } },
    },
    orderBy: { dataHoraInicio: "desc" },
  });

  const historico: ClienteHistoricoItem[] = agendamentos.map((agendamento) => {
    const servicos = getServicosDoAgendamento(agendamento);

    return {
      id: agendamento.id,
      dia: toDateKeyBR(agendamento.dataHoraInicio),
      data: formatarData(agendamento.dataHoraInicio),
      horario: formatarHora(agendamento.dataHoraInicio),
      servicoNome: getNomeServicos(agendamento),
      profissionalNome: agendamento.profissional.nome,
      status: agendamento.status,
      statusLabel: STATUS_AGENDAMENTO_LABELS[agendamento.status],
      cobertoPlano: servicos.some((servico) => servico.cobertoPlano),
      precoCobrado: Number(agendamento.precoCobrado),
    };
  });

  const petshopUnidade = await resolvePetshopUnidade(account.id);
  const nichoContexto = await getUnidadeNichoContext(account.id);
  const isEstetica = isNichoEstetica(nichoContexto.nicho);
  const petsRaw = petshopUnidade
    ? await prisma.pet.findMany({
        where: { clienteId, unidadeId: petshopUnidade.id },
        include: { vacinas: { select: { nome: true, dataAplicacao: true, proximaDose: true } } },
        orderBy: { nome: "asc" },
      })
    : [];

  const [anamneseCount, termoCount] = isEstetica
    ? await Promise.all([
        prisma.anamneseResposta.count({ where: { clienteId } }),
        prisma.termoAceite.count({ where: { clienteId, aceito: true } }),
      ])
    : [0, 0];

  return {
    cliente: {
      id: cliente.id,
      nome: cliente.nome,
      telefone: cliente.telefone,
      cpf: cliente.cpf,
      criadoPor: cliente.criadoPor,
      observacoes: cliente.observacoes,
    },
    resumo: calcularResumoHistorico(agendamentos),
    historico,
    nicho: isEstetica ? "ESTETICA" : petshopUnidade ? "PETSHOP" : null,
    temAnamnese: anamneseCount > 0,
    temTermo: termoCount > 0,
    pets: petsRaw.map((pet) => ({
      id: pet.id,
      nome: pet.nome,
      raca: pet.raca,
      porte: pet.porte,
      fotoUrl: pet.fotoUrl,
      temperamento: pet.temperamento,
      vacinaAtrasada: petTemVacinaAtrasada(pet.vacinas),
    })),
  };
}

const PORTES_VALIDOS = new Set(["PEQUENO", "MEDIO", "GRANDE", "GIGANTE"]);

/** Pets do "Novo tutor" (campo `pets` em JSON). Linha sem nome é ignorada. */
function lerPetsDoFormulario(formData: FormData) {
  const bruto = formData.get("pets")?.toString();
  if (!bruto) return [];
  try {
    const lista = JSON.parse(bruto);
    if (!Array.isArray(lista)) return [];
    return lista
      .slice(0, 10)
      .map((p) => ({
        nome: String(p?.nome ?? "").trim().slice(0, 60),
        porte: PORTES_VALIDOS.has(p?.porte) ? String(p.porte) : null,
        raca: String(p?.raca ?? "").trim().slice(0, 60) || null,
        alergias: String(p?.alergias ?? "").trim().slice(0, 300) || null,
      }))
      .filter((p) => p.nome.length >= 2);
  } catch {
    return [];
  }
}

export async function criarCliente(
  tenantSlug: string,
  _prevState: ClienteActionState,
  formData: FormData,
): Promise<ClienteActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = clienteSchema.safeParse(parseClienteFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nome, telefone, cpf, observacoes } = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    const pessoaGlobalId = await resolverPessoaGlobal(cpf, telefone);

    const pets = lerPetsDoFormulario(formData);
    await prisma.$transaction(async (tx) => {
      const criado = await tx.cliente.create({
        data: {
          accountId: account.id,
          unidadeId,
          nome,
          telefone,
          cpf,
          pessoaGlobalId,
          observacoes,
          criadoPor: "RECEPCAO",
        },
      });
      // Pet shop: tutor + pets no mesmo formulário.
      if (unidadeId && pets.length > 0) {
        await tx.pet.createMany({
          data: pets.map((pet) => ({
            clienteId: criado.id,
            unidadeId,
            nome: pet.nome,
            porte: pet.porte,
            raca: pet.raca,
            alergias: pet.alergias,
          })),
        });
      }
    });

    revalidateClientesPaths(tenantSlug);
    if (pets.length > 0) revalidatePath(getTenantAppPath(tenantSlug, "/pets"));

    return {
      success: true,
      message:
        pets.length > 0
          ? `Tutor criado com ${pets.length === 1 ? "1 pet" : `${pets.length} pets`}!`
          : "Cliente criado com sucesso!",
    };
  } catch (error) {
    if (error instanceof Error && error.message === "CPF inválido.") {
      return {
        success: false,
        message: "CPF inválido. Verifique os dígitos informados.",
        fieldErrors: { cpf: ["CPF inválido. Verifique os dígitos informados."] },
      };
    }

    return {
      success: false,
      message: "Não foi possível criar o cliente. Tente novamente.",
    };
  }
}

export async function editarCliente(
  tenantSlug: string,
  _prevState: ClienteActionState,
  formData: FormData,
): Promise<ClienteActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Cliente não encontrado." };
  }

  const parsed = clienteSchema.safeParse(parseClienteFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nome, telefone, cpf, observacoes } = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const cliente = await prisma.cliente.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!cliente) {
      return { success: false, message: "Cliente não encontrado." };
    }

    const cpfMudou = (cliente.cpf ?? null) !== cpf;
    const telefoneMudou =
      normalizarTelefonePessoaGlobal(cliente.telefone) !==
      normalizarTelefonePessoaGlobal(telefone);

    let pessoaGlobalId = cliente.pessoaGlobalId;

    if (cpfMudou || telefoneMudou) {
      pessoaGlobalId = await resolverPessoaGlobal(cpf, telefone);
    }

    await prisma.cliente.update({
      where: { id },
      data: { nome, telefone, cpf, pessoaGlobalId, observacoes },
    });

    revalidateClientesPaths(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, `/clientes/${id}/editar`));

    return { success: true, message: "Cliente atualizado com sucesso!" };
  } catch (error) {
    if (error instanceof Error && error.message === "CPF inválido.") {
      return {
        success: false,
        message: "CPF inválido. Verifique os dígitos informados.",
        fieldErrors: { cpf: ["CPF inválido. Verifique os dígitos informados."] },
      };
    }

    return {
      success: false,
      message: "Não foi possível atualizar o cliente. Tente novamente.",
    };
  }
}
