import { ChamadoPrioridade } from "@/generated/prisma/client";
import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const PRIORIDADES = Object.values(ChamadoPrioridade);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdminOrAtendenteAction();
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    prioridade?: string;
  };

  const prioridadeRaw = String(body.prioridade ?? "").toUpperCase();
  if (!PRIORIDADES.includes(prioridadeRaw as ChamadoPrioridade)) {
    return NextResponse.json({ error: "Prioridade inválida." }, { status: 400 });
  }

  const chamado = await prisma.chamado.findUnique({ where: { id } });
  if (!chamado) {
    return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
  }

  await prisma.chamado.update({
    where: { id },
    data: { prioridade: prioridadeRaw as ChamadoPrioridade },
  });

  return NextResponse.json({ ok: true, prioridade: prioridadeRaw });
}
