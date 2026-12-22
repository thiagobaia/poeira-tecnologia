"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { pacoteSchema } from "@/lib/validations/pacote";
import { Prisma } from "@/generated/prisma/client";
import { revalidatePath } from "next/cache";

export type PacoteActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

function parsePacoteFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    descricao: formData.get("descricao") ?? "",
    tipo: formData.get("tipo"),
    preco: formData.get("preco"),
    ativo: formData.get("ativo") ?? "true",
    conteudoRaw: formData.get("conteudo") ?? "{}",
    precoPromocional: formData.get("precoPromocional") ?? "",
    precoPromocionalInicio: formData.get("precoPromocionalInicio") ?? "",
    precoPromocionalFim: formData.get("precoPromocionalFim") ?? "",
  };
}

function flattenFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }
  return errors;
}

export async function criarPacote(
  _prevState: PacoteActionState,
  formData: FormData,
): Promise<PacoteActionState> {
  await requireSuperAdminAction();

  const parsed = pacoteSchema.safeParse(parsePacoteFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  const {
    nome,
    descricao,
    tipo,
    preco,
    ativo,
    conteudo,
    precoPromocional,
    precoPromocionalInicio,
    precoPromocionalFim,
  } = parsed.data;

  try {
    await prisma.pacote.create({
      data: {
        nome,
        descricao,
        tipo,
        preco,
        ativo,
        conteudo: conteudo as Prisma.InputJsonValue,
        precoPromocional,
        precoPromocionalInicio: precoPromocionalInicio
          ? new Date(precoPromocionalInicio)
          : null,
        precoPromocionalFim: precoPromocionalFim
          ? new Date(precoPromocionalFim)
          : null,
      },
    });

    revalidatePath("/admin/pacotes");

    return {
      success: true,
      message: "Pacote criado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o pacote. Tente novamente.",
    };
  }
}

export async function editarPacote(
  _prevState: PacoteActionState,
  formData: FormData,
): Promise<PacoteActionState> {
  await requireSuperAdminAction();

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Pacote não encontrado." };
  }

  const parsed = pacoteSchema.safeParse(parsePacoteFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  const {
    nome,
    descricao,
    tipo,
    preco,
    ativo,
    conteudo,
    precoPromocional,
    precoPromocionalInicio,
    precoPromocionalFim,
  } = parsed.data;

  try {
    const pacote = await prisma.pacote.findUnique({ where: { id } });

    if (!pacote) {
      return { success: false, message: "Pacote não encontrado." };
    }

    await prisma.pacote.update({
      where: { id },
      data: {
        nome,
        descricao,
        tipo,
        preco,
        ativo,
        conteudo: conteudo as Prisma.InputJsonValue,
        precoPromocional,
        precoPromocionalInicio: precoPromocionalInicio
          ? new Date(precoPromocionalInicio)
          : null,
        precoPromocionalFim: precoPromocionalFim
          ? new Date(precoPromocionalFim)
          : null,
      },
    });

    revalidatePath("/admin/pacotes");
    revalidatePath(`/admin/pacotes/${id}`);

    return {
      success: true,
      message: "Pacote atualizado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o pacote. Tente novamente.",
    };
  }
}

export async function alternarStatusPacote(
  pacoteId: string,
): Promise<{ success: boolean; message: string }> {
  await requireSuperAdminAction();

  try {
    const pacote = await prisma.pacote.findUnique({ where: { id: pacoteId } });

    if (!pacote) {
      return { success: false, message: "Pacote não encontrado." };
    }

    await prisma.pacote.update({
      where: { id: pacoteId },
      data: { ativo: !pacote.ativo },
    });

    revalidatePath("/admin/pacotes");

    return {
      success: true,
      message: pacote.ativo
        ? "Pacote desativado."
        : "Pacote ativado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar o status do pacote.",
    };
  }
}

export async function excluirPacote(
  pacoteId: string,
): Promise<PacoteActionState> {
  await requireSuperAdminAction();

  try {
    const pacote = await prisma.pacote.findUnique({ where: { id: pacoteId } });

    if (!pacote) {
      return { success: false, message: "Pacote não encontrado." };
    }

    await prisma.pacote.delete({ where: { id: pacoteId } });

    revalidatePath("/admin/pacotes");

    return {
      success: true,
      message: "Pacote excluído com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o pacote. Tente novamente.",
    };
  }
}

export async function concederPacoteManual(
  accountId: string,
  pacoteId: string,
): Promise<{ success: boolean; message: string }> {
  await requireSuperAdminAction();

  try {
    const [account, pacote] = await Promise.all([
      prisma.account.findUnique({ where: { id: accountId } }),
      prisma.pacote.findUnique({ where: { id: pacoteId } }),
    ]);

    if (!account) {
      return { success: false, message: "Conta não encontrada." };
    }

    if (!pacote || !pacote.ativo) {
      return { success: false, message: "Pacote não encontrado ou inativo." };
    }

    await prisma.accountPacote.upsert({
      where: {
        accountId_pacoteId: { accountId, pacoteId },
      },
      create: {
        accountId,
        pacoteId,
        origem: "MANUAL",
        ativo: true,
        suspensoPorPlano: false,
      },
      update: {
        origem: "MANUAL",
        ativo: true,
        suspensoPorPlano: false,
      },
    });

    revalidatePath("/admin/clientes");

    return {
      success: true,
      message: `Pacote "${pacote.nome}" concedido com sucesso.`,
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível conceder o pacote.",
    };
  }
}

export async function revogarPacoteManual(
  accountId: string,
  pacoteId: string,
): Promise<{ success: boolean; message: string }> {
  await requireSuperAdminAction();

  try {
    const vinculo = await prisma.accountPacote.findUnique({
      where: {
        accountId_pacoteId: { accountId, pacoteId },
      },
      include: { pacote: true },
    });

    if (!vinculo) {
      return { success: false, message: "Vínculo não encontrado." };
    }

    if (vinculo.origem !== "MANUAL") {
      return {
        success: false,
        message: "Só é possível revogar pacotes de origem manual.",
      };
    }

    await prisma.accountPacote.update({
      where: { id: vinculo.id },
      data: { ativo: false, suspensoPorPlano: false },
    });

    revalidatePath("/admin/clientes");

    return {
      success: true,
      message: `Pacote "${vinculo.pacote.nome}" revogado.`,
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível revogar o pacote.",
    };
  }
}
