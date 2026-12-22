import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { reverterCancelamentoPacoteDashboard } from "@/lib/pacotes-cancelamento-server";
import { NextResponse } from "next/server";

/**
 * POST /api/dashboard/pacotes/reverter-cancelamento
 * Body: { accountPacoteId }
 *
 * Remove cancelamento agendado + restaura PreApproval (cartão) / precoPagoNoMomento.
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
  };

  const accountPacoteId = body.accountPacoteId?.trim();
  if (!accountPacoteId) {
    return NextResponse.json(
      { error: "accountPacoteId é obrigatório." },
      { status: 400 },
    );
  }

  const resultado = await reverterCancelamentoPacoteDashboard({
    accountId: session.user.accountId,
    accountPacoteId,
  });

  if (!resultado.ok) {
    return NextResponse.json(
      { error: resultado.error },
      { status: resultado.status },
    );
  }

  return NextResponse.json({
    message: "Pacote reativado.",
    nome: resultado.nome,
    totalMensal: resultado.totalMensal,
  });
}
