import { SaqueStatus } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const PAGE_SIZE = 20;

const STATUS_VALIDOS: SaqueStatus[] = [
  SaqueStatus.SOLICITADO,
  SaqueStatus.EM_ANALISE,
  SaqueStatus.PAGO,
  SaqueStatus.REJEITADO,
];

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const statusRaw = (searchParams.get("status") ?? "SOLICITADO") as SaqueStatus;
  const q = (searchParams.get("q") ?? "").trim();
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"));

  if (!STATUS_VALIDOS.includes(statusRaw)) {
    return NextResponse.json({ error: "status inválido." }, { status: 400 });
  }

  const where = {
    status: statusRaw,
    ...(q
      ? {
          afiliado: {
            is: {
              OR: [
                { nome: { contains: q, mode: "insensitive" as const } },
                { email: { contains: q, mode: "insensitive" as const } },
              ],
            },
          },
        }
      : {}),
  };

  const [total, saques] = await Promise.all([
    prisma.saque.count({ where }),
    prisma.saque.findMany({
      where,
      orderBy:
        statusRaw === SaqueStatus.SOLICITADO
          ? { solicitadoEm: "asc" }
          : { pagoEm: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        afiliado: {
          select: { id: true, nome: true, email: true, telefone: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    saques: saques.map((s) => ({
      id: s.id,
      valorSolicitado: s.valorSolicitado.toString(),
      valorLiquido: s.valorLiquido.toString(),
      taxaSaque: s.taxaSaque.toString(),
      status: s.status,
      pixChave: s.pixChave,
      pixTipo: s.pixTipo,
      solicitadoEm: s.solicitadoEm.toISOString(),
      pagoEm: s.pagoEm?.toISOString() ?? null,
      observacao: s.observacao,
      afiliado: s.afiliado,
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  });
}
