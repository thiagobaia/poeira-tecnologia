"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate, buildScopeWhereWithLegacy, resolveQueryScope } from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { removeUploadedImage, saveUploadedImage } from "@/lib/uploads";
import {
  parseServicoFormData,
  servicoSchema,
} from "@/lib/validations/servico";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { revalidatePath } from "next/cache";

export type ServicoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const UPLOAD_SUBDIR = "servicos";

const MENSAGEM_EXCLUSAO_BLOQUEADA =
  "Este serviço tem agendamentos vinculados e não pode ser excluído. Desative-o para removê-lo da agenda.";

function revalidateServicosPaths(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/servicos"));
  revalidateTenantPublicPaths(tenantSlug);
}

async function handleImagemUpload(
  formData: FormData,
  removerImagem: boolean,
  imagemAtual: string | null,
): Promise<string | null> {
  const imagemFile = formData.get("imagem");

  if (imagemFile instanceof File && imagemFile.size > 0) {
    if (imagemAtual) {
      await removeUploadedImage(imagemAtual, UPLOAD_SUBDIR);
    }

    return saveUploadedImage(imagemFile, UPLOAD_SUBDIR, "servico");
  }

  if (removerImagem && imagemAtual) {
    await removeUploadedImage(imagemAtual, UPLOAD_SUBDIR);
    return null;
  }

  return imagemAtual;
}

async function sincronizarComboItens(
  comboServicoId: string,
  servicoIds: string[],
  accountId: string,
) {
  const idsUnicos = [...new Set(servicoIds.filter(Boolean))];

  if (idsUnicos.length === 0) {
    await prisma.servicoComboItem.deleteMany({ where: { comboServicoId } });
    return;
  }

  const servicosValidos = await prisma.servico.findMany({
    where: {
      id: { in: idsUnicos },
      accountId,
      NOT: { id: comboServicoId },
    },
    select: { id: true },
  });

  const idsValidos = servicosValidos.map((s) => s.id);

  await prisma.servicoComboItem.deleteMany({
    where: {
      comboServicoId,
      servicoId: { notIn: idsValidos },
    },
  });

  const existentes = await prisma.servicoComboItem.findMany({
    where: { comboServicoId },
    select: { servicoId: true },
  });
  const existentesSet = new Set(existentes.map((e) => e.servicoId));

  const novos = idsValidos.filter((id) => !existentesSet.has(id));
  if (novos.length > 0) {
    await prisma.servicoComboItem.createMany({
      data: novos.map((servicoId) => ({ comboServicoId, servicoId })),
    });
  }
}

export async function criarServico(
  tenantSlug: string,
  _prevState: ServicoActionState,
  formData: FormData,
): Promise<ServicoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const parsed = servicoSchema.safeParse(parseServicoFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    nome,
    descricao,
    categoria,
    iconeSlug,
    servicosVinculados,
    removerImagem,
    duracaoMinutos,
    preco,
    comissaoFixaPlano,
    ativo,
    capacidadePorHorario,
    tipo,
  } = parsed.data;

  try {
    const imagemUrl = await handleImagemUpload(formData, removerImagem, null);
    const unidadeId = await getUnidadeIdForCreate(account.id);

    const servico = await prisma.servico.create({
      data: {
        accountId: account.id,
        unidadeId,
        nome,
        descricao,
        categoria,
        iconeSlug: imagemUrl ? null : iconeSlug ?? null,
        imagemUrl,
        duracaoMinutos,
        capacidadePorHorario: capacidadePorHorario ?? 1,
        tipo: tipo ?? "PADRAO",
        preco,
        comissaoFixaPlano,
        ativo,
      },
    });

    if (categoria?.toLowerCase() === "combo" && servicosVinculados.length >= 2) {
      await sincronizarComboItens(servico.id, servicosVinculados, account.id);
    }

    revalidateServicosPaths(tenantSlug);

    return {
      success: true,
      message: "Serviço criado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar o serviço. Tente novamente.",
    };
  }
}

