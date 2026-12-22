import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { id } = await params;

  const categoria = await prisma.produtoCategoria.findFirst({
    where: { id, accountId: auth.account.id },
    include: { _count: { select: { produtos: true } } },
  });

  if (!categoria) {
    return NextResponse.json(
      { error: "Categoria não encontrada." },
      { status: 404 },
    );
  }

  if (categoria._count.produtos > 0) {
    const total = categoria._count.produtos;
    return NextResponse.json(
      {
        error:
          total === 1
            ? `"${categoria.nome}" está em uso por 1 produto. Troque a categoria desse produto antes de excluir.`
            : `"${categoria.nome}" está em uso por ${total} produtos. Troque a categoria desses produtos antes de excluir.`,
      },
      { status: 409 },
    );
  }

  await prisma.produtoCategoria.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
