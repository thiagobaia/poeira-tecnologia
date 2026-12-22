/**
 * Congela extras criados/usados no provisório que o plano de volta não cobre.
 * Server-only — não importar em Client Components.
 */

import { SubscriptionStatus } from "@/generated/prisma/client";
import {
  ehPlanoTrialNome,
  subscriptionTemPagamentoAcreditado,
} from "@/lib/assinatura-acesso";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PALETA_SLUG,
  DEFAULT_TEMA_SLUG,
  TEMA_SLUGS_ESTETICA,
  type PaletaSlug,
  type TemaSlug,
} from "@/lib/tenant-site-themes";

export const MSG_RECURSO_CONGELADO =
  "Confirme seu pagamento para reativar.";

type PlanLimites = {
  maxUnidades: number;
  temasLiberados: string[];
  paletasLiberadas: string[];
};

/**
 * Plano “de volta” após recusa/expiração do provisório:
 * 1) última assinatura acreditada (renovação);
 * 2) Trial ATIVA / plano Trial;
 * 3) fallback mínimo (1 unidade, tema/paleta padrão).
 */
async function resolverPlanoBaseParaCongelar(
  accountId: string,
): Promise<PlanLimites> {
  const subscriptions = await prisma.subscription.findMany({
    where: { accountId },
    include: {
      plan: {
        select: {
          nome: true,
          maxUnidades: true,
          temasLiberados: true,
          paletasLiberadas: true,
        },
      },
    },
    orderBy: { criadaEm: "desc" },
    take: 50,
  });

  const acreditada = subscriptions.find(
    (s) =>
      subscriptionTemPagamentoAcreditado(s) &&
      !ehPlanoTrialNome(s.plan.nome),
  );
  if (acreditada?.plan) {
    return {
      maxUnidades: acreditada.plan.maxUnidades ?? 1,
      temasLiberados: acreditada.plan.temasLiberados ?? [],
      paletasLiberadas: acreditada.plan.paletasLiberadas ?? [],
    };
  }

  const trial = subscriptions.find(
    (s) =>
      s.status === SubscriptionStatus.ATIVA && ehPlanoTrialNome(s.plan.nome),
  );
  if (trial?.plan) {
    return {
      maxUnidades: trial.plan.maxUnidades ?? 1,
      temasLiberados: trial.plan.temasLiberados ?? [],
      paletasLiberadas: trial.plan.paletasLiberadas ?? [],
    };
  }

  const planoTrial = await prisma.plan.findFirst({
    where: { nome: "Trial" },
    select: {
      maxUnidades: true,
      temasLiberados: true,
      paletasLiberadas: true,
    },
  });

  return {
    maxUnidades: planoTrial?.maxUnidades ?? 1,
    temasLiberados: planoTrial?.temasLiberados ?? [],
    paletasLiberadas: planoTrial?.paletasLiberadas ?? [],
  };
}

/**
 * Congela unidades além do limite e tema/paleta premium fora do plano base.
 * Não apaga nada — só suspende até o pagamento confirmar.
 */
