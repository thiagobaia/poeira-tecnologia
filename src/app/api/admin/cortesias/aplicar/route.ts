import { SubscriptionStatus, TipoCortesia } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import {
  aplicarCortesiaAssinatura,
  aplicarCortesiaFerramenta,
  aplicarCortesiaPacote,
  aplicarCortesiaServico,
} from "@/lib/cortesia-server";
import { formatarData } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type Body = {
  tipo?: TipoCortesia;
  accountId?: string;
  subscriptionId?: string;
  itemId?: string;
  quantidade?: number;
  meses?: number;
  motivo?: string;
};

export async function POST(request: Request) {
  let session: Awaited<ReturnType<typeof requireSuperAdminAction>>;
  try {
    session = await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const body = (await request.json()) as Body;
  const tipo = body.tipo ?? TipoCortesia.PLANO;
  const motivoRaw = body.motivo?.trim() ?? "";
  if (motivoRaw.length < 3) {
    return NextResponse.json(
      { error: "Informe o motivo da cortesia." },
      { status: 400 },
    );
  }
  const motivo = motivoRaw.slice(0, 500);

  if (tipo === TipoCortesia.PLANO) {
    let subscriptionId = body.subscriptionId?.trim();
    const planId = body.itemId?.trim();
    const accountId = body.accountId?.trim();
    if (planId && accountId) {
      const subDoPlano = await prisma.subscription.findFirst({
        where: {
          accountId,
          planId,
          status: SubscriptionStatus.ATIVA,
        },
        select: { id: true },
      });
      if (!subDoPlano) {
        return NextResponse.json(
          { error: "Esta conta não tem assinatura ativa deste plano." },
          { status: 400 },
        );
      }
      subscriptionId = subDoPlano.id;
    }
    const meses = Number(body.meses);
    if (!subscriptionId) {
      return NextResponse.json(
        { error: "Selecione o plano e a assinatura." },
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
      tipo: resultado.tipo,
      message: `${resultado.meses} ${resultado.meses === 1 ? "mês" : "meses"} de cortesia aplicados. Próxima cobrança em ${formatarData(resultado.proximaCobranca)}.`,
      proximaCobranca: resultado.proximaCobranca.toISOString(),
      preapprovalPausado: resultado.preapprovalPausado,
    });
  }

  const accountId = body.accountId?.trim();
  const itemId = body.itemId?.trim();
  if (!accountId) {
    return NextResponse.json(
      { error: "Selecione a conta beneficiada." },
      { status: 400 },
    );
  }
  if (!itemId) {
    return NextResponse.json(
      { error: "Selecione o item da cortesia." },
      { status: 400 },
    );
  }

  if (tipo === TipoCortesia.PACOTE) {
    const resultado = await aplicarCortesiaPacote({
      accountId,
      pacoteId: itemId,
      quantidade: Number(body.quantidade) || 1,
      motivo,
      aplicadoPor: session.user.id,
    });
    if (!resultado.ok) {
      return NextResponse.json({ error: resultado.error }, { status: 400 });
    }
    return NextResponse.json({
      tipo: resultado.tipo,
      message: `Pacote "${resultado.itemNome}" liberado como cortesia. Nenhuma cobrança gerada.`,
    });
  }

  if (tipo === TipoCortesia.FERRAMENTA) {
    const resultado = await aplicarCortesiaFerramenta({
      accountId,
      ferramentaId: itemId,
      motivo,
      aplicadoPor: session.user.id,
    });
    if (!resultado.ok) {
      return NextResponse.json({ error: resultado.error }, { status: 400 });
    }
    return NextResponse.json({
      tipo: resultado.tipo,
      message: `Ferramenta "${resultado.itemNome}" liberada como cortesia (valor R$ 0).`,
    });
  }

  if (tipo === TipoCortesia.SERVICO) {
    const resultado = await aplicarCortesiaServico({
      accountId,
      servicoId: itemId,
      descricao: null,
      motivo,
      aplicadoPor: session.user.id,
    });
    if (!resultado.ok) {
      return NextResponse.json({ error: resultado.error }, { status: 400 });
    }
    return NextResponse.json({
      tipo: resultado.tipo,
      message: `Serviço "${resultado.itemNome}" contratado como cortesia (valor R$ 0).`,
    });
  }

  return NextResponse.json({ error: "Tipo de cortesia inválido." }, { status: 400 });
}
