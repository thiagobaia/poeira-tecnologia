import { formatarHora } from "@/lib/agenda-date";
import { getNomeServicos } from "@/lib/agendamento-servicos";
import { acessoConversas, conversaDaUnidade, erro } from "@/lib/conversas/acesso";
import { formatarData } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Resumo do cliente ao lado da conversa: visitas, quanto gastou, o próximo horário. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const conversa = await conversaDaUnidade((await ctx.params).id, a.unidadeId);
  if (!conversa) return erro("Conversa não encontrada.", 404);
  if (!conversa.clienteId) return NextResponse.json({ ficha: null });

  const base = { unidadeId: a.unidadeId, clienteId: conversa.clienteId };
  const incluir = { servico: true, profissional: { select: { nome: true } }, itens: { include: { servico: true } } };
  const [visitas, proximo, ultimas] = await Promise.all([
    prisma.agendamento.aggregate({ where: { ...base, status: "COMPARECEU" }, _count: true, _sum: { precoCobrado: true } }),
    prisma.agendamento.findFirst({
      where: { ...base, status: { in: ["CONFIRMADO", "AGUARDANDO"] }, dataHoraInicio: { gte: new Date() } },
      orderBy: { dataHoraInicio: "asc" },
      include: incluir,
    }),
    prisma.agendamento.findMany({ where: { ...base, status: "COMPARECEU" }, orderBy: { dataHoraInicio: "desc" }, take: 3, include: incluir }),
  ]);
  const linha = (x: (typeof ultimas)[number]) => ({
    id: x.id,
    data: formatarData(x.dataHoraInicio),
    hora: formatarHora(x.dataHoraInicio),
    servico: getNomeServicos(x),
    profissional: x.profissional.nome,
  });
  return NextResponse.json(
    {
      ficha: {
        clienteId: conversa.clienteId,
        visitas: visitas._count,
        gasto: Number(visitas._sum.precoCobrado ?? 0),
        proximo: proximo ? linha(proximo) : null,
        ultimas: ultimas.map(linha),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
