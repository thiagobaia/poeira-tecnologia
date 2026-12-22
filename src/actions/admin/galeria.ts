"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  isGaleriaPadraoBarbeariaPath,
  processarUploadGaleriaNicho,
  removerArquivoGaleriaNicho,
  removerUrlDosHeroGlobal,
} from "@/lib/galeria";
import type { GaleriaNichoFotoItem } from "@/lib/galeria-paths";
import { isNichoValue, type NichoValue } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type GaleriaNichoActionState = {
  success: boolean;
  message: string;
  segmento?: NichoValue;
  fotos?: GaleriaNichoFotoItem[];
};

function revalidateGaleriaNicho() {
  try {
    revalidatePath("/admin/configuracoes");
    revalidatePath("/app", "layout");
  } catch (error) {
    console.error("Falha ao revalidar galeria:", error);
  }
}

export async function uploadGaleriaNichoFoto(
  _prev: GaleriaNichoActionState,
  formData: FormData,
): Promise<GaleriaNichoActionState> {
  await requireSuperAdminAction();

  const segmentoRaw = formData.get("segmento")?.toString() ?? "";
  if (!isNichoValue(segmentoRaw)) {
    return { success: false, message: "Segmento inválido." };
  }

  const files = formData
    .getAll("foto")
    .filter((item): item is File => item instanceof File && item.size > 0);

  try {
    const result = await processarUploadGaleriaNicho(segmentoRaw, files);
    if (result.success) {
      revalidateGaleriaNicho();
    }
    return {
      ...result,
      segmento: segmentoRaw,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a foto.",
    };
  }
}

export async function removerGaleriaNichoFoto(
  fotoId: string,
): Promise<GaleriaNichoActionState> {
  await requireSuperAdminAction();

  try {
    const foto = await prisma.galeriaNicho.findUnique({
      where: { id: fotoId },
      select: { id: true, url: true },
    });

    if (!foto) {
      return { success: false, message: "Foto não encontrada." };
    }

    const stillUsed = await prisma.galeriaNicho.count({
      where: { url: foto.url, id: { not: foto.id } },
    });

    await prisma.galeriaNicho.delete({ where: { id: foto.id } });
    await removerUrlDosHeroGlobal(foto.url);
    if (stillUsed === 0 && !isGaleriaPadraoBarbeariaPath(foto.url)) {
      await removerArquivoGaleriaNicho(foto.url);
    }

    revalidateGaleriaNicho();
    return { success: true, message: "Foto removida da galeria." };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível remover a foto.",
    };
  }
}
