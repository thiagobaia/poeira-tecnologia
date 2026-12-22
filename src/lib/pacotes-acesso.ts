import type { Pacote, Plan } from "@/generated/prisma/client";
import type { SubscriptionAcesso } from "@/lib/assinatura-acesso";
import {
  assinaturaParaEstadoCanonico,
  estadoContaCanonico,
} from "@/lib/estado-conta-canonico";
import { prisma } from "@/lib/prisma";
import {
  PALETA_SLUGS,
  temasDoNicho,
  type PaletaSlug,
  type TemaSlug,
} from "@/lib/tenant-site-themes";
import { getUnidadeNichoContext } from "@/lib/unidade-scope";

export type ConteudoAgregado = {
  temas: Set<string>;
  paletas: Set<string>;
  unidadesExtras: number;
  /** true se há ao menos 1 domínio disponível via pacotes. */
  dominio: boolean;
  /** Soma das quantidades dos pacotes tipo DOMINIO. */
  dominiosExtras: number;
};

export type PacoteComQuantidade = {
  pacote: Pacote;
  quantidade: number;
};

export type ItemComStatus = {
  slug: string;
  premium: boolean;
  liberado: boolean;
  /** Tema/paleta preservado do provisório, aguardando confirmação de pagamento. */
  congelado?: boolean;
};

function parseConteudo(conteudo: unknown): Record<string, unknown> {
  if (conteudo && typeof conteudo === "object" && !Array.isArray(conteudo)) {
    return conteudo as Record<string, unknown>;
  }
  return {};
}

function unidadesDoConteudo(conteudo: Record<string, unknown>): number {
  if (typeof conteudo.unidadesExtras === "number") {
    return conteudo.unidadesExtras;
  }
  if (typeof conteudo.unidadesExtras === "string") {
    const n = Number(conteudo.unidadesExtras);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

/** Unidades extras concedidas por 1× quantidade de um pacote tipo UNIDADES. */
export function unidadesDoConteudoPacote(conteudo: unknown): number {
  const n = unidadesDoConteudo(parseConteudo(conteudo));
  return n > 0 ? n : 1;
}

function conteudoDosPacotes(itens: PacoteComQuantidade[]): ConteudoAgregado {
  const temas = new Set<string>();
  const paletas = new Set<string>();
  let unidadesExtras = 0;
  let dominiosExtras = 0;

  for (const { pacote, quantidade } of itens) {
    const qtd = Math.max(1, quantidade);
    const conteudo = parseConteudo(pacote.conteudo);

    if (Array.isArray(conteudo.temas)) {
      for (const slug of conteudo.temas) {
        if (typeof slug === "string") {
          temas.add(slug);
        }
      }
    }

    if (Array.isArray(conteudo.paletas)) {
      for (const slug of conteudo.paletas) {
        if (typeof slug === "string") {
          paletas.add(slug);
        }
      }
    }

    unidadesExtras += unidadesDoConteudo(conteudo) * qtd;

    if (pacote.tipo === "DOMINIO" || conteudo.liberado === true) {
      dominiosExtras += qtd;
    }
  }

  return {
    temas,
    paletas,
    unidadesExtras,
    dominio: dominiosExtras > 0,
    dominiosExtras,
  };
}

/**
 * Plan cujas capacidades valem enquanto o acesso geral estiver aberto.
 *
 * Fonte da verdade: `estadoContaCanonico(...).temAcessoGeral`.
 * NÃO exige `estado === "ATIVO"` — CANCELADO_COM_ACESSO, TRIAL, PROVISORIO,
 * RECUSADO/AGUARDANDO_* com trial vigente etc. usam o plano canônico
 * (`assinaturaParaEstadoCanonico`, ex.: último pago em cancelado_com_acesso).
 */
export function planVigenteParaCapacidades(
  conta: { status: string; trialExpiraEm: Date | null },
  subscriptions: SubscriptionAcesso[],
  agora: Date = new Date(),
): { temAcessoGeral: boolean; plan: Plan | null } {
  const resultado = estadoContaCanonico(conta, subscriptions, agora);
  if (!resultado.temAcessoGeral) {
    return { temAcessoGeral: false, plan: null };
  }

  const assinatura = assinaturaParaEstadoCanonico(
    resultado.estado,
    subscriptions,
    agora,
  );
  return {
    temAcessoGeral: true,
    plan: (assinatura?.plan as Plan | undefined) ?? null,
  };
}

async function carregarContaESubscriptions(accountId: string) {
  const [account, subscriptions] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      select: { status: true, trialExpiraEm: true },
    }),
    prisma.subscription.findMany({
      where: { accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 50,
    }),
  ]);
  return {
    account,
    subscriptions: subscriptions as SubscriptionAcesso[],
  };
}

