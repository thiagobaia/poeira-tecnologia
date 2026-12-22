import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { formatUserDisplayName } from "@/lib/user-display";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Busca QUALQUER user/account do sistema para vincular a um contrato.
 * Sem filtro de role ou accountType — nicho, ferramentas, serviços e afiliado
 * são todos clientes potenciais.
 */
export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ resultados: [] });
  }

  const [users, contas] = await Promise.all([
    prisma.user.findMany({
      where: {
        OR: [
          { nome: { contains: q, mode: "insensitive" } },
          { sobrenome: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { telefone: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        nome: true,
        sobrenome: true,
        email: true,
        accountId: true,
      },
      take: 20,
      orderBy: { nome: "asc" },
    }),
    prisma.account.findMany({
      where: {
        OR: [
          { nome: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { telefone: { contains: q, mode: "insensitive" } },
        ],
      },
      select: { id: true, nome: true, email: true },
      take: 20,
      orderBy: { nome: "asc" },
    }),
  ]);

  const porEmail = new Map<
    string,
    { accountId: string; nome: string; email: string }
  >();

  for (const conta of contas) {
    porEmail.set(conta.email.toLowerCase(), {
      accountId: conta.id,
      nome: conta.nome,
      email: conta.email,
    });
  }

  for (const user of users) {
    const email = user.email.toLowerCase();
    const nome = formatUserDisplayName(user) || user.email;
    const existente = porEmail.get(email);
    if (existente) {
      if (nome && nome !== email) existente.nome = nome;
      if (!existente.accountId && user.accountId) {
        existente.accountId = user.accountId;
      }
      continue;
    }
    porEmail.set(email, {
      accountId: user.accountId ?? "",
      nome,
      email: user.email,
    });
  }

  return NextResponse.json({
    resultados: Array.from(porEmail.values()).slice(0, 12),
  });
}
