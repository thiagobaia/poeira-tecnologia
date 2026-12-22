"use server";

import { UserRole } from "@/generated/prisma/client";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import { subSegmentoParaUnidade } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { semearServicosPadrao } from "@/lib/servicos-padrao";
import { revalidatePath } from "next/cache";

/**
 * Conta criada pela home nasce sem subsegmento. No primeiro acesso o dono
 * escolhe e a unidade recebe os mesmos padrões do cadastro normal
 * (serviços padrão de pet shop e estética, documentos da estética; agenda e
 * textos leem o subsegmento).
 */
export async function definirSubsegmentoInicial(
  tenantSlug: string,
  unidadeId: string,
  subSegmento: string,
): Promise<{ success: boolean; message?: string }> {
  const { session, account } = await requireTenantUserAction(tenantSlug);
  if (session.user.role !== UserRole.CLIENT_ADMIN) {
    return { success: false, message: "Só o dono da conta pode escolher." };
  }
  const valor = subSegmentoParaUnidade(account.nicho, subSegmento);
  if (!valor) return { success: false, message: "Opção inválida." };

  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: { id: true, nicho: true, subSegmento: true },
  });
  if (!unidade || unidade.nicho !== account.nicho) {
    return { success: false, message: "Unidade não encontrada." };
  }
  // Já escolhido (outra aba, clique duplo): nada a fazer.
  if (unidade.subSegmento) return { success: true };

  await prisma.$transaction(async (tx) => {
    const atualizada = await tx.unidade.updateMany({
      where: { id: unidade.id, subSegmento: null },
      data: { subSegmento: valor },
    });
    if (atualizada.count === 0) return;
    await semearServicosPadrao(tx, {
      accountId: account.id,
      unidadeId: unidade.id,
      nicho: account.nicho,
      subSegmento: valor,
    });
    await seedDocumentosEstetica(tx, account.id, account.nicho, valor);
  });

  revalidatePath(`/app/${tenantSlug}`, "layout");
  return { success: true };
}