/** Plan vigente para limites/temas/domínio enquanto `temAcessoGeral`. */
async function planoDaContaParaAcesso(accountId: string): Promise<{
  temAcessoGeral: boolean;
  plan: Plan | null;
}> {
  const { account, subscriptions } = await carregarContaESubscriptions(accountId);
  if (!account) return { temAcessoGeral: false, plan: null };
  return planVigenteParaCapacidades(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptions,
  );
}

/** True se a conta ainda pode usar capacidades do plano (unidades, temas, etc.). */
export async function contaTemAcessoGeral(accountId: string): Promise<boolean> {
  const { temAcessoGeral } = await planoDaContaParaAcesso(accountId);
  return temAcessoGeral;
}

/**
 * Pacotes avulsos ativos da conta (AccountPacote). Não inclui recursos do plano.
 * Retorna `{ pacote, quantidade }` — callers que só precisam do Pacote usam `.pacote`.
 */
export async function pacotesDaConta(
  accountId: string,
): Promise<PacoteComQuantidade[]> {
  const accountPacotes = await prisma.accountPacote.findMany({
    where: { accountId, ativo: true, suspensoPorPlano: false },
    include: { pacote: true },
  });

  return accountPacotes
    .filter((ap) => ap.pacote.ativo)
    .map((ap) => ({
      pacote: ap.pacote,
      quantidade: Math.max(1, ap.quantidade),
    }));
}

async function acessoDaConta(accountId: string) {
  const [acessoPlano, pacotes] = await Promise.all([
    planoDaContaParaAcesso(accountId),
    pacotesDaConta(accountId),
  ]);

  const { temAcessoGeral, plan } = acessoPlano;
  const dosPacotes = conteudoDosPacotes(pacotes);
  const temas = new Set<string>([
    ...(plan?.temasLiberados ?? []),
    ...dosPacotes.temas,
  ]);
  const paletas = new Set<string>([
    ...(plan?.paletasLiberadas ?? []),
    ...dosPacotes.paletas,
  ]);

  const dominioDoPlano = Boolean(plan?.temDominioCustom);
  const dominiosExtras = dosPacotes.dominiosExtras;

  return {
    temAcessoGeral,
    plan,
    temas,
    paletas,
    unidadesExtras: dosPacotes.unidadesExtras,
    dominio: dominioDoPlano || dosPacotes.dominio,
    /** Domínios via pacotes (não inclui o +1 do plano). */
    dominiosExtras,
    /** Total disponível: plano (+1 se tem) + pacotes. */
    dominiosDisponiveis: (dominioDoPlano ? 1 : 0) + dominiosExtras,
  };
}

async function nichoDaConta(accountId: string): Promise<string | null> {
  try {
    const { nicho } = await getUnidadeNichoContext(accountId);
    if (nicho) return nicho;
  } catch {
    // headers/cookies indisponíveis fora do request (scripts/testes)
  }

  const unidade = await prisma.unidade.findFirst({
    where: { accountId },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: { nicho: true },
  });
  return unidade?.nicho ?? null;
}

export async function temasDisponiveis(accountId: string): Promise<string[]> {
  const [{ temas }, nicho] = await Promise.all([
    acessoDaConta(accountId),
    nichoDaConta(accountId),
  ]);
  return temasDoNicho(nicho)
    .map((tema) => tema.slug)
    .filter((slug) => temas.has(slug));
}

