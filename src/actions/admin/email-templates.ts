"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { previaEmailPersonalizado } from "@/lib/email";
import { isEmailChave } from "@/lib/email-templates";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const rascunhoSchema = z.object({
  assunto: z.string().trim().max(200),
  titulo: z.string().trim().max(200),
  mensagem: z.string().trim().max(5000),
  botaoTexto: z.string().trim().max(60),
});

type Resultado = { success: boolean; message: string };

function vazioParaNull(v: string): string | null {
  return v === "" ? null : v;
}

export async function salvarEmailTemplate(
  chave: string,
  dados: { ativo: boolean } & z.input<typeof rascunhoSchema>,
): Promise<Resultado> {
  await requireSuperAdminAction();
  if (!isEmailChave(chave)) return { success: false, message: "E-mail inválido." };
  const parsed = rascunhoSchema.safeParse(dados);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message ?? "Confira os campos." };
  }
  const campos = {
    ativo: Boolean(dados.ativo),
    assunto: vazioParaNull(parsed.data.assunto),
    titulo: vazioParaNull(parsed.data.titulo),
    mensagem: vazioParaNull(parsed.data.mensagem),
    botaoTexto: vazioParaNull(parsed.data.botaoTexto),
  };
  await prisma.emailTemplate.upsert({
    where: { chave },
    create: { chave, ...campos },
    update: campos,
  });
  revalidatePath("/admin/configuracoes");
  return {
    success: true,
    message: campos.ativo ? "E-mail salvo." : "E-mail salvo e desligado.",
  };
}

/** Volta ao texto do código (apaga a personalização; o e-mail fica ligado). */
export async function restaurarEmailTemplate(chave: string): Promise<Resultado> {
  await requireSuperAdminAction();
  if (!isEmailChave(chave)) return { success: false, message: "E-mail inválido." };
  await prisma.emailTemplate.deleteMany({ where: { chave } });
  revalidatePath("/admin/configuracoes");
  return { success: true, message: "Voltou ao padrão." };
}

export async function previaEmailTemplate(
  chave: string,
  rascunho: z.input<typeof rascunhoSchema>,
): Promise<{ assunto: string; html: string } | null> {
  await requireSuperAdminAction();
  if (!isEmailChave(chave)) return null;
  const parsed = rascunhoSchema.safeParse(rascunho);
  if (!parsed.success) return null;
  return previaEmailPersonalizado(chave, {
    assunto: vazioParaNull(parsed.data.assunto),
    titulo: vazioParaNull(parsed.data.titulo),
    mensagem: vazioParaNull(parsed.data.mensagem),
    botaoTexto: vazioParaNull(parsed.data.botaoTexto),
  });
}