export async function congelarExtrasAlemDoPlanoBase(
  accountId: string,
): Promise<{ unidades: number; temas: number; paletas: number }> {
  const plano = await resolverPlanoBaseParaCongelar(accountId);
  const temasOk = new Set(plano.temasLiberados);
  const paletasOk = new Set(plano.paletasLiberadas);
  // Defaults sempre liberados no trial.
  temasOk.add(DEFAULT_TEMA_SLUG);
  paletasOk.add(DEFAULT_PALETA_SLUG);
  for (const slug of TEMA_SLUGS_ESTETICA) temasOk.add(slug);

  const unidades = await prisma.unidade.findMany({
    where: { accountId, congeladaPorPagamento: false },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  const excedentes = unidades.slice(Math.max(0, plano.maxUnidades));
  if (excedentes.length > 0) {
    await prisma.unidade.updateMany({
      where: { id: { in: excedentes.map((u) => u.id) } },
      data: { congeladaPorPagamento: true, ativa: false },
    });
  }

  const sites = await prisma.tenantSiteConfig.findMany({
    where: { accountId },
    select: {
      unidadeId: true,
      temaSlug: true,
      paletaSlug: true,
      temaCongeladoSlug: true,
      paletaCongeladaSlug: true,
    },
  });

  let temas = 0;
  let paletas = 0;

  for (const site of sites) {
    const data: {
      temaSlug?: string;
      paletaSlug?: string;
      temaCongeladoSlug?: string | null;
      paletaCongeladaSlug?: string | null;
    } = {};

    if (!temasOk.has(site.temaSlug) && !site.temaCongeladoSlug) {
      data.temaCongeladoSlug = site.temaSlug;
      data.temaSlug = DEFAULT_TEMA_SLUG;
      temas += 1;
    }
    if (!paletasOk.has(site.paletaSlug) && !site.paletaCongeladaSlug) {
      data.paletaCongeladaSlug = site.paletaSlug;
      data.paletaSlug = DEFAULT_PALETA_SLUG;
      paletas += 1;
    }

    if (Object.keys(data).length > 0) {
      await prisma.tenantSiteConfig.update({
        where: { unidadeId: site.unidadeId },
        data,
      });
    }
  }

  return { unidades: excedentes.length, temas, paletas };
}

/**
 * Após pagamento acreditado: descongela o que o novo plano cobre.
 */
export async function descongelarExtrasCobertosPeloPlano(
  accountId: string,
  plan: {
    maxUnidades: number;
    temasLiberados: string[];
    paletasLiberadas: string[];
  },
): Promise<void> {
  const temasOk = new Set(plan.temasLiberados);
  const paletasOk = new Set(plan.paletasLiberadas);
  temasOk.add(DEFAULT_TEMA_SLUG);
  paletasOk.add(DEFAULT_PALETA_SLUG);
  for (const slug of TEMA_SLUGS_ESTETICA) temasOk.add(slug);

  const congeladas = await prisma.unidade.findMany({
    where: { accountId, congeladaPorPagamento: true },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: { id: true },
  });

  const ativasNaoCongeladas = await prisma.unidade.count({
    where: { accountId, congeladaPorPagamento: false },
  });

  const vagas = Math.max(0, plan.maxUnidades - ativasNaoCongeladas);
  const aDescongelar = congeladas.slice(0, vagas);
  if (aDescongelar.length > 0) {
    await prisma.unidade.updateMany({
      where: { id: { in: aDescongelar.map((u) => u.id) } },
      data: { congeladaPorPagamento: false, ativa: true },
    });
  }

  const sites = await prisma.tenantSiteConfig.findMany({
    where: {
      accountId,
      OR: [
        { temaCongeladoSlug: { not: null } },
        { paletaCongeladaSlug: { not: null } },
      ],
    },
    select: {
      unidadeId: true,
      temaCongeladoSlug: true,
      paletaCongeladaSlug: true,
    },
  });

  for (const site of sites) {
    const data: {
      temaSlug?: string;
      paletaSlug?: string;
      temaCongeladoSlug?: null;
      paletaCongeladaSlug?: null;
    } = {};

    if (
      site.temaCongeladoSlug &&
      temasOk.has(site.temaCongeladoSlug as TemaSlug)
    ) {
      data.temaSlug = site.temaCongeladoSlug;
      data.temaCongeladoSlug = null;
    }
    if (
      site.paletaCongeladaSlug &&
      paletasOk.has(site.paletaCongeladaSlug as PaletaSlug)
    ) {
      data.paletaSlug = site.paletaCongeladaSlug;
      data.paletaCongeladaSlug = null;
    }

    if (Object.keys(data).length > 0) {
      await prisma.tenantSiteConfig.update({
        where: { unidadeId: site.unidadeId },
        data,
      });
    }
  }
}
