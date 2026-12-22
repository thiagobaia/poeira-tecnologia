import { requireSuperAdminAction } from "@/lib/auth-guards";
import { valorMensalConta } from "@/lib/conta-valor";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const body = (await request.json()) as {
    accountId?: string;
    pacoteId?: string;
    quantidade?: number;
  };

  const { accountId, pacoteId } = body;

  if (!accountId || !pacoteId) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const [account, pacote] = await Promise.all([
    prisma.account.findUnique({ where: { id: accountId } }),
    prisma.pacote.findUnique({ where: { id: pacoteId } }),
  ]);

  if (!account) {
    return NextResponse.json(
      { error: "Conta não encontrada." },
      { status: 404 },
    );
  }

  if (!pacote || !pacote.ativo) {
    return NextResponse.json(
      { error: "Pacote não encontrado ou inativo." },
      { status: 404 },
    );
  }

  const aceitaQuantidade =
    pacote.tipo === "UNIDADES" || pacote.tipo === "DOMINIO";
  let quantidade = 1;
  if (aceitaQuantidade && body.quantidade != null) {
    const n = Number(body.quantidade);
    if (!Number.isInteger(n) || n < 1) {
      return NextResponse.json(
        { error: "Quantidade inválida." },
        { status: 400 },
      );
    }
    quantidade = n;
  }

  await prisma.accountPacote.upsert({
    where: {
      accountId_pacoteId: { accountId, pacoteId },
    },
    create: {
      accountId,
      pacoteId,
      origem: "MANUAL",
      ativo: true,
      suspensoPorPlano: false,
      quantidade,
    },
    update: {
      origem: "MANUAL",
      ativo: true,
      suspensoPorPlano: false,
      quantidade,
    },
  });

  const valorMensal = await valorMensalConta(accountId);

  return NextResponse.json({
    message: `Pacote "${pacote.nome}" vinculado com sucesso.`,
    valorMensal,
  });
}
