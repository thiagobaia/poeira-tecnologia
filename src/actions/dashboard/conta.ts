"use server";

import { mensagemBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { requireClientAdminAction } from "@/lib/auth-guards";
import {
  marcarContaDesativada,
  verificarBloqueioExclusao,
} from "@/lib/conta-exclusao";
import { prisma } from "@/lib/prisma";
import {
  revalidateUserProfileViews,
  updateUserProfile,
  type UpdateUserProfileResult,
} from "@/lib/user-profile";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export type DashboardContaActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  fotoPerfil?: string | null;
};

export async function atualizarConta(
  _prev: DashboardContaActionState,
  formData: FormData,
): Promise<DashboardContaActionState> {
  const session = await requireClientAdminAction();
  const bloqueio = mensagemBloqueioAcessoAdmin(session);
  if (bloqueio) return { success: false, message: bloqueio };
  const nome = formData.get("nome") as string;
  const email = formData.get("email") as string;

  if (!nome?.trim() || !email?.trim()) {
    return { success: false, message: "Preencha todos os campos." };
  }

  const emailEmUso = await prisma.user.findFirst({
    where: { email: email.trim().toLowerCase(), NOT: { id: session.user.id } },
  });
  if (emailEmUso) {
    return { success: false, message: "Este e-mail já está em uso." };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      nome: nome.trim(),
      email: email.trim().toLowerCase(),
    },
  });

  await revalidateUserProfileViews(session.user.accountId ?? null);
  return { success: true, message: "Dados atualizados com sucesso!" };
}

export async function trocarSenha(
  _prev: DashboardContaActionState,
  formData: FormData,
): Promise<DashboardContaActionState> {
  const session = await requireClientAdminAction();
  const bloqueio = mensagemBloqueioAcessoAdmin(session);
  if (bloqueio) return { success: false, message: bloqueio };
  const senhaAtual = formData.get("senhaAtual") as string;
  const novaSenha = formData.get("novaSenha") as string;
  const confirmarSenha = formData.get("confirmarSenha") as string;

  if (novaSenha !== confirmarSenha) {
    return { success: false, message: "As senhas não coincidem." };
  }

  if (novaSenha.length < 8) {
    return {
      success: false,
      message: "A nova senha deve ter pelo menos 8 caracteres.",
    };
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { success: false, message: "Usuário não encontrado." };

  const senhaValida = await bcrypt.compare(senhaAtual, user.senha);
  if (!senhaValida) {
    return { success: false, message: "Senha atual incorreta." };
  }

  const hash = await bcrypt.hash(novaSenha, 12);
  await prisma.user.update({ where: { id: user.id }, data: { senha: hash } });

  return { success: true, message: "Senha atualizada com sucesso!" };
}

/**
 * Perfil pessoal do usuário (nome, sobrenome, telefone).
 * Foto de perfil é enviada por POST /api/perfil/foto.
 * Mesma operação do painel do nicho — fonte única em User.
 */
export async function atualizarPerfilUsuario(
  _prevState: DashboardContaActionState,
  formData: FormData,
): Promise<UpdateUserProfileResult> {
  const session = await requireClientAdminAction();
  const result = await updateUserProfile(session.user.id, formData);

  if (result.success) {
    await revalidateUserProfileViews(session.user.accountId ?? null);
  }

  return result;
}

/** Dados de faturamento da conta (CPF, telefone fiscal, endereço) — Account. */
export async function atualizarDadosPessoais(
  _prevState: DashboardContaActionState,
  formData: FormData,
): Promise<DashboardContaActionState> {
  const session = await requireClientAdminAction();
  const accountId = session.user.accountId;

  if (!accountId) {
    return { success: false, message: "Não autorizado." };
  }

  await prisma.account.update({
    where: { id: accountId },
    data: {
      cpf: (formData.get("cpf") as string) || null,
      telefone: (formData.get("telefone") as string) || null,
      cep: (formData.get("cep") as string) || null,
      logradouro: (formData.get("logradouro") as string) || null,
      numero: (formData.get("numero") as string) || null,
      complemento: (formData.get("complemento") as string) || null,
      bairro: (formData.get("bairro") as string) || null,
      cidade: (formData.get("cidade") as string) || null,
      estado: (formData.get("estado") as string) || null,
    },
  });

  revalidatePath("/dashboard");
  return { success: true, message: "Dados de faturamento atualizados!" };
}

export async function desativarConta(): Promise<DashboardContaActionState> {
  const session = await requireClientAdminAction();
  const bloqueio = mensagemBloqueioAcessoAdmin(session);
  if (bloqueio) return { success: false, message: bloqueio };
  const accountId = session.user.accountId ?? null;

  await marcarContaDesativada({
    userId: session.user.id,
    accountId,
  });

  return { success: true, message: "Sua conta foi desativada." };
}

export async function consultarBloqueioExclusaoConta(): Promise<{
  bloqueado: boolean;
  mensagem: string | null;
}> {
  const session = await requireClientAdminAction();
  return verificarBloqueioExclusao(session.user.accountId ?? null);
}
