"use server";

import { mensagemBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { isTemaPanel, type TemaPanel } from "@/lib/panel-theme";
import {
  revalidateUserProfileViews,
  updateUserProfile,
  type UpdateUserProfileResult,
} from "@/lib/user-profile";
import {
  alterarSenhaSchema,
  parseAlterarSenhaFormData,
  parsePreferenciasUsuarioFormData,
  preferenciasUsuarioSchema,
} from "@/lib/validations/conta";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export type ContaActionState = UpdateUserProfileResult;

function revalidateConta(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
}

export async function atualizarPerfilUsuario(
  tenantSlug: string,
  _prevState: ContaActionState,
  formData: FormData,
): Promise<ContaActionState> {
  const { session } = await requireTenantUserAction(tenantSlug);
  const result = await updateUserProfile(session.user.id, formData);

  if (result.success) {
    await revalidateUserProfileViews(session.user.accountId ?? null);
  }

  return result;
}

export async function alterarSenhaUsuario(
  tenantSlug: string,
  _prevState: ContaActionState,
  formData: FormData,
): Promise<ContaActionState> {
  const { session } = await requireTenantUserAction(tenantSlug);
  const bloqueio = mensagemBloqueioAcessoAdmin(session);
  if (bloqueio) return { success: false, message: bloqueio };
  const parsed = alterarSenhaSchema.safeParse(parseAlterarSenhaFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos de senha.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { senhaAtual, novaSenha } = parsed.data;

  try {
    const usuario = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { senha: true },
    });

    if (!usuario) {
      return { success: false, message: "Usuário não encontrado." };
    }

    const senhaValida = await bcrypt.compare(senhaAtual, usuario.senha);

    if (!senhaValida) {
      return {
        success: false,
        message: "Senha atual incorreta.",
        fieldErrors: { senhaAtual: ["Senha atual incorreta."] },
      };
    }

    const senhaHash = await bcrypt.hash(novaSenha, 10);

    await prisma.user.update({
      where: { id: session.user.id },
      data: { senha: senhaHash },
    });

    revalidateConta(tenantSlug);

    return { success: true, message: "Senha alterada com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar a senha. Tente novamente.",
    };
  }
}

export async function salvarPreferenciasUsuario(
  tenantSlug: string,
  _prevState: ContaActionState,
  formData: FormData,
): Promise<ContaActionState> {
  const { session } = await requireTenantUserAction(tenantSlug);
  const parsed = preferenciasUsuarioSchema.safeParse(
    parsePreferenciasUsuarioFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique as preferências informadas.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: parsed.data,
    });

    revalidateConta(tenantSlug);

    return { success: true, message: "Preferências salvas com sucesso!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar as preferências.",
    };
  }
}

export async function alternarTemaPanel(
  tenantSlug: string,
  temaPanel: TemaPanel,
): Promise<ContaActionState> {
  if (!isTemaPanel(temaPanel)) {
    return { success: false, message: "Tema inválido." };
  }

  const { session } = await requireTenantUserAction(tenantSlug);

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        temaPanel,
        temaEscuro: temaPanel === "escuro",
      },
    });

    revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
    revalidateConta(tenantSlug);

    return { success: true, message: "" };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar o tema do painel.",
    };
  }
}
