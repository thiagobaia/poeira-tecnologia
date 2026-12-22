import { prisma } from "@/lib/prisma";
import { requireAfiliadoApi } from "@/lib/afiliado-api";
import { NextResponse } from "next/server";

export async function GET() {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const leads = await prisma.afiliadoLead.findMany({
    where: { afiliadoId: ctx.afiliado.id },
    orderBy: { criadoEm: "desc" },
  });

  return NextResponse.json({ leads });
}

export async function POST(request: Request) {
  const ctx = await requireAfiliadoApi();
  if (!ctx) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = await request.json();
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";
  const whatsapp = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  const empresa = typeof body.empresa === "string" ? body.empresa.trim() || null : null;
  const cidade = typeof body.cidade === "string" ? body.cidade.trim() || null : null;
  const observacao =
    typeof body.observacao === "string" ? body.observacao.trim() || null : null;

  if (!nome || !whatsapp) {
    return NextResponse.json(
      { error: "Nome e WhatsApp são obrigatórios." },
      { status: 400 },
    );
  }

  const lead = await prisma.afiliadoLead.create({
    data: {
      afiliadoId: ctx.afiliado.id,
      nome,
      whatsapp,
      empresa,
      cidade,
      observacao,
    },
  });

  return NextResponse.json({ lead });
}
