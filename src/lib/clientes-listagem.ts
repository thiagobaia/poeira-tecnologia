import "server-only";

import type { ClienteSegmento } from "@/lib/clientes-segmentacao";
import {
  CLIENTES_CONFIG,
  getCutoffClienteSumido,
  getCutoffMelhoresClientes,
} from "@/lib/clientes-config";
import type { ClienteListItem } from "@/lib/clientes-listagem-shared";
export type { ClienteListItem } from "@/lib/clientes-listagem-shared";
export { buildClientesListagemUrl } from "@/lib/clientes-listagem-shared";
import type { Prisma } from "@/generated/prisma/client";
import { idsClientesNaoVoltaram } from "@/lib/clientes-nao-voltaram";
import { prisma } from "@/lib/prisma";
import { diasClienteSumido } from "@/lib/padroes-nicho";
import { buildScopeWhere, getUnidadeNichoContext, resolveQueryScope } from "@/lib/unidade-scope";

export type ClientesListagemParams = {
  segmento: ClienteSegmento;
  busca?: string;
  page?: number;
};

export type ClientesListagemResult = {
  clientes: ClienteListItem[];
  totalItems: number;
  totalPages: number;
  page: number;
  pageSize: number;
};

function buildSearchFilter(busca: string): Prisma.ClienteWhereInput {
  const termo = busca.trim();

  if (!termo) {
    return {};
  }

  return {
    OR: [
      { nome: { contains: termo, mode: "insensitive" } },
      { telefone: { contains: termo } },
    ],
  };
}

function buildSumidosWhere(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  searchFilter: Prisma.ClienteWhereInput,
  dias: number,
): Prisma.ClienteWhereInput {
  const cutoff = getCutoffClienteSumido(dias);

  return {
    ...scopeWhere,
    ...searchFilter,
    agendamentos: {
      some: { status: "COMPARECEU" },
      none: { status: "COMPARECEU", dataHoraInicio: { gte: cutoff } },
    },
  };
}

async function loadStatsCompareceu(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  clienteIds: string[],
) {
  if (clienteIds.length === 0) {
    return new Map<string, { total: number; ultimaVisita: Date | null }>();
  }

  const rows = await prisma.agendamento.groupBy({
    by: ["clienteId"],
    where: {
      ...scopeWhere,
      status: "COMPARECEU",
      clienteId: { in: clienteIds },
    },
    _count: { id: true },
    _max: { dataHoraInicio: true },
  });

  return new Map(
    rows.map((row) => [
      row.clienteId,
      {
        total: row._count.id,
        ultimaVisita: row._max.dataHoraInicio,
      },
    ]),
  );
}

async function loadVisitasNoPeriodo(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  clienteIds: string[],
) {
  if (clienteIds.length === 0) {
    return new Map<string, number>();
  }

  const cutoff = getCutoffMelhoresClientes();
  const rows = await prisma.agendamento.groupBy({
    by: ["clienteId"],
    where: {
      ...scopeWhere,
      status: "COMPARECEU",
      clienteId: { in: clienteIds },
      dataHoraInicio: { gte: cutoff },
    },
    _count: { id: true },
  });

  return new Map(rows.map((row) => [row.clienteId, row._count.id]));
}

function mapClienteListItem(
  cliente: {
    id: string;
    nome: string;
    telefone: string;
    criadoPor: "APP" | "RECEPCAO";
  },
  stats: Map<string, { total: number; ultimaVisita: Date | null }>,
  visitasNoPeriodo: number | null = null,
): ClienteListItem {
  const stat = stats.get(cliente.id);

  return {
    id: cliente.id,
    nome: cliente.nome,
    telefone: cliente.telefone,
    criadoPor: cliente.criadoPor,
    totalVisitas: stat?.total ?? 0,
    visitasNoPeriodo,
    ultimaVisita: stat?.ultimaVisita?.toISOString() ?? null,
  };
}

