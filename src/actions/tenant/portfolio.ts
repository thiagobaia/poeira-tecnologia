"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { isNichoEstetica } from "@/lib/nicho";
import {
  mapPortfolioItem,
  periodoToDateRange,
  PORTFOLIO_ITEM_SELECT,
  PORTFOLIO_UPLOAD_SUBDIR,
  type PortfolioFiltros,
  type PortfolioItemListagem,
} from "@/lib/portfolio";
import { prisma } from "@/lib/prisma";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  buildScopeWhere,
  getUnidadeIdForCreate,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { removeUploadedImage, saveUploadedImage } from "@/lib/uploads";
import {
  parsePortfolioFormData,
  portfolioItemSchema,
} from "@/lib/validations/portfolio";
import { revalidatePath } from "next/cache";

export type PortfolioActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  itemId?: string;
};

async function requireContaEstetica(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const contexto = await getUnidadeNichoContext(account.id);
  const nicho = contexto.nicho ?? account.nicho;

  if (!isNichoEstetica(nicho)) {
    throw new Error("Recurso disponível apenas para estética.");
  }

  return { account, contexto };
}

function revalidatePortfolio(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/catalogo"));
  revalidatePath(getTenantAppPath(tenantSlug, "/clientes"));
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
  revalidateTenantPublicPaths(tenantSlug);
}

async function arquivoDoForm(formData: FormData, campo: string): Promise<File | null> {
  const value = formData.get(campo);
  if (value instanceof File && value.size > 0) return value;
  return null;
}

async function salvarFoto(
  file: File | null,
  prefix: string,
  atual?: string | null,
  remover = false,
): Promise<string | null | undefined> {
  if (file) {
    if (atual) await removeUploadedImage(atual, PORTFOLIO_UPLOAD_SUBDIR);
    return saveUploadedImage(file, PORTFOLIO_UPLOAD_SUBDIR, prefix);
  }
  if (remover && atual) {
    await removeUploadedImage(atual, PORTFOLIO_UPLOAD_SUBDIR);
    return null;
  }
  return undefined;
}

