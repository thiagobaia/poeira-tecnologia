import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { cancelarTentativaProcessoAberto } from "@/lib/processo-financeiro/reconciliar-aberto-mp";
import { NextResponse } from "next/server";

/**
 * Cancela a tentativa financeira em voo (pending / in_process).
 * Confirma cancelled via GET no MP antes de fechar o claim.
 * Se o payment já estiver approved+accredited, ativa em vez de cancelar.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;

  try {
    const result = await cancelarTentativaProcessoAberto(
      session.user.accountId,
    );

    if (!result.ok) {
      return NextResponse.json(
        {
          error: result.error,
          ...(result.processo ? { processo: result.processo } : {}),
        },
        { status: 409 },
      );
    }

    if (result.outcome === "ativado") {
      return NextResponse.json({
        ativado: true,
        confirmado: true,
        paymentId: result.paymentId,
        processo: result.processo,
      });
    }

    return NextResponse.json({
      cancelado: true,
      liberado: true,
      processo: result.processo,
    });
  } catch (err) {
    console.error("[checkout] Erro ao cancelar tentativa:", err);
    return NextResponse.json(
      { error: "Não foi possível cancelar a tentativa. Tente novamente." },
      { status: 500 },
    );
  }
}