function buildListagemResult(
  clientes: ClienteListItem[],
  totalItems: number,
  page: number,
  pageSize: number,
): ClientesListagemResult {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  return {
    clientes,
    totalItems,
    totalPages,
    page: safePage,
    pageSize,
  };
}

const clienteSelect = {
  id: true,
  nome: true,
  telefone: true,
  criadoPor: true,
} as const;

async function enrichClientes(
  clientes: Array<{
    id: string;
    nome: string;
    telefone: string;
    criadoPor: "APP" | "RECEPCAO";
  }>,
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  segmento: ClienteSegmento,
): Promise<ClienteListItem[]> {
  const clienteIds = clientes.map((cliente) => cliente.id);
  const stats = await loadStatsCompareceu(scopeWhere, clienteIds);

  if (segmento === "melhores") {
    const visitasNoPeriodo = await loadVisitasNoPeriodo(scopeWhere, clienteIds);

    return clientes.map((cliente) =>
      mapClienteListItem(
        cliente,
        stats,
        visitasNoPeriodo.get(cliente.id) ?? 0,
      ),
    );
  }

  return clientes.map((cliente) => mapClienteListItem(cliente, stats));
}

async function listarTodosPaginados(
  where: Prisma.ClienteWhereInput,
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  page: number,
  pageSize: number,
): Promise<ClientesListagemResult> {
  const totalItems = await prisma.cliente.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const clientes = await prisma.cliente.findMany({
    where,
    orderBy: { nome: "asc" },
    skip: (safePage - 1) * pageSize,
    take: pageSize,
    select: clienteSelect,
  });

  const enriched = await enrichClientes(clientes, scopeWhere, "todos");

  return buildListagemResult(enriched, totalItems, safePage, pageSize);
}

async function listarSumidosPaginados(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  searchFilter: Prisma.ClienteWhereInput,
  page: number,
  pageSize: number,
  dias: number,
): Promise<ClientesListagemResult> {
  const where = buildSumidosWhere(scopeWhere, searchFilter, dias);
  const totalItems = await prisma.cliente.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const clientes = await prisma.cliente.findMany({
    where,
    orderBy: { nome: "asc" },
    skip: (safePage - 1) * pageSize,
    take: pageSize,
    select: clienteSelect,
  });

  const enriched = await enrichClientes(clientes, scopeWhere, "sumidos");

  return buildListagemResult(enriched, totalItems, safePage, pageSize);
}

/**
 * Melhores clientes: ranqueados pelo total de agendamentos COMPARECEU (decrescente).
 * `visitasNoPeriodo` exibe comparecimentos nos últimos MESES_MELHORES_CLIENTES meses.
 */
async function listarMelhoresPaginados(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  searchFilter: Prisma.ClienteWhereInput,
  page: number,
  pageSize: number,
): Promise<ClientesListagemResult> {
  const ranking = await prisma.agendamento.groupBy({
    by: ["clienteId"],
    where: {
      ...scopeWhere,
      status: "COMPARECEU",
      cliente: searchFilter,
    },
    _count: { id: true },
    orderBy: { _count: { id: "desc" } },
  });

  const totalItems = ranking.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageSlice = ranking.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const clienteIds = pageSlice.map((row) => row.clienteId);

  if (clienteIds.length === 0) {
    return buildListagemResult([], totalItems, safePage, pageSize);
  }

  const clientes = await prisma.cliente.findMany({
    where: { id: { in: clienteIds } },
    select: clienteSelect,
  });

  const clientesPorId = new Map(clientes.map((cliente) => [cliente.id, cliente]));
  const ordered = clienteIds
    .map((id) => clientesPorId.get(id))
    .filter((cliente): cliente is NonNullable<typeof cliente> => Boolean(cliente));

  const visitasNoPeriodo = await loadVisitasNoPeriodo(scopeWhere, clienteIds);
  const stats = await loadStatsCompareceu(scopeWhere, clienteIds);

  const enriched = ordered.map((cliente) =>
    mapClienteListItem(
      cliente,
      stats,
      visitasNoPeriodo.get(cliente.id) ?? 0,
    ),
  );

  return buildListagemResult(enriched, totalItems, safePage, pageSize);
}

