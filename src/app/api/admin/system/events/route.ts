import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const agora = new Date();
  const h24 = new Date(agora.getTime() - 24 * 60 * 60 * 1000);

  const [novasContas, assinaturasAtivadas, cancelamentos, saques, afiliados] = await Promise.all([
    prisma.account.findMany({
      where: { isDemo: false, createdAt: { gte: h24 } },
      select: { nome: true, nicho: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.subscription.findMany({
      where: { criadaEm: { gte: h24 }, status: "ATIVA" },
      include: { account: { select: { nome: true } }, plan: { select: { nome: true } } },
      orderBy: { criadaEm: "desc" },
      take: 10,
    }),
    prisma.account.findMany({
      where: { isDemo: false, status: { in: ["CANCELADO", "VENCIDO"] }, createdAt: { gte: h24 } },
      select: { nome: true, status: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.saque.findMany({
      where: { solicitadoEm: { gte: h24 } },
      include: { afiliado: { select: { nome: true } } },
      orderBy: { solicitadoEm: "desc" },
      take: 10,
    }),
    prisma.afiliado.findMany({
      where: { createdAt: { gte: h24 } },
      select: { nome: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  type Evento = {
    tipo: string;
    titulo: string;
    descricao: string;
    icone: string;
    cor: string;
    timestamp: Date;
  };

  const eventos: Evento[] = [
    ...novasContas.map((c) => ({
      tipo: "cadastro",
      titulo: "Nova conta cadastrada",
      descricao: `${c.nome} (${c.nicho.toLowerCase()})`,
      icone: "🆕",
      cor: "blue",
      timestamp: c.createdAt,
    })),
    ...assinaturasAtivadas.map((s) => ({
      tipo: "assinatura",
      titulo: "Assinatura ativada",
      descricao: `${s.account.nome} — ${s.plan.nome}`,
      icone: "✅",
      cor: "green",
      timestamp: s.criadaEm,
    })),
    ...cancelamentos.map((c) => ({
      tipo: "cancelamento",
      titulo: "Conta cancelada/vencida",
      descricao: c.nome,
      icone: "❌",
      cor: "red",
      timestamp: c.createdAt,
    })),
    ...saques.map((s) => ({
      tipo: "saque",
      titulo: "Saque solicitado",
      descricao: `${s.afiliado.nome} — R$ ${Number(s.valorLiquido).toFixed(2)}`,
      icone: "💰",
      cor: "amber",
      timestamp: s.solicitadoEm,
    })),
    ...afiliados.map((a) => ({
      tipo: "afiliado",
      titulo: "Novo afiliado",
      descricao: a.nome,
      icone: "🤝",
      cor: "purple",
      timestamp: a.createdAt,
    })),
  ]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 30);

  return NextResponse.json({ eventos, timestamp: agora.toISOString() });
}
