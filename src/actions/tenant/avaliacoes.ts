"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate, buildScopeWhereWithLegacy, resolveQueryScope } from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  avaliacaoRespostaSchema,
  avaliacaoSchema,
  parseAvaliacaoFormData,
  parseAvaliacaoRespostaFormData,
} from "@/lib/validations/avaliacao";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { revalidatePath } from "next/cache";

export type AvaliacaoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type AvaliacaoItem = {
  id: string;
  autorNome: string;
  nota: number;
  comentario: string;
  resposta: string | null;
  visivel: boolean;
  origem: "APP" | "MANUAL";
  criadaEm: Date;
  clienteNome: string | null;
};

function revalidateAvaliacoesPaths(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/avaliacoes"));
  revalidateTenantPublicPaths(tenantSlug);
}

export async function criarAvaliacao(
  tenantSlug: string,
  _prevState: AvaliacaoActionState,
  formData: FormData,
): Promise<AvaliacaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const parsed = avaliacaoSchema.safeParse(parseAvaliacaoFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { autorNome, nota, comentario, clienteId } = parsed.data;

  if (clienteId) {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const cliente = await prisma.cliente.findFirst({
      where: { id: clienteId, ...scopeWhere },
    });

    if (!cliente) {
      return { success: false, message: "Cliente não encontrado." };
    }
  }

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);

    await prisma.avaliacao.create({
      data: {
        accountId: account.id,
        unidadeId,
        clienteId: clienteId ?? null,
        autorNome,
        nota,
        comentario,
        origem: "MANUAL",
        visivel: true,
      },
    });

    revalidateAvaliacoesPaths(tenantSlug);

    return {
      success: true,
      message: "Avaliação criada com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar a avaliação. Tente novamente.",
    };
  }
}

export async function responderAvaliacao(
  tenantSlug: string,
  _prevState: AvaliacaoActionState,
  formData: FormData,
): Promise<AvaliacaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Avaliação não encontrada." };
  }

  const parsed = avaliacaoRespostaSchema.safeParse(
    parseAvaliacaoRespostaFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const avaliacao = await prisma.avaliacao.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!avaliacao) {
      return { success: false, message: "Avaliação não encontrada." };
    }

    await prisma.avaliacao.update({
      where: { id },
      data: { resposta: parsed.data.resposta },
    });

    revalidateAvaliacoesPaths(tenantSlug);

    return {
      success: true,
      message: "Resposta salva com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar a resposta. Tente novamente.",
    };
  }
}

export async function alternarVisibilidadeAvaliacao(
  tenantSlug: string,
  avaliacaoId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const avaliacao = await prisma.avaliacao.findFirst({
      where: { id: avaliacaoId, ...scopeWhere },
    });

    if (!avaliacao) {
      return { success: false, message: "Avaliação não encontrada." };
    }

    await prisma.avaliacao.update({
      where: { id: avaliacaoId },
      data: { visivel: !avaliacao.visivel },
    });

    revalidateAvaliacoesPaths(tenantSlug);

    return {
      success: true,
      message: avaliacao.visivel
        ? "Avaliação ocultada da página pública."
        : "Avaliação visível na página pública.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar a visibilidade.",
    };
  }
}

export async function excluirAvaliacao(
  tenantSlug: string,
  avaliacaoId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const avaliacao = await prisma.avaliacao.findFirst({
      where: { id: avaliacaoId, ...scopeWhere },
    });

    if (!avaliacao) {
      return { success: false, message: "Avaliação não encontrada." };
    }

    await prisma.avaliacao.delete({ where: { id: avaliacaoId } });

    revalidateAvaliacoesPaths(tenantSlug);

    return {
      success: true,
      message: "Avaliação excluída com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir a avaliação.",
    };
  }
}
