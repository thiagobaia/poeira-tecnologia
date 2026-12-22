"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";

type Resultado = { success: boolean; message: string };

/** Primeiro login com senha temporária (contato frio): a senha passa a ser dele. */
export async function definirSenha(senha: string, confirmacao: string): Promise<Resultado> {
  const session = await auth();
  if (!session?.user?.id || session.user.acessoAdmin) {
    return { success: false, message: "Entre de novo pra definir a senha." };
  }
  if (senha.length < 8) return { success: false, message: "Use pelo menos 8 caracteres." };
  if (senha.length > 100) return { success: false, message: "Senha muito longa." };
  if (senha !== confirmacao) return { success: false, message: "As duas senhas não são iguais." };

  await prisma.user.update({
    where: { id: session.user.id },
    data: { senha: await bcrypt.hash(senha, 12), mustChangePassword: false },
  });
  return { success: true, message: "Senha definida." };
}
