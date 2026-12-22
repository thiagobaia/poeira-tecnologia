import { requireSuperAdminAction } from "@/lib/auth-guards";
import { aplicarCortesiaAssinatura } from "@/lib/cortesia-server";
import { formatarData } from "@/lib/format";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let session: Awaited<ReturnType<typeof requireSuperAdminAction>>;
  try {
    session = await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const body = (await request.json()) as {
    subscriptionId?: string;
    meses?: number;
    motivo?: string;
  };

  const subscriptionId = body.subscriptionId?.trim();
  const meses = Number(body.meses);
  const motivoRaw = body.motivo?.trim() ?? "";
  const motivo = motivoRaw.length > 0 ? motivoRaw.slice(0, 500) : null;

  if (!subscriptionId) {
    return NextResponse.json(
      { error: "Selecione a assinatura." },
      { status: 400 },
    );
  }

  const resultado = await aplicarCortesiaAssinatura({
    subscriptionId,
    meses,
    motivo,
    aplicadoPor: session.user.id,
  });

  if (!resultado.ok) {
    return NextResponse.json({ error: resultado.error }, { status: 400 });
  }

  return NextResponse.json({
    message: `${resultado.meses} ${resultado.meses === 1 ? "mês" : "meses"} de cortesia aplicados. Próxima cobrança em ${formatarData(resultado.proximaCobranca)}.`,
    proximaCobranca: resultado.proximaCobranca.toISOString(),
    preapprovalPausado: resultado.preapprovalPausado,
  });
}