export async function paletasDisponiveis(accountId: string): Promise<string[]> {
  const { paletas } = await acessoDaConta(accountId);
  return PALETA_SLUGS.filter((slug) => paletas.has(slug));
}

export async function contaTemTema(
  accountId: string,
  slug: string,
): Promise<boolean> {
  const { temas } = await acessoDaConta(accountId);
  return temas.has(slug);
}

export async function contaTemPaleta(
  accountId: string,
  slug: string,
): Promise<boolean> {
  const disponiveis = await paletasDisponiveis(accountId);
  return disponiveis.includes(slug);
}

/** Teto self-service de unidades extras via pacotes (admin MANUAL pode passar). */
export const TETO_UNIDADES_EXTRAS_SELF_SERVICE = 5;

/**
 * Soma unidades extras já vinculadas à conta (ativos e pendentes de pagamento).
 * Usado para o teto self-service — admin MANUAL conta no total e bloqueia compra
 * automática acima de 5, mas pode liberar além do teto pelo painel.
 */
export async function getUnidadesExtrasNaConta(
  accountId: string,
): Promise<number> {
  const accountPacotes = await prisma.accountPacote.findMany({
    where: {
      accountId,
      suspensoPorPlano: false,
      pacote: { ativo: true, tipo: "UNIDADES" },
    },
    include: { pacote: true },
  });

  return accountPacotes.reduce((soma, ap) => {
    const qtd = Math.max(1, ap.quantidade);
    return soma + unidadesDoConteudoPacote(ap.pacote.conteudo) * qtd;
  }, 0);
}

export async function getCapacidadeUnidadesExtras(accountId: string): Promise<{
  usadas: number;
  teto: number;
  disponiveis: number;
}> {
  const usadas = await getUnidadesExtrasNaConta(accountId);
  const teto = TETO_UNIDADES_EXTRAS_SELF_SERVICE;
  return {
    usadas,
    teto,
    disponiveis: Math.max(0, teto - usadas),
  };
}

/**
 * Limite efetivo de unidades: Plan.maxUnidades do plano canônico com
 * `temAcessoGeral` (ATIVO, CANCELADO_COM_ACESSO, TRIAL, etc.) + extras.
 * Sem acesso geral → 0 (criação bloqueada).
 */
export async function getLimiteEAcessoUnidades(accountId: string): Promise<{
  temAcessoGeral: boolean;
  limite: number;
}> {
  const { temAcessoGeral, plan, unidadesExtras } = await acessoDaConta(accountId);
  return {
    temAcessoGeral,
    limite: temAcessoGeral ? (plan?.maxUnidades ?? 1) + unidadesExtras : 0,
  };
}

export async function getLimiteUnidades(accountId: string): Promise<number> {
  const { limite } = await getLimiteEAcessoUnidades(accountId);
  return limite;
}

/** @deprecated Use getLimiteUnidades */
export async function limiteUnidades(accountId: string): Promise<number> {
  return getLimiteUnidades(accountId);
}

/** Ativa pacotes COMPRADOS ainda pendentes de confirmação de pagamento (webhook MP). */
export async function ativarPacotesPendentes(
  accountId: string,
): Promise<number> {
  const result = await prisma.accountPacote.updateMany({
    where: {
      accountId,
      origem: "COMPRADO",
      ativo: false,
      suspensoPorPlano: false,
    },
    data: { ativo: true },
  });
  return result.count;
}

export async function contaTemDominioProprio(
  accountId: string,
): Promise<boolean> {
  const { dominio } = await acessoDaConta(accountId);
  return dominio;
}

/** Domínios extras comprados via pacotes (sem o +1 do plano). */
export async function getDominiosExtras(accountId: string): Promise<number> {
  const { dominiosExtras } = await acessoDaConta(accountId);
  return dominiosExtras;
}

/**
 * Total de domínios disponíveis (plano + pacotes) e slots em uso.
 */
