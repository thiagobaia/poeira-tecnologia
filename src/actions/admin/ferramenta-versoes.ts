"use server";

import type { FerramentaActionState } from "@/actions/admin/ferramenta-action-state";
import { flattenFieldErrors } from "@/actions/admin/ferramenta-action-state";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { ferramentaVersaoSchema } from "@/lib/validations/ferramenta";
import { revalidatePath } from "next/cache";

function revalidarVersao(ferramentaId: string, slug: string) {
  revalidatePath(`/admin/ferramentas/${ferramentaId}`);
  revalidatePath("/conta/ferramentas");
  revalidatePath("/conta/ferramentas/minhas");
  revalidatePath(`/ferramentas/${slug}`);
}

export async function criarVersaoFerramenta(
  _prev: FerramentaActionState,
  formData: FormData,
): Promise<FerramentaActionState> {
  await requireSuperAdminAction();
  const ferramentaId = String(formData.get("ferramentaId") ?? "");
  if (!ferramentaId) return { success: false, message: "Ferramenta inválida." };

  const parsed = ferramentaVersaoSchema.safeParse({
    versao: formData.get("versao"),
    changelog: formData.get("changelog") ?? "",
    linkDownload: formData.get("linkDownload"),
  });
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos da versão.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  const ferramenta = await prisma.ferramenta.findUnique({
    where: { id: ferramentaId },
    select: { slug: true },
  });
  if (!ferramenta) return { success: false, message: "Ferramenta não encontrada." };

  await prisma.ferramentaVersao.create({
    data: {
      ferramentaId,
      versao: parsed.data.versao,
      changelog: parsed.data.changelog,
      linkDownload: parsed.data.linkDownload,
    },
  });
  revalidarVersao(ferramentaId, ferramenta.slug);
  return { success: true, message: "Versão publicada.", ferramentaId };
}

export async function editarVersaoFerramenta(
  _prev: FerramentaActionState,
  formData: FormData,
): Promise<FerramentaActionState> {
  await requireSuperAdminAction();
  const id = String(formData.get("id") ?? "");
  const ferramentaId = String(formData.get("ferramentaId") ?? "");
  if (!id || !ferramentaId) {
    return { success: false, message: "Versão inválida." };
  }

  const parsed = ferramentaVersaoSchema.safeParse({
    versao: formData.get("versao"),
    changelog: formData.get("changelog") ?? "",
    linkDownload: formData.get("linkDownload"),
  });
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos da versão.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  const existente = await prisma.ferramentaVersao.findFirst({
    where: { id, ferramentaId },
    select: { id: true, ferramenta: { select: { slug: true } } },
  });
  if (!existente) return { success: false, message: "Versão não encontrada." };

  await prisma.ferramentaVersao.update({
    where: { id },
    data: {
      versao: parsed.data.versao,
      changelog: parsed.data.changelog,
      linkDownload: parsed.data.linkDownload,
    },
  });
  revalidarVersao(ferramentaId, existente.ferramenta.slug);
  return { success: true, message: "Versão atualizada.", ferramentaId };
}

export async function excluirVersaoFerramenta(opts: {
  id: string;
  ferramentaId: string;
}): Promise<FerramentaActionState> {
  await requireSuperAdminAction();
  const existente = await prisma.ferramentaVersao.findFirst({
    where: { id: opts.id, ferramentaId: opts.ferramentaId },
    select: { id: true, ferramenta: { select: { slug: true } } },
  });
  if (!existente) return { success: false, message: "Versão não encontrada." };

  await prisma.ferramentaVersao.delete({ where: { id: opts.id } });
  revalidarVersao(opts.ferramentaId, existente.ferramenta.slug);
  return {
    success: true,
    message: "Versão excluída.",
    ferramentaId: opts.ferramentaId,
  };
}
