"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import { isNichoEstetica } from "@/lib/nicho";
import { ipDaRequisicao } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { substituirNomeClienteNoTermo } from "@/lib/termos-templates-padrao";
import { getUnidadeNichoContext } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";

export type TermoActionState = {
  success: boolean;
  message: string;
};

async function requireContaEstetica(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const contexto = await getUnidadeNichoContext(account.id);
  const nicho = contexto.nicho ?? account.nicho;

  if (!isNichoEstetica(nicho)) {
    throw new Error("Recurso disponível apenas para estética.");
  }

  await seedDocumentosEstetica(
    prisma,
    account.id,
    "ESTETICA",
    contexto.subSegmento,
  );

  return { account, contexto };
}

function revalidateFicha(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/clientes"));
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
}

export async function listarTemplatesTermo(tenantSlug: string) {
  const { account } = await requireContaEstetica(tenantSlug);

  return prisma.termoTemplate.findMany({
    where: { accountId: account.id },
    orderBy: [{ ativo: "desc" }, { titulo: "asc" }],
    select: {
      id: true,
      titulo: true,
      conteudo: true,
      subSegmento: true,
      ativo: true,
      atualizadoEm: true,
    },
  });
}

export async function salvarTemplateTermo(
  tenantSlug: string,
  input: { id?: string; titulo: string; conteudo: string },
): Promise<TermoActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const titulo = input.titulo.trim();
  const conteudo = input.conteudo.trim();

  if (titulo.length < 3) {
    return { success: false, message: "Informe o título do termo." };
  }
  if (conteudo.length < 20) {
    return { success: false, message: "O conteúdo do termo está muito curto." };
  }

  if (input.id) {
    const existente = await prisma.termoTemplate.findFirst({
      where: { id: input.id, accountId: account.id },
      select: { id: true },
    });
    if (!existente) return { success: false, message: "Template não encontrado." };
    await prisma.termoTemplate.update({
      where: { id: input.id },
      data: { titulo, conteudo },
    });
  } else {
    await prisma.termoTemplate.create({
      data: {
        accountId: account.id,
        nicho: "ESTETICA",
        titulo,
        conteudo,
      },
    });
  }

  revalidateFicha(tenantSlug);
  return { success: true, message: "Template salvo." };
}

export async function alterarStatusTemplateTermo(
  tenantSlug: string,
  id: string,
  ativo: boolean,
): Promise<TermoActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const existente = await prisma.termoTemplate.findFirst({
    where: { id, accountId: account.id },
    select: { id: true },
  });
  if (!existente) return { success: false, message: "Template não encontrado." };

  await prisma.termoTemplate.update({ where: { id }, data: { ativo } });
  revalidateFicha(tenantSlug);
  return {
    success: true,
    message: ativo ? "Template reativado." : "Template desativado.",
  };
}

export async function listarTermosCliente(tenantSlug: string, clienteId: string) {
  const { account } = await requireContaEstetica(tenantSlug);

  const aceites = await prisma.termoAceite.findMany({
    where: { clienteId, cliente: { accountId: account.id } },
    orderBy: { aceitoEm: "desc" },
    select: {
      id: true,
      aceito: true,
      assinaturaBase64: true,
      aceitoEm: true,
      termo: { select: { id: true, titulo: true, conteudo: true } },
    },
  });

  return aceites.map((item) => ({
    id: item.id,
    termoId: item.termo.id,
    titulo: item.termo.titulo,
    conteudo: item.termo.conteudo,
    aceito: item.aceito,
    assinaturaBase64: item.assinaturaBase64,
    aceitoEm: item.aceitoEm.toISOString(),
  }));
}

export async function registrarAceiteTermo(
  tenantSlug: string,
  input: {
    clienteId: string;
    termoId: string;
    assinaturaBase64: string;
  },
): Promise<TermoActionState> {
  const { account, contexto } = await requireContaEstetica(tenantSlug);
  const unidadeId = contexto.unidadeId;
  if (!unidadeId) {
    return { success: false, message: "Unidade não encontrada." };
  }

  if (!input.assinaturaBase64.startsWith("data:image/")) {
    return { success: false, message: "Assinatura inválida." };
  }

  const [cliente, termo] = await Promise.all([
    prisma.cliente.findFirst({
      where: { id: input.clienteId, accountId: account.id },
      select: { id: true, nome: true },
    }),
    prisma.termoTemplate.findFirst({
      where: { id: input.termoId, accountId: account.id, ativo: true },
    }),
  ]);

  if (!cliente) return { success: false, message: "Cliente não encontrado." };
  if (!termo) return { success: false, message: "Termo não encontrado." };

  const ipCliente = await ipDaRequisicao();

  await prisma.termoAceite.create({
    data: {
      termoId: termo.id,
      clienteId: cliente.id,
      unidadeId,
      aceito: true,
      ipCliente,
      assinaturaBase64: input.assinaturaBase64,
    },
  });

  revalidateFicha(tenantSlug);
  return { success: true, message: "Termo assinado com sucesso." };
}

export async function previewTermoCliente(
  tenantSlug: string,
  termoId: string,
  clienteId: string,
) {
  const { account } = await requireContaEstetica(tenantSlug);
  const [cliente, termo] = await Promise.all([
    prisma.cliente.findFirst({
      where: { id: clienteId, accountId: account.id },
      select: { nome: true },
    }),
    prisma.termoTemplate.findFirst({
      where: { id: termoId, accountId: account.id, ativo: true },
      select: { titulo: true, conteudo: true },
    }),
  ]);

  if (!cliente || !termo) return null;

  return {
    titulo: termo.titulo,
    conteudo: substituirNomeClienteNoTermo(termo.conteudo, cliente.nome),
  };
}
