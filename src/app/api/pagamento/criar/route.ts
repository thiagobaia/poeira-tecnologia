import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { resolverPrecoCheckout } from "@/lib/checkout-preco";
import {
  ProcessoFinanceiroAbertoError,
  responderConflitoProcesso,
} from "@/lib/processo-financeiro/claim";
import { garantirPreferenciaCheckout } from "@/lib/processo-financeiro/preferencia";
import { getCheckoutUrl } from "@/lib/mercadopago";
import { preference } from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { buscarPlanoCheckout } from "@/lib/plano-fundador";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;

  const { planId } = await request.json();

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
  });

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
  }

  const plano = await buscarPlanoCheckout(planId, account.id);

  if (!plano) {
    return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const preco = await resolverPrecoCheckout(plano, 0);

  try {
    const result = await garantirPreferenciaCheckout({
      accountId: account.id,
      planId: plano.id,
      precoFinal: preco.precoComCupom,
      planoNome: plano.nome,
      conta: {
        email: account.email,
        nome: account.nome,
        cpf: account.cpf,
        telefone: account.telefone,
        cep: account.cep,
        logradouro: account.logradouro,
        numero: account.numero,
        createdAt: account.createdAt,
      },
      baseUrl,
      campanhaId:
        preco.origem === "campanha" ? (preco.campanhaId ?? null) : null,
    });

    let checkoutUrl: string | undefined;
    try {
      const pref = await preference.get({ preferenceId: result.preferenceId });
      checkoutUrl = getCheckoutUrl(pref);
    } catch {
      checkoutUrl = undefined;
    }

    return NextResponse.json({
      checkoutUrl,
      preferenceId: result.preferenceId,
      subscriptionId: result.subscriptionId,
      reused: result.reused,
    });
  } catch (err) {
    if (err instanceof ProcessoFinanceiroAbertoError) {
      const resolvido = await responderConflitoProcesso(
        session.user.accountId,
        err,
      );
      return NextResponse.json(resolvido.body, { status: resolvido.status });
    }
    console.error("[pagamento] Erro ao criar preferência:", err);
    return NextResponse.json({ error: "Erro ao criar pagamento" }, { status: 500 });
  }
}
