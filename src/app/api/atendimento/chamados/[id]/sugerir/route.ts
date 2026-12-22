import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards";
import { sugerirRespostaChamado } from "@/lib/ia-suporte";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminOrAtendenteAction();
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const chamado = await prisma.chamado.findUnique({
    where: { id },
    include: {
      mensagens: {
        orderBy: { criadoEm: "asc" },
        select: { autorTipo: true, conteudo: true },
      },
    },
  });

  if (!chamado) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  }

  const sugestao = await sugerirRespostaChamado({
    titulo: chamado.titulo,
    descricao: chamado.descricao,
    areaDestino: chamado.areaDestino,
    abertoPor: chamado.abertoPor,
    mensagens: chamado.mensagens,
  });

  return NextResponse.json({ sugestao });
}
