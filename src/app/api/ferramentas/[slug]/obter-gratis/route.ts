import { auth } from "@/lib/auth";
import { ensureClienteAccount } from "@/lib/ensure-account";
import { concederFerramentaGratuita } from "@/lib/ferramentas-pagamento";
import { ferramentaEhGratuita } from "@/lib/ferramentas";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Faça login para continuar." }, { status: 401 });
  }

  const accountId =
    session.user.accountId ?? (await ensureClienteAccount(session.user.id));
  if (!accountId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { slug } = await context.params;
  const ferramenta = await prisma.ferramenta.findUnique({
    where: { slug, ativa: true },
    select: { id: true, preco: true },
  });
  if (!ferramenta) {
    return NextResponse.json({ error: "Ferramenta não encontrada." }, { status: 404 });
  }
  if (!ferramentaEhGratuita(ferramenta.preco.toString())) {
    return NextResponse.json(
      { error: "Esta ferramenta não é gratuita." },
      { status: 400 },
    );
  }

  const resultado = await concederFerramentaGratuita({
    accountId,
    ferramentaId: ferramenta.id,
  });

  return NextResponse.json({
    ok: true,
    jaTinha: resultado.jaTinha,
    redirect: "/conta/ferramentas/minhas",
  });
}
