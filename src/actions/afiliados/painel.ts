"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type AfiliadoPainelActionState = {
  success: boolean;
  message: string;
};

async function definirAcessoAfiliado(oculto: boolean): Promise<AfiliadoPainelActionState> {
  const session = await auth();
  if (!session?.user) return { success: false, message: "Não autorizado." };

  const afiliado = await prisma.afiliado.findFirst({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!afiliado) return { success: false, message: "Cadastro de afiliado não encontrado." };

  await prisma.afiliado.update({
    where: { id: afiliado.id },
    data: { painelOculto: oculto },
  });

  revalidatePath("/dashboard");
  revalidatePath("/conta");
  revalidatePath("/afiliados/painel");
  return {
    success: true,
    message: oculto
      ? "Acesso ao painel de afiliados encerrado."
      : "Acesso ao painel de afiliados reativado.",
  };
}

export async function encerrarAcessoAfiliado(): Promise<AfiliadoPainelActionState> {
  return definirAcessoAfiliado(true);
}

export async function reativarAcessoAfiliado(): Promise<AfiliadoPainelActionState> {
  return definirAcessoAfiliado(false);
}
