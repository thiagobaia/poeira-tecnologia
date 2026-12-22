import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { cancelarPacoteDashboard } from "@/lib/pacotes-cancelamento-server";
import { NextResponse } from "next/server";

/**
 * POST /api/dashboard/pacotes/cancelar
 * Body: { accountPacoteId, quantidade? }
 *
 * Agenda cancelamento (total ou parcial) na renovação + reduz PreApproval / precoPagoNoMomento.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;

  const body = (await request.json().catch(() => ({}))) as {
    accountPacoteId?: string;
    quantidade?: number;
  };

  const accountPacoteId = body.accountPacoteId?.trim();
  if (!accountPacoteId) {
    return NextResponse.json(
      { error: "accountPacoteId é obrigatório." },
      { status: 400 },
    );
  }

  const quantidade =
    body.quantidade == null ? undefined : Number(body.quantidade);

  const resultado = await cancelarPacoteDashboard({
    accountId: session.user.accountId,
    accountPacoteId,
    quantidade,
  });

  if (!resultado.ok) {
    return NextResponse.json(
      { error: resultado.error },
      { status: resultado.status },
    );
  }

  return NextResponse.json({
    message: resultado.cancelamentoTotal
      ? "Pacote cancelado."
      : `${resultado.quantidadeCancelada} unidade(s) cancelada(s).`,
    nome: resultado.nome,
    dataRenovacao: resultado.dataRenovacao,
    totalMensal: resultado.totalMensal,
    quantidadeCancelada: resultado.quantidadeCancelada,
    quantidadeRestante: resultado.quantidadeRestante,
    cancelamentoTotal: resultado.cancelamentoTotal,
  });
}
