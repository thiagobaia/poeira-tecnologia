"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { planoSchema } from "@/lib/validations/plan";
import { PALETA_SLUGS, TEMA_SLUGS } from "@/lib/tenant-site-themes";
import { revalidatePath } from "next/cache";

export type PlanoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

function parseStringList(formData: FormData, key: string): string[] {
  const collected: string[] = [];

  for (const raw of formData.getAll(key)) {
    if (typeof raw !== "string" || raw.length === 0) {
      continue;
    }

    const trimmed = raw.trim().replace(/&quot;/g, '"');
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === "string" && item.length > 0) {
              collected.push(item);
            }
          }
          continue;
        }
      } catch {
        // fallback para CSV / inputs repetidos
      }
    }

    if (trimmed.includes(",")) {
      for (const part of trimmed.split(",")) {
        const slug = part.trim();
        if (slug.length > 0 && !slug.startsWith("[")) {
          collected.push(slug);
        }
      }
      continue;
    }

    collected.push(trimmed);
  }

  return collected;
}

function parsePlanoFormData(formData: FormData) {
  const temasLiberados = parseStringList(formData, "temasLiberados").filter(
    (slug): slug is (typeof TEMA_SLUGS)[number] =>
      (TEMA_SLUGS as readonly string[]).includes(slug),
  );
  const paletasLiberadas = parseStringList(formData, "paletasLiberadas").filter(
    (slug): slug is (typeof PALETA_SLUGS)[number] =>
      (PALETA_SLUGS as readonly string[]).includes(slug),
  );

  return {
    nome: formData.get("nome"),
    preco: formData.get("preco"),
    descricao: formData.get("descricao"),
    maxUnidades: formData.get("maxUnidades"),
    temDominioCustom: formData.get("temDominioCustom") ?? "false",
    temCrmWhatsapp: formData.get("temCrmWhatsapp") ?? "false",
    liberaChefes: formData.get("liberaChefes") ?? "false",
    limiteUsoChefesUsd: formData.get("limiteUsoChefesUsd") ?? "",
    destaque: formData.get("destaque") ?? "false",
    oculto: formData.get("oculto") ?? "false",
    features: formData.get("features") ?? "",
    temasLiberados,
    paletasLiberadas,
    precoPromocional: formData.get("precoPromocional") ?? "",
    precoPromocionalInicio: formData.get("precoPromocionalInicio") ?? "",
    precoPromocionalFim: formData.get("precoPromocionalFim") ?? "",
  };
}

export async function criarPlano(
  _prevState: PlanoActionState,
  formData: FormData,
): Promise<PlanoActionState> {
  await requireSuperAdminAction();

  const parsed = planoSchema.safeParse(parsePlanoFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    nome,
    preco,
    descricao,
    maxUnidades,
    temDominioCustom,
    temCrmWhatsapp,
    liberaChefes,
    limiteUsoChefesUsd,
    destaque,
    oculto,
    features,
    temasLiberados,
    paletasLiberadas,
    precoPromocional,
    precoPromocionalInicio,
    precoPromocionalFim,
  } = parsed.data;

  try {
    await prisma.plan.create({
      data: {
        nome,
        preco,
        descricao,
        maxUnidades,
        temDominioCustom,
        temCrmWhatsapp,
        liberaChefes,
        limiteUsoChefesUsd,
        destaque,
        oculto,
        features,
        temasLiberados,
        paletasLiberadas,
        precoPromocional,
        precoPromocionalInicio: precoPromocionalInicio
          ? new Date(precoPromocionalInicio)
          : null,
        precoPromocionalFim: precoPromocionalFim
          ? new Date(precoPromocionalFim)
          : null,
      },
    });

    revalidatePath("/admin/planos");
    revalidatePath("/precos");
    revalidatePath("/planos");

    return {
      success: true,
      message: "Plano criado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o plano. Tente novamente.",
    };
  }
}

export async function editarPlano(
  _prevState: PlanoActionState,
  formData: FormData,
): Promise<PlanoActionState> {
  await requireSuperAdminAction();

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Plano não encontrado." };
  }

  const parsed = planoSchema.safeParse(parsePlanoFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    nome,
    preco,
    descricao,
    maxUnidades,
    temDominioCustom,
    temCrmWhatsapp,
    liberaChefes,
    limiteUsoChefesUsd,
    destaque,
    oculto,
    features,
    temasLiberados,
    paletasLiberadas,
    precoPromocional,
    precoPromocionalInicio,
    precoPromocionalFim,
  } = parsed.data;

  try {
    const plano = await prisma.plan.findUnique({ where: { id } });

    if (!plano) {
      return { success: false, message: "Plano não encontrado." };
    }

    await prisma.plan.update({
      where: { id },
      data: {
        nome,
        preco,
        descricao,
        maxUnidades,
        temDominioCustom,
        temCrmWhatsapp,
        liberaChefes,
        limiteUsoChefesUsd,
        destaque,
        oculto,
        features,
        temasLiberados: { set: [...temasLiberados] },
        paletasLiberadas: { set: [...paletasLiberadas] },
        precoPromocional,
        precoPromocionalInicio: precoPromocionalInicio
          ? new Date(precoPromocionalInicio)
          : null,
        precoPromocionalFim: precoPromocionalFim
          ? new Date(precoPromocionalFim)
          : null,
      },
    });

    revalidatePath("/admin/planos");
    revalidatePath(`/admin/planos/${id}`);
    revalidatePath("/precos");
    revalidatePath("/planos");

    return {
      success: true,
      message: "Plano atualizado com sucesso!",
    };
  } catch (error) {
    console.error("[editarPlano]", error);
    return {
      success: false,
      message: "Não foi possível atualizar o plano. Tente novamente.",
    };
  }
}

export async function alternarStatusPlano(
  planoId: string,
): Promise<{ success: boolean; message: string }> {
  await requireSuperAdminAction();

  try {
    const plano = await prisma.plan.findUnique({ where: { id: planoId } });

    if (!plano) {
      return { success: false, message: "Plano não encontrado." };
    }

    await prisma.plan.update({
      where: { id: planoId },
      data: { ativo: !plano.ativo },
    });

    revalidatePath("/admin/planos");
    revalidatePath("/precos");
    revalidatePath("/planos");

    return {
      success: true,
      message: plano.ativo
        ? "Plano desativado. Não aparecerá para novos clientes."
        : "Plano ativado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar o status do plano.",
    };
  }
}

export async function excluirPlano(
  planoId: string,
): Promise<PlanoActionState> {
  await requireSuperAdminAction();

  try {
    const plano = await prisma.plan.findUnique({ where: { id: planoId } });

    if (!plano) {
      return { success: false, message: "Plano não encontrado." };
    }

    const assinantesAtivos = await prisma.subscription.count({
      where: {
        planId: planoId,
        status: "ATIVA",
      },
    });

    if (assinantesAtivos > 0) {
      return {
        success: false,
        message: "Não é possível excluir um plano com assinantes ativos.",
      };
    }

    await prisma.plan.delete({ where: { id: planoId } });

    revalidatePath("/admin/planos");
    revalidatePath("/precos");
    revalidatePath("/planos");

    return {
      success: true,
      message: "Plano excluído com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o plano. Tente novamente.",
    };
  }
}
