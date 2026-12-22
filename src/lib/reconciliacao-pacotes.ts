import type { Pacote, Plan, TipoPacote } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type PacoteResumoItem = {
  accountPacoteId: string;
  pacoteId: string;
  nome: string;
  tipo: TipoPacote;
  preco: number;
};

export type ResumoReconciliacao = {
  suspensos: PacoteResumoItem[];
  mantidos: PacoteResumoItem[];
};

export type CandidatoReativacao = PacoteResumoItem;

type OfertaPacote = {
  temas: string[];
  paletas: string[];
  unidadesExtras: number;
  dominio: boolean;
};

type LiberacaoPlano = {
  temas: Set<string>;
  paletas: Set<string>;
  maxUnidades: number;
  temDominioCustom: boolean;
};

function parseConteudo(conteudo: unknown): Record<string, unknown> {
  if (conteudo && typeof conteudo === "object" && !Array.isArray(conteudo)) {
    return conteudo as Record<string, unknown>;
  }
  return {};
}

function ofertaDoPacote(pacote: Pacote): OfertaPacote {
  const conteudo = parseConteudo(pacote.conteudo);
  const temas: string[] = [];
  const paletas: string[] = [];

  if (Array.isArray(conteudo.temas)) {
    for (const slug of conteudo.temas) {
      if (typeof slug === "string") temas.push(slug);
    }
  }

  if (Array.isArray(conteudo.paletas)) {
    for (const slug of conteudo.paletas) {
      if (typeof slug === "string") paletas.push(slug);
    }
  }

  let unidadesExtras = 0;
  if (typeof conteudo.unidadesExtras === "number") {
    unidadesExtras = conteudo.unidadesExtras;
  } else if (typeof conteudo.unidadesExtras === "string") {
    const n = Number(conteudo.unidadesExtras);
    if (Number.isFinite(n)) unidadesExtras = n;
  }

  const dominio = pacote.tipo === "DOMINIO" || conteudo.liberado === true;

  return { temas, paletas, unidadesExtras, dominio };
}

function liberacaoDoPlano(plan: Plan): LiberacaoPlano {
  return {
    temas: new Set(plan.temasLiberados),
    paletas: new Set(plan.paletasLiberadas),
    maxUnidades: plan.maxUnidades,
    temDominioCustom: plan.temDominioCustom,
  };
}

/**
 * True se tudo que o pacote oferece já está incluso no plano.
 * Unidades extras são aditivas: consideradas inclusas quando o plano sozinho
 * já cobre a capacidade absoluta pretendida (base 1 + extras).
 */
export function pacoteInclusoNoPlano(pacote: Pacote, plan: Plan): boolean {
  const oferta = ofertaDoPacote(pacote);
  const plano = liberacaoDoPlano(plan);

  const ofereceAlgo =
    oferta.temas.length > 0 ||
    oferta.paletas.length > 0 ||
    oferta.unidadesExtras > 0 ||
    oferta.dominio;

  if (!ofereceAlgo) {
    return true;
  }

  if (oferta.temas.length > 0) {
    if (!oferta.temas.every((slug) => plano.temas.has(slug))) {
      return false;
    }
  }

  if (oferta.paletas.length > 0) {
    if (!oferta.paletas.every((slug) => plano.paletas.has(slug))) {
      return false;
    }
  }

  if (oferta.dominio && !plano.temDominioCustom) {
    return false;
  }

  if (oferta.unidadesExtras > 0) {
    // Pacote +N em cima da base padrão (1). Se o plano já libera >= 1+N, o +N ficou incluso.
    if (plano.maxUnidades < 1 + oferta.unidadesExtras) {
      return false;
    }
  }

  return true;
}

function toResumo(
  accountPacoteId: string,
  pacote: Pacote,
): PacoteResumoItem {
  return {
    accountPacoteId,
    pacoteId: pacote.id,
    nome: pacote.nome,
    tipo: pacote.tipo,
    preco: Number(pacote.preco),
  };
}

/**
 * Ao trocar o plano: suspende pacotes ativos cujo conteúdo já está no novo plano.
 * Não altera cobrança MercadoPago — só estado lógico no banco.
 */
