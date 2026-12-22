/**
 * Efeitos colaterais após ativação acreditada (comissao, email, pacotes).
 * Usado pelo webhook e pela reconciliação do polling pós-checkout —
 * evita perder comissão/email quando o poll ativa antes do webhook.
 */

import { gerarComissaoAfiliado } from "@/lib/afiliado-comissao";
import {
  enviarEmailPagamentoConfirmado,
  enviarEmailRenovacaoConfirmada,
} from "@/lib/email";
import { ativarPacotesPendentes } from "@/lib/pacotes-acesso";
import { prisma } from "@/lib/prisma";

async function carregarDadosEmail(accountId: string, subscriptionId: string) {
  const [accountData, subData] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: { email: true, nome: true },
    }),
    prisma.subscription.findUnique({
      where: { id: subscriptionId },
      include: { plan: true },
    }),
  ]);
  if (!accountData || !subData) return null;
  return { accountData, subData };
}

export async function posAtivacaoAcreditada({
  accountId,
  subscriptionId,
  valorPago,
  jaEstavaAtiva,
}: {
  accountId: string;
  subscriptionId: string;
  valorPago: number;
  jaEstavaAtiva: boolean;
}): Promise<void> {
  const agora = new Date();
  try {
    await gerarComissaoAfiliado({
      accountId,
      subscriptionId,
      tipoOrigem: "NICHO",
      origemId: subscriptionId,
      valorPago,
      mesReferencia: agora.getMonth() + 1,
      anoReferencia: agora.getFullYear(),
    });
  } catch (err) {
    console.error("[pos-ativacao] comissão falhou", { accountId, err });
  }

  try {
    const dados = await carregarDadosEmail(accountId, subscriptionId);
    if (dados) {
      const { accountData, subData } = dados;
      const payload = {
        para: accountData.email,
        nome: accountData.nome,
        nomePlano: subData.plan.nome,
        valor: valorPago || Number(subData.precoPagoNoMomento),
        metodoPagamento: subData.metodoPagamento,
        proximaCobranca: subData.proximaCobranca ?? subData.renovaEm,
      };
      if (!jaEstavaAtiva) {
        await enviarEmailPagamentoConfirmado(payload);
      } else {
        await enviarEmailRenovacaoConfirmada(payload);
      }
    }
  } catch (err) {
    console.error("[pos-ativacao] email falhou", { accountId, err });
  }

  try {
    const ativados = await ativarPacotesPendentes(accountId);
    if (ativados > 0) {
      console.log(
        `[pos-ativacao] ${ativados} pacote(s) pendente(s) ativado(s) — account ${accountId}`,
      );
    }
  } catch (err) {
    console.error("[pos-ativacao] pacotes falhou", { accountId, err });
  }

  // Boas-vindas: confete só na 1ª ativação acreditada da conta (nunca renovação).
  try {
    if (!jaEstavaAtiva) {
      // null → timestamp + libera overlay uma vez (idempotente se já marcado).
      await prisma.account.updateMany({
        where: { id: accountId, boasVindasVistaEm: null },
        data: {
          boasVindasVistaEm: agora,
          mostrarBoasVindas: true,
        },
      });
    } else {
      // Renovação: garante marca sem liberar overlay.
      await prisma.account.updateMany({
        where: { id: accountId, boasVindasVistaEm: null },
        data: { boasVindasVistaEm: agora },
      });
    }
  } catch (err) {
    console.error("[pos-ativacao] boas-vindas falhou", { accountId, err });
  }
}
