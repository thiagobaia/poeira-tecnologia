import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  desconectarDominio,
  forcarDominioAtivo,
  logsDoDominio,
  reconectarDominio,
  serializarDominio,
} from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let session;
  try {
    session = await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const dominioCustomId =
    typeof (body as { dominioCustomId?: unknown }).dominioCustomId === "string"
      ? (body as { dominioCustomId: string }).dominioCustomId
      : "";
  const acao =
    typeof (body as { acao?: unknown }).acao === "string"
      ? (body as { acao: string }).acao
      : "";

  if (!dominioCustomId || !acao) {
    return NextResponse.json({ error: "Informe o domínio e a ação." }, { status: 400 });
  }

  const existe = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    include: {
      unidades: {
        include: {
          unidade: {
            select: {
              id: true,
              nome: true,
              nicho: true,
              subdominio: { select: { slug: true } },
            },
          },
        },
      },
    },
  });
  if (!existe) {
    return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
  }

  try {
    if (acao === "forcar_ativo") {
      const dominio = await forcarDominioAtivo(
        dominioCustomId,
        session.user.id,
      );
      return NextResponse.json({ sucesso: true, dominio });
    }

    if (acao === "desconectar") {
      await desconectarDominio(dominioCustomId, "admin");
      return NextResponse.json({ sucesso: true });
    }

    if (acao === "reconectar") {
      const dominio = await reconectarDominio(dominioCustomId);
      return NextResponse.json({ sucesso: true, dominio });
    }

    if (acao === "logs") {
      const logs = await logsDoDominio(dominioCustomId);
      return NextResponse.json({
        sucesso: true,
        dominio: serializarDominio(existe, { visao: "admin" }),
        logs: logs.map((l) => ({
          id: l.id,
          de: l.de,
          para: l.para,
          origem: l.origem,
          mensagem: l.mensagem,
          criadoEm: l.criadoEm.toISOString(),
        })),
      });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    const mensagem =
      error instanceof Error ? error.message : "Não foi possível executar a ação.";
    return NextResponse.json({ error: mensagem }, { status: 400 });
  }
}