export async function reconciliarPacotes(
  accountId: string,
  novoPlanId: string,
): Promise<ResumoReconciliacao> {
  const plano = await prisma.plan.findUnique({ where: { id: novoPlanId } });
  if (!plano) {
    throw new Error("Plano não encontrado.");
  }

  const ativos = await prisma.accountPacote.findMany({
    where: { accountId, ativo: true },
    include: { pacote: true },
  });

  const suspensos: PacoteResumoItem[] = [];
  const mantidos: PacoteResumoItem[] = [];
  const idsSuspender: string[] = [];

  for (const ap of ativos) {
    const resumo = toResumo(ap.id, ap.pacote);
    if (pacoteInclusoNoPlano(ap.pacote, plano)) {
      idsSuspender.push(ap.id);
      suspensos.push(resumo);
    } else {
      mantidos.push(resumo);
    }
  }

  if (idsSuspender.length > 0) {
    await prisma.accountPacote.updateMany({
      where: { id: { in: idsSuspender } },
      data: { ativo: false, suspensoPorPlano: true },
    });
  }

  return { suspensos, mantidos };
}

/**
 * Ao trocar para um plano que NÃO cobre mais um pacote suspensoPorPlano,
 * retorna candidatos a reativação (UI decide: reativar pagando ou perder acesso).
 * Não aplica a decisão — só detecta.
 */
export async function reavaliarPacotesSuspensos(
  accountId: string,
  novoPlanId: string,
): Promise<CandidatoReativacao[]> {
  const plano = await prisma.plan.findUnique({ where: { id: novoPlanId } });
  if (!plano) {
    throw new Error("Plano não encontrado.");
  }

  const suspensos = await prisma.accountPacote.findMany({
    where: {
      accountId,
      ativo: false,
      suspensoPorPlano: true,
    },
    include: { pacote: true },
  });

  const candidatos: CandidatoReativacao[] = [];

  for (const ap of suspensos) {
    if (!pacoteInclusoNoPlano(ap.pacote, plano)) {
      candidatos.push(toResumo(ap.id, ap.pacote));
    }
  }

  return candidatos;
}

/**
 * Na renovação acreditada:
 * - desativa pacotes com cancelamentoAgendadoEm (total);
 * - reduz quantidade nos cancelamentos parciais (quantidadeCancelamentoAgendada).
 * Acesso encerra / reduz; valor já refletia a próxima cobrança.
 */
export async function efetivarCancelamentosPacotesNaRenovacao(
  accountId: string,
): Promise<{ desativados: PacoteResumoItem[]; reduzidos: PacoteResumoItem[] }> {
  const [totais, parciais] = await Promise.all([
    prisma.accountPacote.findMany({
      where: {
        accountId,
        ativo: true,
        cancelamentoAgendadoEm: { not: null },
      },
      include: { pacote: true },
    }),
    prisma.accountPacote.findMany({
      where: {
        accountId,
        ativo: true,
        cancelamentoAgendadoEm: null,
        quantidadeCancelamentoAgendada: { not: null, gt: 0 },
      },
      include: { pacote: true },
    }),
  ]);

  const desativados: PacoteResumoItem[] = [];
  const reduzidos: PacoteResumoItem[] = [];

  if (totais.length > 0) {
    const ids = totais.map((ap) => ap.id);
    await prisma.accountPacote.updateMany({
      where: { id: { in: ids } },
      data: {
        ativo: false,
        quantidadeCancelamentoAgendada: null,
      },
    });
    for (const ap of totais) desativados.push(toResumo(ap.id, ap.pacote));
  }

  for (const ap of parciais) {
    const qtdAtual = Math.max(1, ap.quantidade);
    const qtdCancelar = Math.max(0, ap.quantidadeCancelamentoAgendada ?? 0);
    const restante = Math.max(0, qtdAtual - qtdCancelar);

    if (restante <= 0) {
      await prisma.accountPacote.update({
        where: { id: ap.id },
        data: {
          ativo: false,
          cancelamentoAgendadoEm: ap.cancelamentoAgendadoEm ?? new Date(),
          quantidadeCancelamentoAgendada: null,
        },
      });
      desativados.push(toResumo(ap.id, ap.pacote));
      continue;
    }

    await prisma.accountPacote.update({
      where: { id: ap.id },
      data: {
        quantidade: restante,
        quantidadeCancelamentoAgendada: null,
      },
    });
    reduzidos.push(toResumo(ap.id, ap.pacote));
  }

  if (desativados.length > 0 || reduzidos.length > 0) {
    console.log("[reconciliacao-pacotes] cancelamentos efetivados na renovação", {
      accountId,
      desativados: desativados.map((d) => d.nome),
      reduzidos: reduzidos.map((d) => d.nome),
    });
  }

  return { desativados, reduzidos };
}

/**
 * Lista recursos do plano superior que o inferior não cobre.
 * Mesmos eixos de limite usados em reconciliarPacotes / congelarExtras.
 */
export {
  listarRecursosCongeladosNoDowngrade,
  type PlanoLimitesDowngrade,
} from "@/lib/impacto-downgrade";