/** Vieram uma única vez e não voltaram (mesma regra do Espelho do painel). */
async function listarNaoVoltaramPaginados(
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  searchFilter: Prisma.ClienteWhereInput,
  page: number,
  pageSize: number,
): Promise<ClientesListagemResult> {
  const ids = await idsClientesNaoVoltaram(scopeWhere);
  const where = { ...scopeWhere, ...searchFilter, id: { in: ids } };
  const totalItems = ids.length === 0 ? 0 : await prisma.cliente.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  if (totalItems === 0) {
    return buildListagemResult([], 0, safePage, pageSize);
  }

  const clientes = await prisma.cliente.findMany({
    where,
    orderBy: { nome: "asc" },
    skip: (safePage - 1) * pageSize,
    take: pageSize,
    select: clienteSelect,
  });

  const enriched = await enrichClientes(clientes, scopeWhere, "sumidos");

  return buildListagemResult(enriched, totalItems, safePage, pageSize);
}

/** Limite de "sumido" do nicho da unidade ativa (padroes-nicho). */
export async function diasSumidoDaConta(accountId: string): Promise<number> {
  const { nicho, subSegmento } = await getUnidadeNichoContext(accountId);
  return diasClienteSumido(nicho, subSegmento);
}

/** Quantos clientes passaram do limite de "sumido" do nicho (card do Dashboard e busca). */
export async function contarClientesSumidos(accountId: string): Promise<{ total: number; dias: number }> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const dias = await diasSumidoDaConta(accountId);
  const total = await prisma.cliente.count({ where: buildSumidosWhere(scopeWhere, {}, dias) });
  return { total, dias };
}

/** Quem sumiu há menos tempo primeiro (os mais fáceis de trazer de volta). */
export async function clientesSumidosRecentes(
  accountId: string,
  dias: number,
  limite = 5,
): Promise<{ id: string; nome: string; dias: number }[]> {
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const visitas = await prisma.agendamento.groupBy({
    by: ["clienteId"],
    where: { ...scopeWhere, status: "COMPARECEU", cliente: buildSumidosWhere(scopeWhere, {}, dias) },
    _max: { dataHoraInicio: true },
    orderBy: { _max: { dataHoraInicio: "desc" } },
    take: limite,
  });
  const clientes = await prisma.cliente.findMany({
    where: { id: { in: visitas.map((v) => v.clienteId) } },
    select: { id: true, nome: true },
  });
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]));
  return visitas.map((v) => ({
    id: v.clienteId,
    nome: nomes.get(v.clienteId) ?? "",
    dias: Math.floor((Date.now() - (v._max.dataHoraInicio?.getTime() ?? 0)) / 86_400_000),
  }));
}

export async function buscarClientesPaginados(
  accountId: string,
  params: ClientesListagemParams,
): Promise<ClientesListagemResult> {
  const pageSize = CLIENTES_CONFIG.PAGE_SIZE;
  const requestedPage = Math.max(1, params.page ?? 1);
  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const searchFilter = buildSearchFilter(params.busca ?? "");
  const baseWhere = { ...scopeWhere, ...searchFilter };

  if (params.segmento === "melhores") {
    return listarMelhoresPaginados(
      scopeWhere,
      searchFilter,
      requestedPage,
      pageSize,
    );
  }

  if (params.segmento === "nao-voltaram") {
    return listarNaoVoltaramPaginados(
      scopeWhere,
      searchFilter,
      requestedPage,
      pageSize,
    );
  }

  if (params.segmento === "sumidos") {
    return listarSumidosPaginados(
      scopeWhere,
      searchFilter,
      requestedPage,
      pageSize,
      await diasSumidoDaConta(accountId),
    );
  }

  return listarTodosPaginados(baseWhere, scopeWhere, requestedPage, pageSize);
}
