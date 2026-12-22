import {
  AccountStatus,
  FinancialProcessStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import { ehPlanoTrialNome } from "@/lib/assinatura-acesso";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { valorMensalConta } from "@/lib/conta-valor";
import {
  atualizarValorAssinaturaRecorrente,
  cancelarPreapprovalsOrfaos,
  encontrarPreapprovalAuthorizedVigente,
  mensagemErroMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";
import { encerrarClaim } from "@/lib/processo-financeiro/claim";
import {
  reavaliarPacotesSuspensos,
  reconciliarPacotes,
} from "@/lib/reconciliacao-pacotes";
import { NextResponse } from "next/server";

const TRIAL_DIAS_PADRAO = 7;

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { accountId, planId } = (await request.json()) as {
    accountId?: string;
    planId?: string;
  };

  if (!accountId || !planId) {
    return NextResponse.json(
      { error: "Dados incompletos." },
      { status: 400 },
    );
  }

  const [plano, account, ativa] = await Promise.all([
    prisma.plan.findUnique({ where: { id: planId } }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        email: true,
        status: true,
        trialExpiraEm: true,
      },
    }),
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.ATIVA },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        mpPreapprovalId: true,
        metodoPagamento: true,
        proximaCobranca: true,
        renovaEm: true,
        mpCardBrand: true,
        mpCardLastFour: true,
        mpStatus: true,
        plan: { select: { nome: true } },
      },
    }),
  ]);

  if (!plano) {
    return NextResponse.json({ error: "Plano não encontrado." }, { status: 404 });
  }
  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  const concedendoTrial = ehPlanoTrialNome(plano.nome);
  const reativando =
    account.status === AccountStatus.CANCELADO ||
    account.status === AccountStatus.VENCIDO;
  const ativaEhTrial = ativa ? ehPlanoTrialNome(ativa.plan.nome) : false;
  const ativaComercialPaga =
    Boolean(ativa) &&
    !ativaEhTrial &&
    !reativando &&
    !concedendoTrial;

  // Só reutiliza PreApproval de cliente já em plano comercial vigente.
  // Reativação / Trial / concessão admin: assinatura limpa, sem MP órfão.
  let mpPreapprovalId: string | null = null;
  if (ativaComercialPaga) {
    mpPreapprovalId = ativa?.mpPreapprovalId ?? null;
    if (!mpPreapprovalId && mercadopagoConfigurado()) {
      const vigente = await encontrarPreapprovalAuthorizedVigente({
        accountId,
        email: account.email,
      });
      mpPreapprovalId = vigente?.id ?? null;
    }
  }

  const agora = new Date();

  await prisma.$transaction(async (tx) => {
    // Limpa tentativas de pagamento não concluídas (evita RECUSADO/AGUARDANDO
    // na máquina de estado após concessão admin).
    await tx.subscription.updateMany({
      where: {
        accountId,
        status: SubscriptionStatus.PENDENTE,
      },
      data: {
        status: SubscriptionStatus.CANCELADA,
        canceladaEm: agora,
        mpStatus: "canceled",
      },
    });

    if (concedendoTrial) {
      await tx.subscription.updateMany({
        where: { accountId, status: SubscriptionStatus.ATIVA },
        data: {
          status: SubscriptionStatus.CANCELADA,
          canceladaEm: agora,
        },
      });

      await tx.subscription.create({
        data: {
          accountId,
          planId,
          precoPagoNoMomento: plano.preco,
          status: SubscriptionStatus.ATIVA,
        },
      });

      let trialExpiraEm = account.trialExpiraEm;
      if (!trialExpiraEm || trialExpiraEm.getTime() <= agora.getTime()) {
        const config = await tx.platformConfig.findUnique({
          where: { id: "singleton" },
          select: { diasTrial: true },
        });
        const dias = config?.diasTrial ?? TRIAL_DIAS_PADRAO;
        trialExpiraEm = new Date(agora);
        trialExpiraEm.setDate(trialExpiraEm.getDate() + dias);
      }

      await tx.account.update({
        where: { id: accountId },
        data: {
          status: AccountStatus.TRIAL,
          trialExpiraEm,
        },
      });
      return;
    }

    // Plano pago (concessão/troca admin) → ATIVO.
    if (ativaComercialPaga && ativa) {
      await tx.subscription.update({
        where: { id: ativa.id },
        data: {
          planId,
          precoPagoNoMomento: plano.preco,
          ...(mpPreapprovalId ? { mpPreapprovalId } : {}),
        },
      });
    } else {
      await tx.subscription.updateMany({
        where: { accountId, status: SubscriptionStatus.ATIVA },
        data: {
          status: SubscriptionStatus.CANCELADA,
          canceladaEm: agora,
        },
      });

      await tx.subscription.create({
        data: {
          accountId,
          planId,
          precoPagoNoMomento: plano.preco,
          status: SubscriptionStatus.ATIVA,
          // Concessão manual: sem PreApproval — prova de “admin”, não de pagamento MP.
        },
      });
    }

    await tx.account.update({
      where: { id: accountId },
      data: { status: AccountStatus.ATIVO },
    });
  });

  // Encerra claims financeiros abertos das tentativas canceladas.
  const claimsAbertos = await prisma.financialProcessClaim.findMany({
    where: { accountId, status: FinancialProcessStatus.ABERTO },
    select: { id: true },
  });
  for (const claim of claimsAbertos) {
    await encerrarClaim(claim.id, FinancialProcessStatus.CANCELADO);
  }

  const reconciliacao = await reconciliarPacotes(accountId, planId);
  const candidatosReativacao = await reavaliarPacotesSuspensos(
    accountId,
    planId,
  );
  const valorMensal = await valorMensalConta(accountId);

  let mpAtualizado = false;
  let mpOrfaosCancelados: string[] = [];

  if (mercadopagoConfigurado() && mpPreapprovalId && !concedendoTrial) {
    try {
      await atualizarValorAssinaturaRecorrente({
        preapprovalId: mpPreapprovalId,
        valor: valorMensal.total,
        motivo: `Poeira Tecnologia — Plano ${plano.nome}`,
      });
      mpAtualizado = true;

      const limpeza = await cancelarPreapprovalsOrfaos({
        accountId,
        email: account.email,
        manterId: mpPreapprovalId,
      });
      mpOrfaosCancelados = limpeza.cancelados;
    } catch (err) {
      console.error("[admin/trocar-plano] Falha ao sincronizar PreApproval MP", {
        accountId,
        mpPreapprovalId,
        mensagem: mensagemErroMp(err),
      });
      return NextResponse.json(
        {
          error:
            mensagemErroMp(err)?.trim() ||
            "Plano atualizado no banco, mas falhou ao sincronizar cobrança no Mercado Pago.",
          valorMensal,
          mpPreapprovalId,
        },
        { status: 502 },
      );
    }
  }

  const partes: string[] = [
    concedendoTrial
      ? "Trial atribuído com sucesso! Conta reativada em período de teste."
      : "Plano atualizado com sucesso!",
  ];
  if (mpAtualizado) {
    partes.push("Valor da cobrança recorrente atualizado no Mercado Pago.");
  }
  if (mpOrfaosCancelados.length > 0) {
    partes.push(
      `${mpOrfaosCancelados.length} PreApproval(s) órfão(s) cancelado(s).`,
    );
  }
  if (reconciliacao.suspensos.length > 0) {
    partes.push(
      `${reconciliacao.suspensos.length} pacote(s) suspenso(s) (já incluso no plano): ${reconciliacao.suspensos.map((p) => p.nome).join(", ")}.`,
    );
  }
  if (candidatosReativacao.length > 0) {
    partes.push(
      `${candidatosReativacao.length} pacote(s) candidato(s) a reativar: ${candidatosReativacao.map((p) => p.nome).join(", ")}.`,
    );
  }

  return NextResponse.json({
    message: partes.join(" "),
    suspensos: reconciliacao.suspensos,
    mantidos: reconciliacao.mantidos,
    reconciliacao,
    candidatosReativacao,
    valorMensal,
    mpPreapprovalId,
    mpAtualizado,
    mpOrfaosCancelados,
    statusConta: concedendoTrial ? AccountStatus.TRIAL : AccountStatus.ATIVO,
  });
}