export async function getCapacidadeDominios(accountId: string): Promise<{
  dominiosUsados: number;
  dominiosDisponiveis: number;
  dominiosExtras: number;
  planoIncluiDominio: boolean;
  tetoCompra: number;
  dominiosPlanoUsados: number;
  dominiosPacoteUsados: number;
}> {
  const [{ dominiosExtras, dominiosDisponiveis, plan }, dominiosUsados, porOrigem] =
    await Promise.all([
      acessoDaConta(accountId),
      prisma.dominioCustom.count({
        where: { accountId, dominioStatus: { not: "DESCONECTADO" } },
      }),
      prisma.dominioCustom.groupBy({
        by: ["origem"],
        where: { accountId, dominioStatus: { not: "DESCONECTADO" } },
        _count: { _all: true },
      }),
    ]);

  const planoIncluiDominio = Boolean(plan?.temDominioCustom);
  const tetoCompra = Math.max(0, dominiosDisponiveis - dominiosUsados);

  const dominiosPlanoUsados =
    porOrigem.find((g) => g.origem === "PLANO")?._count._all ?? 0;
  const dominiosPacoteUsados =
    porOrigem.find((g) => g.origem === "PACOTE")?._count._all ?? 0;

  return {
    dominiosUsados,
    dominiosDisponiveis,
    dominiosExtras,
    planoIncluiDominio,
    tetoCompra,
    dominiosPlanoUsados,
    dominiosPacoteUsados,
  };
}

export async function temasComStatus(
  accountId: string,
  nicho?: string | null,
): Promise<ItemComStatus[]> {
  const [{ temas }, congelados, nichoResolvido] = await Promise.all([
    acessoDaConta(accountId),
    prisma.tenantSiteConfig.findMany({
      where: { accountId, temaCongeladoSlug: { not: null } },
      select: { temaCongeladoSlug: true },
    }),
    nicho ? Promise.resolve(nicho) : nichoDaConta(accountId),
  ]);
  const congeladosSet = new Set(
    congelados
      .map((c) => c.temaCongeladoSlug)
      .filter((s): s is string => Boolean(s)),
  );

  return temasDoNicho(nichoResolvido).map((tema) => {
    const slug = tema.slug as TemaSlug;
    const liberado = temas.has(slug);
    const congelado = congeladosSet.has(slug);
    return {
      slug,
      premium: !liberado && !congelado,
      liberado,
      congelado,
    };
  });
}

export async function paletasComStatus(
  accountId: string,
): Promise<ItemComStatus[]> {
  const [{ paletas }, congeladas] = await Promise.all([
    acessoDaConta(accountId),
    prisma.tenantSiteConfig.findMany({
      where: { accountId, paletaCongeladaSlug: { not: null } },
      select: { paletaCongeladaSlug: true },
    }),
  ]);
  const congeladosSet = new Set(
    congeladas
      .map((c) => c.paletaCongeladaSlug)
      .filter((s): s is string => Boolean(s)),
  );

  return PALETA_SLUGS.map((slug: PaletaSlug) => {
    const liberado = paletas.has(slug);
    const congelado = congeladosSet.has(slug);
    return {
      slug,
      premium: !liberado && !congelado,
      liberado,
      congelado,
    };
  });
}

/** True se o plano cobre integralmente o conteúdo do pacote (TEMAS/PALETAS). */
export function planoCobrePacote(
  pacote: Pacote,
  plan: Pick<Plan, "temasLiberados" | "paletasLiberadas" | "temDominioCustom"> | null,
): boolean {
  if (!plan) return false;

  const conteudo = parseConteudo(pacote.conteudo);

  if (pacote.tipo === "TEMAS") {
    const temas = Array.isArray(conteudo.temas)
      ? conteudo.temas.filter((s): s is string => typeof s === "string")
      : [];
    if (temas.length === 0) return false;
    return temas.every((slug) => plan.temasLiberados.includes(slug));
  }

  if (pacote.tipo === "PALETAS") {
    const paletas = Array.isArray(conteudo.paletas)
      ? conteudo.paletas.filter((s): s is string => typeof s === "string")
      : [];
    if (paletas.length === 0) return false;
    return paletas.every((slug) => plan.paletasLiberadas.includes(slug));
  }

  // UNIDADES sempre comprável; DOMINIO usa teto, não "incluso".
  return false;
}
