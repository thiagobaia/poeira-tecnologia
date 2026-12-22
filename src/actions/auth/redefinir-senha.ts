"use server";

import { prisma } from "@/lib/prisma";
import { redefinirSenhaSchema } from "@/lib/validations/auth";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";

export type RedefinirSenhaState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function redefinirSenha(
  _prevState: RedefinirSenhaState,
  formData: FormData,
): Promise<RedefinirSenhaState> {
  const raw = {
    token: formData.get("token"),
    senha: formData.get("senha"),
    confirmarSenha: formData.get("confirmarSenha"),
  };

  const parsed = redefinirSenhaSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { token, senha } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { resetToken: token },
  });

  if (
    !user ||
    !user.resetTokenExpiry ||
    user.resetTokenExpiry < new Date()
  ) {
    return {
      success: false,
      message: "Link inválido ou expirado. Solicite um novo link de recuperação.",
    };
  }

  const senhaHash = await bcrypt.hash(senha, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      senha: senhaHash,
      resetToken: null,
      resetTokenExpiry: null,
    },
  });

  redirect("/login?senhaRedefinida=1");
}
