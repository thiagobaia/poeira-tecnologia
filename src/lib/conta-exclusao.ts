import {
  FinancialProcessStatus,
  PaymentAttemptStatus,
  SubscriptionStatus,
} from "@/generated/prisma/client";
import { removerCustomHostname } from "@/lib/cloudflare-custom-hostname";
import {
  cancelarPreapprovalMp,
  listarPreapprovalsAuthorizedDaConta,
  mensagemErroMp,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

const MENSAGEM_PAGAMENTO_PENDENTE = "Aguarde o processamento do pagamento";

export type BloqueioExclusao = {
  bloqueado: boolean;
  mensagem: string | null;
};

export async function verificarBloqueioExclusao(
  accountId: string | null,
): Promise<BloqueioExclusao> {
  if (!accountId) {
    return { bloqueado: false, mensagem: null };
  }

  const [claimAberto, tentativaPendente, assinaturaPendente] = await Promise.all([
    prisma.financialProcessClaim.findFirst({
      where: { accountId, status: FinancialProcessStatus.ABERTO },
      select: { id: true },
    }),
    prisma.paymentAttempt.findFirst({
      where: {
        status: PaymentAttemptStatus.PENDENTE,
        subscription: { accountId },
        OR: [{ expiraEm: null }, { expiraEm: { gt: new Date() } }],
      },
      select: { id: true },
    }),
    prisma.subscription.findFirst({
      where: { accountId, status: SubscriptionStatus.PENDENTE },
      select: { id: true },
    }),
  ]);

  if (claimAberto || tentativaPendente || assinaturaPendente) {
    return { bloqueado: true, mensagem: MENSAGEM_PAGAMENTO_PENDENTE };
  }

  return { bloqueado: false, mensagem: null };
}

async function cancelarCobrancasMercadoPago(accountId: string, email: string | null) {
  const ids = new Set<string>();

  const subs = await prisma.subscription.findMany({
    where: {
      accountId,
      mpPreapprovalId: { not: null },
      status: { in: [SubscriptionStatus.ATIVA, SubscriptionStatus.PENDENTE] },
    },
    select: { mpPreapprovalId: true },
  });
  for (const sub of subs) {
    if (sub.mpPreapprovalId?.trim()) ids.add(sub.mpPreapprovalId.trim());
  }

  try {
    const autorizados = await listarPreapprovalsAuthorizedDaConta({
      accountId,
      email,
    });
    for (const item of autorizados) {
      ids.add(item.id);
    }
  } catch (err) {
    console.error("[conta-exclusao] falha ao listar preapprovals", {
      accountId,
      mensagem: mensagemErroMp(err),
    });
  }

  for (const preapprovalId of ids) {
    try {
      await cancelarPreapprovalMp(preapprovalId);
    } catch (err) {
      console.error("[conta-exclusao] falha ao cancelar preapproval", {
        accountId,
        preapprovalId,
        mensagem: mensagemErroMp(err),
      });
    }
  }
}

async function removerHostnamesCloudflare(accountId: string) {
  const dominios = await prisma.dominioCustom.findMany({
    where: { accountId, cloudflareHostnameId: { not: null } },
    select: { id: true, cloudflareHostnameId: true },
  });

  for (const dominio of dominios) {
    if (!dominio.cloudflareHostnameId) continue;
    try {
      await removerCustomHostname(dominio.cloudflareHostnameId);
    } catch (error) {
      console.error("[conta-exclusao] Cloudflare hostname:", error);
    }
  }

  if (dominios.length > 0) {
    await prisma.dominioCustom.deleteMany({ where: { accountId } });
  }
}

export async function marcarContaExcluida(opts: {
  userId: string;
  accountId: string | null;
}) {
  const agora = new Date();

  await prisma.$transaction(async (tx) => {
    if (opts.accountId) {
      await tx.account.update({
        where: { id: opts.accountId },
        data: {
          excluida: true,
          excluidaEm: agora,
          desativada: false,
          desativadaEm: null,
        },
      });
      await tx.user.updateMany({
        where: { accountId: opts.accountId },
        data: {
          excluido: true,
          excluidoEm: agora,
          desativado: false,
          desativadoEm: null,
        },
      });
    } else {
      await tx.user.update({
        where: { id: opts.userId },
        data: {
          excluido: true,
          excluidoEm: agora,
          desativado: false,
          desativadoEm: null,
        },
      });
    }
  });
}

export async function marcarContaDesativada(opts: {
  userId: string;
  accountId: string | null;
}) {
  const agora = new Date();

  await prisma.$transaction(async (tx) => {
    if (opts.accountId) {
      await tx.account.update({
        where: { id: opts.accountId },
        data: {
          desativada: true,
          desativadaEm: agora,
        },
      });
      await tx.user.updateMany({
        where: { accountId: opts.accountId },
        data: {
          desativado: true,
          desativadoEm: agora,
        },
      });
    } else {
      await tx.user.update({
        where: { id: opts.userId },
        data: {
          desativado: true,
          desativadoEm: agora,
        },
      });
    }
  });
}

export async function reativarContaSeDesativada(opts: {
  userId: string;
  accountId: string | null;
}) {
  if (opts.accountId) {
    await prisma.$transaction([
      prisma.account.updateMany({
        where: { id: opts.accountId, desativada: true, excluida: false },
        data: { desativada: false, desativadaEm: null },
      }),
      prisma.user.updateMany({
        where: { accountId: opts.accountId, desativado: true, excluido: false },
        data: { desativado: false, desativadoEm: null },
      }),
    ]);
    return;
  }

  await prisma.user.updateMany({
    where: { id: opts.userId, desativado: true, excluido: false },
    data: { desativado: false, desativadoEm: null },
  });
}

export async function prepararExclusaoConta(opts: {
  accountId: string | null;
  email: string | null;
}) {
  if (!opts.accountId) return;

  await cancelarCobrancasMercadoPago(opts.accountId, opts.email);
  await removerHostnamesCloudflare(opts.accountId);
}
