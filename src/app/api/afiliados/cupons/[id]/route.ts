import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { NextResponse } from "next/server";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const cupom = await prisma.cupom.findFirst({
    where: { id, afiliadoId: ctx.afiliado.id },
  });

  if (!cupom) {
    return NextResponse.json({ error: "Cupom não encontrado." }, { status: 404 });
  }

  const body = await request.json();
  const ativo = typeof body.ativo === "boolean" ? body.ativo : !cupom.ativo;

  const atualizado = await prisma.cupom.update({
    where: { id },
    data: { ativo },
  });

  return NextResponse.json({
    cupom: {
      id: atualizado.id,
      codigo: atualizado.codigo,
      desconto: Number(atualizado.desconto),
      ativo: atualizado.ativo,
      totalUsos: atualizado.totalUsos,
      totalVendas: atualizado.totalVendas,
    },
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const cupom = await prisma.cupom.findFirst({
    where: { id, afiliadoId: ctx.afiliado.id },
  });

  if (!cupom) {
    return NextResponse.json({ error: "Cupom não encontrado." }, { status: 404 });
  }

  await prisma.cupom.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
