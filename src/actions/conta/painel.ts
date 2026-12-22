"use server";

import { requireClientAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type ContaPainelActionState = {
  success: boolean;
  message: string;
};

export async function salvarNotificacoesEmail(
  _prev: ContaPainelActionState,
  formData: FormData,
): Promise<ContaPainelActionState> {
  const session = await requireClientAdminAction();
  const notificacoesEmail = formData.get("notificacoesEmail") === "true";

  await prisma.user.update({
    where: { id: session.user.id },
    data: { notificacoesEmail },
  });

  revalidatePath("/conta/ferramentas/configuracoes");
  revalidatePath("/conta/servicos/configuracoes");
  return { success: true, message: "Preferências de notificação salvas." };
}

type CampoPainel = "ferramentasPainelOculto" | "servicosPainelOculto";

async function definirAcessoPainel(campo: CampoPainel, oculto: boolean) {
  const session = await requireClientAdminAction();
  const accountId = session.user.accountId;
  if (!accountId) return { success: false, message: "Não autorizado." };

  await prisma.account.update({
    where: { id: accountId },
    data: { [campo]: oculto },
  });

  revalidatePath("/dashboard");
  revalidatePath("/conta");
  revalidatePath("/conta/ferramentas");
  revalidatePath("/conta/servicos");
  revalidatePath("/afiliados/painel");
  return {
    success: true,
    message: oculto ? "Acesso ao painel encerrado." : "Acesso ao painel reativado.",
  };
}

export async function encerrarAcessoFerramentas(): Promise<ContaPainelActionState> {
  return definirAcessoPainel("ferramentasPainelOculto", true);
}

export async function encerrarAcessoServicos(): Promise<ContaPainelActionState> {
  return definirAcessoPainel("servicosPainelOculto", true);
}

export async function reativarAcessoFerramentas(): Promise<ContaPainelActionState> {
  return definirAcessoPainel("ferramentasPainelOculto", false);
}

export async function reativarAcessoServicos(): Promise<ContaPainelActionState> {
  return definirAcessoPainel("servicosPainelOculto", false);
}

type CampoAtivacao = "ferramentasPainelAtivadoEm" | "servicosPainelAtivadoEm";

async function ativarPainel(
  campo: CampoAtivacao,
  campoOculto: CampoPainel,
): Promise<ContaPainelActionState> {
  const session = await requireClientAdminAction();
  const accountId = session.user.accountId;
  if (!accountId) return { success: false, message: "Não autorizado." };

  await prisma.account.update({
    where: { id: accountId },
    data: { [campo]: new Date(), [campoOculto]: false },
  });

  revalidatePath("/conta/ferramentas");
  revalidatePath("/conta/servicos");
  return { success: true, message: "Painel ativado." };
}

export async function ativarPainelFerramentas(): Promise<ContaPainelActionState> {
  return ativarPainel("ferramentasPainelAtivadoEm", "ferramentasPainelOculto");
}

export async function ativarPainelServicos(): Promise<ContaPainelActionState> {
  return ativarPainel("servicosPainelAtivadoEm", "servicosPainelOculto");
}
