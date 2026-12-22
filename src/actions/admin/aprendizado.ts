"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { isAprendizadoNichoAberto } from "@/lib/learning-paineis";
import { NICHO_VALUES } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { isValidYoutubeUrl } from "@/lib/youtube";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export type AprendizadoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  moduloId?: string;
};

const PAINEL_VALUES = [
  "TENANT",
  "DASHBOARD",
  "FERRAMENTAS",
  "SERVICOS",
  "AFILIADOS",
] as const;

const moduloSchema = z.object({
  titulo: z.string().trim().min(3, "Título muito curto.").max(120),
  descricao: z
    .string()
    .trim()
    .max(300, "Descrição muito longa.")
    .optional()
    .or(z.literal("")),
  painel: z.enum(PAINEL_VALUES, { message: "Selecione um painel." }),
  nicho: z.enum(NICHO_VALUES).optional(),
  ativo: z
    .enum(["true", "false"])
    .transform((value) => value === "true"),
});

const videoSchema = z.object({
  titulo: z.string().trim().min(3, "Título muito curto.").max(150),
  youtubeUrl: z
    .string()
    .trim()
    .url("Informe uma URL válida.")
    .refine(isValidYoutubeUrl, "Link do YouTube inválido."),
  descricao: z
    .string()
    .trim()
    .max(400, "Descrição muito longa.")
    .optional()
    .or(z.literal("")),
  duracao: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((value, ctx) => {
      if (!value) return null;
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0 || n > 86400) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Duração inválida (segundos).",
        });
        return z.NEVER;
      }
      return n;
    }),
  thumbnailUrl: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => !value || /^https?:\/\//i.test(value),
      "URL da thumbnail inválida.",
    ),
});

function revalidateAprendizado(moduloId?: string) {
  revalidatePath("/admin/aprendizado");
  if (moduloId) revalidatePath(`/admin/aprendizado/${moduloId}`);
}

