import { acessoCrm, erro } from "@/lib/crm-plataforma/crm";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const COR = /^#[0-9a-f]{6}$/i;
const nomeOk = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 40) : "");

async function soAdmin() {
  const a = await acessoCrm();
  return a?.admin ? a : null;
}

/** Setores com quem atende cada um, e a equipe para escolher. Só o admin. */
export async function GET() {
  if (!(await soAdmin())) return erro("Só o admin mexe nos setores.", 403);
  const [setores, equipe] = await Promise.all([
    prisma.setorAtendimento.findMany({
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
      select: { id: true, nome: true, cor: true, membros: { select: { userId: true } }, _count: { select: { conversas: true } } },
    }),
    prisma.profissionalPlataforma.findMany({ where: { ativo: true }, orderBy: { nome: "asc" }, select: { userId: true, nome: true, cargo: true } }),
  ]);
  return NextResponse.json({
    setores: setores.map((s) => ({ id: s.id, nome: s.nome, cor: s.cor, membros: s.membros.map((m) => m.userId), conversas: s._count.conversas })),
    equipe,
  });
}

/** Cria setor. */
export async function POST(request: Request) {
  if (!(await soAdmin())) return erro("Só o admin mexe nos setores.", 403);
  const b = (await request.json().catch(() => ({}))) as { nome?: unknown; cor?: unknown };
  const nome = nomeOk(b.nome);
  if (!nome) return erro("Dê um nome ao setor.", 400);
  if ((await prisma.setorAtendimento.count()) >= 30) return erro("Limite de 30 setores.", 400);
  const ultimo = await prisma.setorAtendimento.aggregate({ _max: { ordem: true } });
  const s = await prisma.setorAtendimento.create({
    data: { nome, cor: typeof b.cor === "string" && COR.test(b.cor) ? b.cor : "#1F5C3F", ordem: (ultimo._max.ordem ?? 0) + 1 },
  });
  return NextResponse.json({ ok: true, id: s.id });
}

/** Renomeia, troca a cor e/ou define quem atende. */
export async function PATCH(request: Request) {
  if (!(await soAdmin())) return erro("Só o admin mexe nos setores.", 403);
  const b = (await request.json().catch(() => ({}))) as { id?: unknown; nome?: unknown; cor?: unknown; membros?: unknown };
  const id = typeof b.id === "string" ? b.id : "";
  if (!(await prisma.setorAtendimento.findUnique({ where: { id }, select: { id: true } }))) return erro("Setor não encontrado.", 404);
  const data: { nome?: string; cor?: string } = {};
  if (b.nome !== undefined) {
    const nome = nomeOk(b.nome);
    if (!nome) return erro("Dê um nome ao setor.", 400);
    data.nome = nome;
  }
  if (typeof b.cor === "string" && COR.test(b.cor)) data.cor = b.cor;

  const ops = [prisma.setorAtendimento.update({ where: { id }, data })];
  if (Array.isArray(b.membros)) {
    const pedidos = b.membros.filter((x): x is string => typeof x === "string").slice(0, 200);
    // Só entra quem é da equipe de verdade.
    const validos = await prisma.profissionalPlataforma.findMany({ where: { userId: { in: pedidos } }, select: { userId: true } });
    await prisma.$transaction([
      ...ops,
      prisma.setorMembro.deleteMany({ where: { setorId: id } }),
      prisma.setorMembro.createMany({ data: validos.map((v) => ({ setorId: id, userId: v.userId })) }),
    ]);
  } else {
    await prisma.$transaction(ops);
  }
  return NextResponse.json({ ok: true });
}

/** Apaga o setor; as conversas dele voltam para a Entrada. */
export async function DELETE(request: Request) {
  if (!(await soAdmin())) return erro("Só o admin mexe nos setores.", 403);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const r = await prisma.setorAtendimento.deleteMany({ where: { id } });
  if (!r.count) return erro("Setor não encontrado.", 404);
  return NextResponse.json({ ok: true });
}
