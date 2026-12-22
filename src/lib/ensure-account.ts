import { AccountStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Garante uma Account CLIENTE para o user logado (ex.: afiliado sem conta
 * comprando ferramenta). Não mexe em billing/MercadoPago.
 */
export async function ensureClienteAccount(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      accountId: true,
      nome: true,
      email: true,
      senha: true,
      telefone: true,
      role: true,
    },
  });

  if (!user) return null;
  if (user.accountId) return user.accountId;
  if (user.role === "SUPER_ADMIN" || user.role === "ATENDENTE") return null;

  const emailEmUso = await prisma.account.findUnique({
    where: { email: user.email },
    select: { id: true },
  });
  if (emailEmUso) {
    await prisma.user.update({
      where: { id: user.id },
      data: { accountId: emailEmUso.id },
    });
    return emailEmUso.id;
  }

  const account = await prisma.account.create({
    data: {
      nome: user.nome,
      email: user.email,
      senha: user.senha,
      telefone: user.telefone,
      accountType: "CLIENTE",
      status: AccountStatus.ATIVO,
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { accountId: account.id },
  });

  return account.id;
}
