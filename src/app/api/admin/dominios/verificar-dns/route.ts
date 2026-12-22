import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  sincronizarStatusDominio,
  verificarTodosDominios,
} from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const todos = (body as { todos?: unknown }).todos === true;
  const dominioCustomId =
    typeof (body as { dominioCustomId?: unknown }).dominioCustomId === "string"
      ? (body as { dominioCustomId: string }).dominioCustomId
      : "";

  if (todos) {
    const resultado = await verificarTodosDominios();
    return NextResponse.json({ sucesso: true, ...resultado });
  }

  if (!dominioCustomId) {
    return NextResponse.json({ error: "Informe o domínio." }, { status: 400 });
  }

  const existe = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    select: { id: true },
  });
  if (!existe) {
    return NextResponse.json({ error: "Domínio não encontrado." }, { status: 404 });
  }

  const resultado = await sincronizarStatusDominio(dominioCustomId, {
    ignorarRateLimit: true,
    origem: "admin",
    respeitarForcado: false,
  });

  return NextResponse.json({ sucesso: true, dominio: resultado });
}
