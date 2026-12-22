"use server";

import { enviarEmail, getBaseUrl, templateRecuperacaoSenha } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { esqueciSenhaSchema } from "@/lib/validations/auth";
import { randomUUID } from "crypto";

const MENSAGEM_SUCESSO = "Se esse e-mail estiver cadastrado, você receberá um link em breve.";
const RESET_TOKEN_HORAS = 2;

export type EsqueciSenhaState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function solicitarRecuperacaoSenha(
  _prevState: EsqueciSenhaState,
  formData: FormData,
): Promise<EsqueciSenhaState> {
  const raw = { email: formData.get("email") };
  const parsed = esqueciSenhaSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const emailNormalizado = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: emailNormalizado } });

  if (user) {
    const token = randomUUID();
    const resetTokenExpiry = new Date(Date.now() + RESET_TOKEN_HORAS * 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: token, resetTokenExpiry },
    });

    const link = `${getBaseUrl()}/redefinir-senha?token=${token}`;

    try {
      await enviarEmail({
        para: user.email,
        assunto: "Redefinir sua senha — Poeira Tecnologia",
        html: templateRecuperacaoSenha(link),
      });
    } catch {
      // silencioso
    }
  }

  return { success: true, message: MENSAGEM_SUCESSO };
}