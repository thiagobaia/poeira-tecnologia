"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export type FaqActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const faqSchema = z.object({
  pergunta: z.string().trim().min(3, "Pergunta muito curta.").max(200),
  resposta: z.string().trim().min(3, "Resposta muito curta.").max(2000),
});

function revalidateFaqs(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  revalidateTenantPublicPaths(tenantSlug);
}

export async function listarFaqs(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const unidadeId = await getUnidadeIdForCreate(account.id);

  return prisma.faqNegocio.findMany({
    where: {
      accountId: account.id,
      ...(unidadeId
        ? { OR: [{ unidadeId }, { unidadeId: null }] }
        : {}),
    },
    orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
  });
}

export async function criarFaq(
  tenantSlug: string,
  _prev: FaqActionState,
  formData: FormData,
): Promise<FaqActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = faqSchema.safeParse({
    pergunta: formData.get("pergunta"),
    resposta: formData.get("resposta"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const unidadeId = await getUnidadeIdForCreate(account.id);
  const maxOrdem = await prisma.faqNegocio.aggregate({
    where: { accountId: account.id },
    _max: { ordem: true },
  });

  await prisma.faqNegocio.create({
    data: {
      accountId: account.id,
      unidadeId,
      pergunta: parsed.data.pergunta,
      resposta: parsed.data.resposta,
      ordem: (maxOrdem._max.ordem ?? 0) + 1,
      ativo: true,
    },
  });

  revalidateFaqs(tenantSlug);
  return { success: true, message: "Pergunta adicionada." };
}

export async function atualizarFaq(
  tenantSlug: string,
  faqId: string,
  _prev: FaqActionState,
  formData: FormData,
): Promise<FaqActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = faqSchema.safeParse({
    pergunta: formData.get("pergunta"),
    resposta: formData.get("resposta"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.faqNegocio.findFirst({
    where: { id: faqId, accountId: account.id },
  });
  if (!existing) {
    return { success: false, message: "Pergunta não encontrada." };
  }

  await prisma.faqNegocio.update({
    where: { id: faqId },
    data: {
      pergunta: parsed.data.pergunta,
      resposta: parsed.data.resposta,
    },
  });

  revalidateFaqs(tenantSlug);
  return { success: true, message: "Pergunta atualizada." };
}

export async function excluirFaq(
  tenantSlug: string,
  faqId: string,
): Promise<FaqActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const existing = await prisma.faqNegocio.findFirst({
    where: { id: faqId, accountId: account.id },
  });
  if (!existing) {
    return { success: false, message: "Pergunta não encontrada." };
  }

  await prisma.faqNegocio.delete({ where: { id: faqId } });
  revalidateFaqs(tenantSlug);
  return { success: true, message: "Pergunta removida." };
}

export async function reordenarFaqs(
  tenantSlug: string,
  orderedIds: string[],
): Promise<FaqActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.faqNegocio.updateMany({
        where: { id, accountId: account.id },
        data: { ordem: index },
      }),
    ),
  );

  revalidateFaqs(tenantSlug);
  return { success: true, message: "Ordem atualizada." };
}
