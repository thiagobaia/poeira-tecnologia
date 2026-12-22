import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function revalidate() {
  revalidatePath("/admin/afiliados");
  revalidatePath("/admin/afiliados/configuracoes");
  revalidatePath("/afiliados");
  revalidatePath("/afiliados/painel");
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as {
    nome?: string;
    percentual?: number;
    clientesMinimos?: number;
  };

  const atual = await prisma.nivelComissao.findUnique({ where: { id } });
  if (!atual) {
    return NextResponse.json({ error: "Nível não encontrado." }, { status: 404 });
  }

  const nome = typeof body.nome === "string" ? body.nome.trim() : atual.nome;
  const percentual =
    body.percentual === undefined ? Number(atual.percentual) : Number(body.percentual);
  const clientesMinimos =
    body.clientesMinimos === undefined
      ? atual.clientesMinimos
      : Number(body.clientesMinimos);

  if (!nome) {
    return NextResponse.json({ error: "Informe o nome do nível." }, { status: 400 });
  }
  if (!Number.isFinite(percentual) || percentual < 0 || percentual > 100) {
    return NextResponse.json({ error: "Porcentagem inválida." }, { status: 400 });
  }
  if (!Number.isInteger(clientesMinimos) || clientesMinimos < 0) {
    return NextResponse.json(
      { error: "Mínimo de clientes inválido." },
      { status: 400 },
    );
  }

  await prisma.nivelComissao.update({
    where: { id },
    data: { nome, percentual, clientesMinimos },
  });
  revalidate();
  return NextResponse.json({ message: "Nível atualizado." });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { id } = await params;
  const atual = await prisma.nivelComissao.findUnique({ where: { id } });
  if (!atual) {
    return NextResponse.json({ error: "Nível não encontrado." }, { status: 404 });
  }

  const emUso = await prisma.afiliado.count({ where: { nivel: atual.nivel } });
  if (emUso > 0) {
    return NextResponse.json(
      {
        error: `Não é possível excluir: ${emUso} afiliado${emUso === 1 ? "" : "s"} neste nível.`,
      },
      { status: 400 },
    );
  }

  await prisma.nivelComissao.delete({ where: { id } });
  revalidate();
  return NextResponse.json({ message: "Nível excluído." });
}