export async function criarModulo(
  _prevState: AprendizadoActionState,
  formData: FormData,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const parsed = moduloSchema.safeParse({
    titulo: formData.get("titulo"),
    descricao: formData.get("descricao") ?? "",
    painel: formData.get("painel"),
    nicho: formData.get("nicho") || "BARBEARIA",
    ativo: formData.get("ativo") ?? "true",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const nicho = parsed.data.nicho ?? "BARBEARIA";
  if (!isAprendizadoNichoAberto(nicho)) {
    return {
      success: false,
      message: "Conteúdo deste nicho ainda não está disponível.",
    };
  }

  const maxOrdem = await prisma.learningModule.aggregate({
    where: { painel: parsed.data.painel, nicho },
    _max: { ordem: true },
  });

  const modulo = await prisma.learningModule.create({
    data: {
      titulo: parsed.data.titulo,
      descricao: parsed.data.descricao || null,
      painel: parsed.data.painel,
      nicho,
      ativo: parsed.data.ativo,
      ordem: (maxOrdem._max.ordem ?? -1) + 1,
    },
  });

  revalidateAprendizado(modulo.id);
  return { success: true, message: "Módulo criado.", moduloId: modulo.id };
}

export async function atualizarModulo(
  _prevState: AprendizadoActionState,
  formData: FormData,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { success: false, message: "Módulo não encontrado." };
  }

  const parsed = moduloSchema.safeParse({
    titulo: formData.get("titulo"),
    descricao: formData.get("descricao") ?? "",
    painel: formData.get("painel"),
    ativo: formData.get("ativo") ?? "true",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.learningModule.findUnique({ where: { id } });
  if (!existing) {
    return { success: false, message: "Módulo não encontrado." };
  }

  await prisma.learningModule.update({
    where: { id },
    data: {
      titulo: parsed.data.titulo,
      descricao: parsed.data.descricao || null,
      painel: parsed.data.painel,
      ativo: parsed.data.ativo,
    },
  });

  revalidateAprendizado(id);
  return { success: true, message: "Módulo atualizado.", moduloId: id };
}

export async function excluirModulo(
  moduloId: string,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const existing = await prisma.learningModule.findUnique({
    where: { id: moduloId },
  });
  if (!existing) {
    return { success: false, message: "Módulo não encontrado." };
  }

  await prisma.learningModule.delete({ where: { id: moduloId } });
  revalidateAprendizado();
  return { success: true, message: "Módulo excluído." };
}

export async function definirModuloAtivo(
  moduloId: string,
  ativo: boolean,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  await prisma.learningModule.updateMany({
    where: { id: moduloId },
    data: { ativo },
  });

  revalidateAprendizado(moduloId);
  return {
    success: true,
    message: ativo ? "Módulo ativado." : "Módulo desativado.",
  };
}

export async function reordenarModulos(
  orderedIds: string[],
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.learningModule.updateMany({
        where: { id },
        data: { ordem: index },
      }),
    ),
  );

  revalidateAprendizado();
  return { success: true, message: "Ordem atualizada." };
}

export async function criarVideo(
  moduloId: string,
  _prevState: AprendizadoActionState,
  formData: FormData,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const modulo = await prisma.learningModule.findUnique({
    where: { id: moduloId },
  });
  if (!modulo) {
    return { success: false, message: "Módulo não encontrado." };
  }

  const parsed = videoSchema.safeParse({
    titulo: formData.get("titulo"),
    youtubeUrl: formData.get("youtubeUrl"),
    descricao: formData.get("descricao") ?? "",
    duracao: formData.get("duracao") ?? "",
    thumbnailUrl: formData.get("thumbnailUrl") ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const maxOrdem = await prisma.learningVideo.aggregate({
    where: { moduloId },
    _max: { ordem: true },
  });

  await prisma.learningVideo.create({
    data: {
      moduloId,
      titulo: parsed.data.titulo,
      youtubeUrl: parsed.data.youtubeUrl,
      descricao: parsed.data.descricao || null,
      duracao: parsed.data.duracao,
      thumbnailUrl: parsed.data.thumbnailUrl || null,
      ordem: (maxOrdem._max.ordem ?? -1) + 1,
    },
  });

  revalidateAprendizado(moduloId);
  return { success: true, message: "Vídeo adicionado." };
}

export async function atualizarVideo(
  _prevState: AprendizadoActionState,
  formData: FormData,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { success: false, message: "Vídeo não encontrado." };
  }

  const parsed = videoSchema.safeParse({
    titulo: formData.get("titulo"),
    youtubeUrl: formData.get("youtubeUrl"),
    descricao: formData.get("descricao") ?? "",
    duracao: formData.get("duracao") ?? "",
    thumbnailUrl: formData.get("thumbnailUrl") ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.learningVideo.findUnique({ where: { id } });
  if (!existing) {
    return { success: false, message: "Vídeo não encontrado." };
  }

  await prisma.learningVideo.update({
    where: { id },
    data: {
      titulo: parsed.data.titulo,
      youtubeUrl: parsed.data.youtubeUrl,
      descricao: parsed.data.descricao || null,
      duracao: parsed.data.duracao,
      thumbnailUrl: parsed.data.thumbnailUrl || null,
    },
  });

  revalidateAprendizado(existing.moduloId);
  return { success: true, message: "Vídeo atualizado." };
}

export async function excluirVideo(
  videoId: string,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const existing = await prisma.learningVideo.findUnique({
    where: { id: videoId },
  });
  if (!existing) {
    return { success: false, message: "Vídeo não encontrado." };
  }

  await prisma.learningVideo.delete({ where: { id: videoId } });
  revalidateAprendizado(existing.moduloId);
  return { success: true, message: "Vídeo removido." };
}

export async function definirVideoAtivo(
  videoId: string,
  ativo: boolean,
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  const existing = await prisma.learningVideo.findUnique({
    where: { id: videoId },
  });
  if (!existing) {
    return { success: false, message: "Vídeo não encontrado." };
  }

  await prisma.learningVideo.update({
    where: { id: videoId },
    data: { ativo },
  });

  revalidateAprendizado(existing.moduloId);
  return {
    success: true,
    message: ativo ? "Vídeo ativado." : "Vídeo desativado.",
  };
}

export async function reordenarVideos(
  moduloId: string,
  orderedIds: string[],
): Promise<AprendizadoActionState> {
  await requireSuperAdminAction();

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.learningVideo.updateMany({
        where: { id, moduloId },
        data: { ordem: index },
      }),
    ),
  );

  revalidateAprendizado(moduloId);
  return { success: true, message: "Ordem atualizada." };
}
