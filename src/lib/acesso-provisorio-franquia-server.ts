/**
 * Server-only: abrir franquia mensal de acesso provisório (tentativas).
 * Nunca importar em Client Components.
 *
 * Genérico para checkout inicial e upgrade futuro — mesmo mecanismo
 * (`PreApproval authorized` → `abrirAcessoProvisorioCartao`).
 */

import {
  calcularAcessoProvisorioSeVazio,
  chaveMesFranquia,
  tentativasEfetivasNoMes,
  type FranquiaAcessoProvisorio,
} from "@/lib/acesso-provisorio";
import { prisma } from "@/lib/prisma";

/** Contexto da abertura — checkout inicial ou upgrade de plano (futuro). */
export type MotivoAcessoProvisorio = "checkout" | "upgrade";

async function carregarFranquiaConta(
  accountId: string,
): Promise<FranquiaAcessoProvisorio> {
  const conta = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      acessoProvisorioFranquiaMes: true,
      acessoProvisorioTentativasNoMes: true,
    },
  });
  return {
    franquiaMes: conta?.acessoProvisorioFranquiaMes ?? null,
    tentativasNoMes: conta?.acessoProvisorioTentativasNoMes ?? 0,
  };
}

/**
 * Abre janela provisória no cartão (PreApproval authorized).
 * Consome 1 tentativa da franquia mensal (10 / mês / conta) ao GRAVAR
 * `acessoProvisorioAte`. Idempotente se já vigente. Sem erro se esgotou —
 * o cliente simplesmente não ganha provisório.
 *
 * Usado no checkout inicial e preparado para upgrade (mesmo código).
 */
export async function abrirAcessoProvisorioCartao(opts: {
  accountId: string;
  subscriptionId: string;
  agora?: Date;
  /** Reservado para upgrade; hoje checkout e upgrade compartilham a mesma lógica. */
  motivo?: MotivoAcessoProvisorio;
}): Promise<{
  abriu: boolean;
  ate: Date | null;
  motivo?: "ja_vigente" | "franquia_esgotada" | "subscription_invalida";
}> {
  const agora = opts.agora ?? new Date();

  const [sub, franquia] = await Promise.all([
    prisma.subscription.findUnique({
      where: { id: opts.subscriptionId },
      select: {
        accountId: true,
        acessoProvisorioIniciadoEm: true,
        acessoProvisorioAte: true,
      },
    }),
    carregarFranquiaConta(opts.accountId),
  ]);

  if (!sub || sub.accountId !== opts.accountId) {
    return { abriu: false, ate: null, motivo: "subscription_invalida" };
  }

  const mes = chaveMesFranquia(agora);
  // Mês novo → contador efetivo 0 antes de checar o teto.
  const tentativasAtuais = tentativasEfetivasNoMes(franquia, agora);
  const franquiaEfetiva: FranquiaAcessoProvisorio = {
    franquiaMes: mes,
    tentativasNoMes: tentativasAtuais,
  };

  // Já vigente → idempotente.
  if (
    sub.acessoProvisorioAte &&
    sub.acessoProvisorioAte.getTime() > agora.getTime()
  ) {
    return {
      abriu: false,
      ate: sub.acessoProvisorioAte,
      motivo: "ja_vigente",
    };
  }

  // Ate preenchido mas expirado — espera reconciliação limpar; não é franquia.
  if (sub.acessoProvisorioAte) {
    return {
      abriu: false,
      ate: sub.acessoProvisorioAte,
      motivo: "ja_vigente",
    };
  }

  const provisoria = calcularAcessoProvisorioSeVazio(sub, agora, {
    franquia: franquiaEfetiva,
  });
  if (!provisoria) {
    return {
      abriu: false,
      ate: null,
      motivo: "franquia_esgotada",
    };
  }

  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: opts.subscriptionId },
      data: {
        acessoProvisorioIniciadoEm: provisoria.iniciadoEm,
        acessoProvisorioAte: provisoria.ate,
      },
    }),
    // Consome 1 tentativa na abertura (não no encerramento).
    prisma.account.update({
      where: { id: opts.accountId },
      data: {
        acessoProvisorioFranquiaMes: mes,
        acessoProvisorioTentativasNoMes: tentativasAtuais + 1,
      },
    }),
  ]);

  return { abriu: true, ate: provisoria.ate };
}
