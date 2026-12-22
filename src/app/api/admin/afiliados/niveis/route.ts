import { NIVEIS_COMISSAO_PADRAO } from "@/lib/afiliado-comissao";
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

export async function GET() {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const niveis = await prisma.nivelComissao.findMany({ orderBy: { nivel: "asc" } });
  return NextResponse.json({
    niveis: niveis.map((n) => ({
      id: n.id,
      nivel: n.nivel,
      nome: n.nome,
      percentual: n.percentual.toString(),
      clientesMinimos: n.clientesMinimos,
    })),
  });
}

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const body = (await request.json()) as {
    popular?: boolean;
    nivel?: number;
    nome?: string;
    percentual?: number;
    clientesMinimos?: number;
  };

  if (body.popular) {
    const count = await prisma.nivelComissao.count();
    if (count > 0) {
      return NextResponse.json(
        { error: "Já existem níveis cadastrados." },
        { status: 400 },
      );
    }
    await prisma.nivelComissao.createMany({
      data: NIVEIS_COMISSAO_PADRAO.map((n) => ({
        nivel: n.nivel,
        nome: n.nome,
        percentual: n.percentual,
        clientesMinimos: n.clientesMinimos,
      })),
    });
    revalidate();
    return NextResponse.json({ message: "Níveis padrão criados." });
  }

  const nivel = Number(body.nivel);
  const percentual = Number(body.percentual);
  const clientesMinimos = Number(body.clientesMinimos);
  const nome = typeof body.nome === "string" ? body.nome.trim() : "";

  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 99) {
    return NextResponse.json({ error: "Número do nível inválido." }, { status: 400 });
  }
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

  const duplicado = await prisma.nivelComissao.findUnique({ where: { nivel } });
  if (duplicado) {
    return NextResponse.json(
      { error: "Já existe um nível com esse número." },
      { status: 400 },
    );
  }

  await prisma.nivelComissao.create({
    data: { nivel, nome, percentual, clientesMinimos },
  });
  revalidate();
  return NextResponse.json({ message: "Nível criado." });
}
