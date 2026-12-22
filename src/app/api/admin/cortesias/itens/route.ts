import { TipoCortesia } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type ItemCortesia = {
  id: string;
  nome: string;
  descricao?: string | null;
  preco: number | null;
};

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const tipo = (searchParams.get("tipo") ?? "").toUpperCase() as TipoCortesia;
  const busca = searchParams.get("q")?.trim() ?? "";

  if (tipo === TipoCortesia.PLANO) {
    const itens = await prisma.plan.findMany({
      where: {
        ativo: true,
        oculto: false,
        ...(busca.length >= 1
          ? { nome: { contains: busca, mode: "insensitive" } }
          : {}),
      },
      orderBy: { nome: "asc" },
      take: 30,
      select: { id: true, nome: true, descricao: true, preco: true },
    });
    return NextResponse.json({
      itens: itens.map<ItemCortesia>((p) => ({
        id: p.id,
        nome: p.nome,
        descricao: p.descricao,
        preco: Number(p.preco),
      })),
    });
  }

  if (tipo === TipoCortesia.PACOTE) {
    const itens = await prisma.pacote.findMany({
      where: {
        ativo: true,
        ...(busca.length >= 1
          ? { nome: { contains: busca, mode: "insensitive" } }
          : {}),
      },
      orderBy: { nome: "asc" },
      take: 30,
      select: { id: true, nome: true, tipo: true, preco: true },
    });
    return NextResponse.json({
      itens: itens.map<ItemCortesia>((p) => ({
        id: p.id,
        nome: p.nome,
        descricao: `Pacote de ${p.tipo.toLowerCase()}`,
        preco: Number(p.preco),
      })),
    });
  }

  if (tipo === TipoCortesia.FERRAMENTA) {
    const itens = await prisma.ferramenta.findMany({
      where: {
        ativa: true,
        ...(busca.length >= 1
          ? { nome: { contains: busca, mode: "insensitive" } }
          : {}),
      },
      orderBy: { nome: "asc" },
      take: 30,
      select: {
        id: true,
        nome: true,
        preco: true,
        descricaoCurta: true,
        categoria: true,
      },
    });
    return NextResponse.json({
      itens: itens.map<ItemCortesia>((f) => ({
        id: f.id,
        nome: f.nome,
        descricao: f.descricaoCurta ?? f.categoria,
        preco: Number(f.preco),
      })),
    });
  }

  if (tipo === TipoCortesia.SERVICO) {
    const itens = await prisma.servicoPlataforma.findMany({
      where: {
        ativo: true,
        ...(busca.length >= 1
          ? { nome: { contains: busca, mode: "insensitive" } }
          : {}),
      },
      orderBy: { ordem: "asc" },
      take: 30,
      select: { id: true, nome: true, descricaoCurta: true },
    });
    return NextResponse.json({
      itens: itens.map<ItemCortesia>((s) => ({
        id: s.id,
        nome: s.nome,
        descricao: s.descricaoCurta ?? null,
        preco: null,
      })),
    });
  }

  return NextResponse.json({ itens: [] });
}