async function validarVinculos(
  accountId: string,
  scopeWhere: ReturnType<typeof buildScopeWhere>,
  ids: {
    servicoId?: string;
    profissionalId?: string;
    clienteId?: string;
    atendimentoId?: string;
  },
) {
  const [servico, profissional, cliente, atendimento] = await Promise.all([
    ids.servicoId
      ? prisma.servico.findFirst({
          where: { id: ids.servicoId, ...scopeWhere },
          select: { id: true },
        })
      : Promise.resolve(null),
    ids.profissionalId
      ? prisma.profissional.findFirst({
          where: { id: ids.profissionalId, ...scopeWhere },
          select: { id: true },
        })
      : Promise.resolve(null),
    ids.clienteId
      ? prisma.cliente.findFirst({
          where: { id: ids.clienteId, accountId },
          select: { id: true },
        })
      : Promise.resolve(null),
    ids.atendimentoId
      ? prisma.agendamento.findFirst({
          where: { id: ids.atendimentoId, accountId },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  if (ids.servicoId && !servico) return "Serviço inválido.";
  if (ids.profissionalId && !profissional) return "Profissional inválido.";
  if (ids.clienteId && !cliente) return "Cliente inválido.";
  if (ids.atendimentoId && !atendimento) return "Atendimento inválido.";
  return null;
}

export async function listarItensPortfolio(
  tenantSlug: string,
  filtros: PortfolioFiltros = {},
): Promise<PortfolioItemListagem[]> {
  const { account } = await requireContaEstetica(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const criadoEm = periodoToDateRange(filtros.periodoInicio, filtros.periodoFim);

  const itens = await prisma.portfolioItem.findMany({
    where: {
      ...scopeWhere,
      ...(filtros.profissionalId ? { profissionalId: filtros.profissionalId } : {}),
      ...(filtros.servicoId ? { servicoId: filtros.servicoId } : {}),
      ...(criadoEm && Object.keys(criadoEm).length > 0 ? { criadoEm } : {}),
    },
    orderBy: [{ destaque: "desc" }, { ordem: "asc" }, { criadoEm: "desc" }],
    select: PORTFOLIO_ITEM_SELECT,
  });

  return itens.map(mapPortfolioItem);
}

export async function listarItensPortfolioCliente(
  tenantSlug: string,
  clienteId: string,
): Promise<PortfolioItemListagem[]> {
  const { account } = await requireContaEstetica(tenantSlug);

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, accountId: account.id },
    select: { id: true },
  });
  if (!cliente) return [];

  const itens = await prisma.portfolioItem.findMany({
    where: { accountId: account.id, clienteId },
    orderBy: { criadoEm: "desc" },
    select: PORTFOLIO_ITEM_SELECT,
  });

  return itens.map(mapPortfolioItem);
}

export async function listarOpcoesPortfolio(tenantSlug: string) {
  const { account } = await requireContaEstetica(tenantSlug);
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [servicos, profissionais] = await Promise.all([
    prisma.servico.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    prisma.profissional.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
  ]);

  return { servicos, profissionais };
}

export async function criarItemPortfolio(
  tenantSlug: string,
  formData: FormData,
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const parsed = portfolioItemSchema.safeParse(parsePortfolioFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const fotoDepoisFile = await arquivoDoForm(formData, "fotoDepois");
  if (!fotoDepoisFile) {
    return { success: false, message: "A foto depois é obrigatória." };
  }

  const unidadeId = await getUnidadeIdForCreate(account.id);
  if (!unidadeId) {
    return { success: false, message: "Unidade não encontrada." };
  }

  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const vinculoErro = await validarVinculos(account.id, scopeWhere, parsed.data);
  if (vinculoErro) return { success: false, message: vinculoErro };

  const fotoAntesFile = await arquivoDoForm(formData, "fotoAntes");
  const fotoDepois = await saveUploadedImage(
    fotoDepoisFile,
    PORTFOLIO_UPLOAD_SUBDIR,
    "depois",
  );
  const fotoAntes = fotoAntesFile
    ? await saveUploadedImage(fotoAntesFile, PORTFOLIO_UPLOAD_SUBDIR, "antes")
    : null;

  const maxOrdem = await prisma.portfolioItem.aggregate({
    where: { accountId: account.id, unidadeId },
    _max: { ordem: true },
  });

  const criado = await prisma.portfolioItem.create({
    data: {
      accountId: account.id,
      unidadeId,
      titulo: parsed.data.titulo,
      descricao: parsed.data.descricao,
      servicoId: parsed.data.servicoId,
      profissionalId: parsed.data.profissionalId,
      clienteId: parsed.data.clienteId,
      atendimentoId: parsed.data.atendimentoId,
      fotoAntes,
      fotoDepois,
      publicoOnePage: parsed.data.publicoOnePage,
      destaque: parsed.data.destaque,
      ordem: (maxOrdem._max.ordem ?? 0) + 1,
    },
    select: { id: true },
  });

  revalidatePortfolio(tenantSlug);
  return { success: true, message: "Item adicionado ao portfolio.", itemId: criado.id };
}

export async function atualizarItemPortfolio(
  tenantSlug: string,
  itemId: string,
  formData: FormData,
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const parsed = portfolioItemSchema.safeParse(parsePortfolioFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existente = await prisma.portfolioItem.findFirst({
    where: { id: itemId, accountId: account.id },
    select: { id: true, fotoAntes: true, fotoDepois: true },
  });
  if (!existente) {
    return { success: false, message: "Item não encontrado." };
  }

  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const vinculoErro = await validarVinculos(account.id, scopeWhere, parsed.data);
  if (vinculoErro) return { success: false, message: vinculoErro };

  const fotoDepoisFile = await arquivoDoForm(formData, "fotoDepois");
  const fotoAntesFile = await arquivoDoForm(formData, "fotoAntes");
  const removerAntes = formData.get("removerFotoAntes") === "true";

  const fotoDepois = await salvarFoto(
    fotoDepoisFile,
    "depois",
    existente.fotoDepois,
  );
  const fotoAntes = await salvarFoto(
    fotoAntesFile,
    "antes",
    existente.fotoAntes,
    removerAntes,
  );

  await prisma.portfolioItem.update({
    where: { id: itemId },
    data: {
      titulo: parsed.data.titulo ?? null,
      descricao: parsed.data.descricao ?? null,
      servicoId: parsed.data.servicoId ?? null,
      profissionalId: parsed.data.profissionalId ?? null,
      clienteId: parsed.data.clienteId ?? null,
      atendimentoId: parsed.data.atendimentoId ?? null,
      publicoOnePage: parsed.data.publicoOnePage,
      destaque: parsed.data.destaque,
      ...(fotoDepois ? { fotoDepois } : {}),
      ...(fotoAntes !== undefined ? { fotoAntes } : {}),
    },
  });

  revalidatePortfolio(tenantSlug);
  return { success: true, message: "Item atualizado." };
}

export async function excluirItemPortfolio(
  tenantSlug: string,
  itemId: string,
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const existente = await prisma.portfolioItem.findFirst({
    where: { id: itemId, accountId: account.id },
    select: { id: true, fotoAntes: true, fotoDepois: true },
  });
  if (!existente) {
    return { success: false, message: "Item não encontrado." };
  }

  await prisma.portfolioItem.delete({ where: { id: itemId } });
  await removeUploadedImage(existente.fotoDepois, PORTFOLIO_UPLOAD_SUBDIR);
  await removeUploadedImage(existente.fotoAntes, PORTFOLIO_UPLOAD_SUBDIR);

  revalidatePortfolio(tenantSlug);
  return { success: true, message: "Item removido." };
}

export async function alternarPublicoPortfolio(
  tenantSlug: string,
  itemId: string,
  publico: boolean,
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const existente = await prisma.portfolioItem.findFirst({
    where: { id: itemId, accountId: account.id },
    select: { id: true },
  });
  if (!existente) return { success: false, message: "Item não encontrado." };

  await prisma.portfolioItem.update({
    where: { id: itemId },
    data: { publicoOnePage: publico },
  });
  revalidatePortfolio(tenantSlug);
  return {
    success: true,
    message: publico ? "Item visível na página pública." : "Item oculto da página pública.",
  };
}

export async function alternarDestaquePortfolio(
  tenantSlug: string,
  itemId: string,
  destaque: boolean,
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const existente = await prisma.portfolioItem.findFirst({
    where: { id: itemId, accountId: account.id },
    select: { id: true },
  });
  if (!existente) return { success: false, message: "Item não encontrado." };

  await prisma.portfolioItem.update({
    where: { id: itemId },
    data: { destaque },
  });
  revalidatePortfolio(tenantSlug);
  return {
    success: true,
    message: destaque ? "Marcado como destaque." : "Destaque removido.",
  };
}

export async function reordenarPortfolio(
  tenantSlug: string,
  orderedIds: string[],
): Promise<PortfolioActionState> {
  const { account } = await requireContaEstetica(tenantSlug);

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.portfolioItem.updateMany({
        where: { id, accountId: account.id },
        data: { ordem: index },
      }),
    ),
  );

  revalidatePortfolio(tenantSlug);
  return { success: true, message: "Ordem atualizada." };
}