export async function editarServico(
  tenantSlug: string,
  _prevState: ServicoActionState,
  formData: FormData,
): Promise<ServicoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Serviço não encontrado." };
  }

  const parsed = servicoSchema.safeParse(parseServicoFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const {
    nome,
    descricao,
    categoria,
    iconeSlug,
    servicosVinculados,
    removerImagem,
    duracaoMinutos,
    preco,
    comissaoFixaPlano,
    ativo,
    capacidadePorHorario,
    tipo,
  } = parsed.data;

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const servico = await prisma.servico.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!servico) {
      return { success: false, message: "Serviço não encontrado." };
    }

    const imagemUrl = await handleImagemUpload(
      formData,
      removerImagem,
      servico.imagemUrl,
    );

    // Sem preço o serviço não vai pro site nem pro agendamento. O padrão que
    // nasceu sem preço (0 e inativo) entra no ar quando o dono define o preço.
    const aguardavaPreco = Number(servico.preco) <= 0 && !servico.ativo;
    const ativoFinal = preco > 0 && (ativo || aguardavaPreco);

    await prisma.servico.update({
      where: { id },
      data: {
        nome,
        descricao,
        categoria,
        iconeSlug: imagemUrl ? null : iconeSlug ?? null,
        imagemUrl,
        duracaoMinutos,
        ...(capacidadePorHorario !== undefined ? { capacidadePorHorario } : {}),
        ...(tipo !== undefined ? { tipo } : {}),
        preco,
        comissaoFixaPlano,
        ativo: ativoFinal,
      },
    });

    if (categoria?.toLowerCase() === "combo") {
      await sincronizarComboItens(id, servicosVinculados, account.id);
    } else {
      await prisma.servicoComboItem.deleteMany({ where: { comboServicoId: id } });
    }

    revalidateServicosPaths(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, `/servicos/${id}/editar`));

    return {
      success: true,
      message: "Serviço atualizado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível atualizar o serviço. Tente novamente.",
    };
  }
}

export async function alternarStatusServico(
  tenantSlug: string,
  servicoId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const servico = await prisma.servico.findFirst({
      where: { id: servicoId, ...scopeWhere },
    });

    if (!servico) {
      return { success: false, message: "Serviço não encontrado." };
    }

    if (!servico.ativo && Number(servico.preco) <= 0) {
      return {
        success: false,
        message: "Defina o preço do serviço antes de ativar.",
      };
    }

    await prisma.servico.update({
      where: { id: servicoId },
      data: { ativo: !servico.ativo },
    });

    revalidateServicosPaths(tenantSlug);

    return {
      success: true,
      message: servico.ativo
        ? "Serviço desativado."
        : "Serviço ativado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar o status do serviço.",
    };
  }
}

/** Preço editado direto na linha da lista de serviços. */
export async function atualizarPrecoServico(
  tenantSlug: string,
  servicoId: string,
  preco: number,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);
  if (!Number.isFinite(preco) || preco < 0 || preco > 100000) {
    return { success: false, message: "Preço inválido." };
  }
  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);
  const servico = await prisma.servico.findFirst({
    where: { id: servicoId, ...scopeWhere },
    select: { id: true },
  });
  if (!servico) return { success: false, message: "Serviço não encontrado." };
  await prisma.servico.update({
    where: { id: servicoId },
    data: { preco: Math.round(preco * 100) / 100 },
  });
  revalidateServicosPaths(tenantSlug);
  return { success: true, message: "Preço atualizado." };
}

export async function excluirServico(
  tenantSlug: string,
  servicoId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const servico = await prisma.servico.findFirst({
      where: { id: servicoId, ...scopeWhere },
      include: {
        _count: {
          select: { agendamentos: true },
        },
      },
    });

    if (!servico) {
      return { success: false, message: "Serviço não encontrado." };
    }

    if (servico._count.agendamentos > 0) {
      return {
        success: false,
        message: MENSAGEM_EXCLUSAO_BLOQUEADA,
      };
    }

    if (servico.imagemUrl) {
      await removeUploadedImage(servico.imagemUrl, UPLOAD_SUBDIR);
    }

    await prisma.servico.delete({
      where: { id: servicoId },
    });

    revalidateServicosPaths(tenantSlug);

    return {
      success: true,
      message: "Serviço excluído com sucesso.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o serviço. Tente novamente.",
    };
  }
}

export async function desfazerCombo(
  tenantSlug: string,
  comboId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const combo = await prisma.servico.findFirst({
      where: { id: comboId, ...scopeWhere },
      include: {
        comboItens: true,
        _count: { select: { agendamentos: true } },
      },
    });

    if (!combo) {
      return { success: false, message: "Combo não encontrado." };
    }

    if (combo.categoria?.toLowerCase() !== "combo") {
      return { success: false, message: "Este serviço não é um combo." };
    }

    if (combo._count.agendamentos > 0) {
      return {
        success: false,
        message:
          "Este combo tem agendamentos vinculados e não pode ser desfeito. Desative-o para removê-lo da agenda.",
      };
    }

    await prisma.servicoComboItem.deleteMany({ where: { comboServicoId: comboId } });

    if (combo.imagemUrl) {
      await removeUploadedImage(combo.imagemUrl, UPLOAD_SUBDIR);
    }

    await prisma.servico.delete({ where: { id: comboId } });

    revalidateServicosPaths(tenantSlug);

    return {
      success: true,
      message: "Combo desfeito. Os serviços originais permanecem no catálogo.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível desfazer o combo. Tente novamente.",
    };
  }
}
