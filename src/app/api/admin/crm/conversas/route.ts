import type { Prisma } from "@/generated/prisma/client";
import { acessoCrm, erro, visiveis } from "@/lib/crm-plataforma/crm";
import { PLATAFORMA } from "@/lib/crm-plataforma/id";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Lista do CRM. ?setor = todos | entrada | meus | <id do setor>; ?status =
 * ABERTA | RESOLVIDA; ?q = nome ou telefone. Conta abertas e esperando por setor.
 */
export async function GET(request: Request) {
  const a = await acessoCrm();
  if (!a) return erro("Acesso negado.", 401);
  const p = new URL(request.url).searchParams;
  const setor = p.get("setor") ?? "todos";
  const status = p.get("status") === "RESOLVIDA" ? "RESOLVIDA" : "ABERTA";
  const q = (p.get("q") ?? "").trim().slice(0, 60);
  const digitos = q.replace(/\D/g, "");

  const vis = visiveis(a);
  const filtroSetor: Prisma.ConversaPlataformaWhereInput =
    setor === "todos" ? {} : setor === "entrada" ? { setorId: null } : setor === "meus" ? { responsavelId: a.userId } : { setorId: setor };
  const busca: Prisma.ConversaPlataformaWhereInput = q
    ? { OR: [{ nome: { contains: q, mode: "insensitive" } }, ...(digitos.length >= 3 ? [{ telefone: { contains: digitos } }] : [])] }
    : {};

  const abertas: Prisma.ConversaPlataformaWhereInput = { AND: [vis, { status: "ABERTA" }] };
  const [conversas, porSetor, esperandoPorSetor, meus, meusEsperando, setores, oficial] = await Promise.all([
    prisma.conversaPlataforma.findMany({
      where: { AND: [vis, filtroSetor, busca, { status }] },
      orderBy: { ultimaMensagemEm: "desc" },
      take: 200,
      select: {
        id: true, nome: true, telefone: true, setorId: true, responsavelId: true, responsavelNome: true,
        status: true, naoLidas: true, ultimaMensagemEm: true, ultimaPrevia: true,
      },
    }),
    prisma.conversaPlataforma.groupBy({ by: ["setorId"], where: abertas, _count: { _all: true } }),
    prisma.conversaPlataforma.groupBy({ by: ["setorId"], where: { AND: [abertas, { naoLidas: { gt: 0 } }] }, _count: { _all: true } }),
    prisma.conversaPlataforma.count({ where: { AND: [abertas, { responsavelId: a.userId }] } }),
    prisma.conversaPlataforma.count({ where: { AND: [abertas, { responsavelId: a.userId }, { naoLidas: { gt: 0 } }] } }),
    prisma.setorAtendimento.findMany({
      orderBy: [{ ordem: "asc" }, { nome: "asc" }],
      select: { id: true, nome: true, cor: true, membros: { select: { userId: true } } },
    }),
    prisma.whatsappOficial.findUnique({ where: { unidadeId: PLATAFORMA }, select: { ativo: true } }),
  ]);

  const n = (l: { setorId: string | null; _count: { _all: number } }[], id: string | null) => l.find((x) => x.setorId === id)?._count._all ?? 0;
  const soma = (l: { _count: { _all: number } }[]) => l.reduce((t, x) => t + x._count._all, 0);
  // Quem é da equipe só vê na barra os setores que enxerga.
  const meusSetores = setores.filter((s) => a.admin || a.setores.includes(s.id) || s.membros.length === 0);

  const { getEstado } = await import("@/lib/baileys-sessions");
  return NextResponse.json({
    conversas,
    pastas: {
      todos: { n: soma(porSetor), esperando: soma(esperandoPorSetor) },
      entrada: { n: n(porSetor, null), esperando: n(esperandoPorSetor, null) },
      meus: { n: meus, esperando: meusEsperando },
    },
    setores: meusSetores.map((s) => ({ id: s.id, nome: s.nome, cor: s.cor, n: n(porSetor, s.id), esperando: n(esperandoPorSetor, s.id) })),
    // Para transferir: todos os setores, mesmo os que a pessoa não atende.
    todosSetores: setores.map((s) => ({ id: s.id, nome: s.nome, cor: s.cor })),
    whatsapp: Boolean(oficial?.ativo) || getEstado(PLATAFORMA) === "CONECTADO",
    eu: { userId: a.userId, admin: a.admin },
  });
}
