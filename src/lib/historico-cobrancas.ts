import {
  AssinaturaEventoTipo,
  PaymentAttemptMotivo,
  PaymentAttemptStatus,
  type MetodoPagamento,
  type Plan,
  type Subscription,
} from "@/generated/prisma/client";
import {
  buscarDetalheCartaoMp,
  mercadopagoConfigurado,
} from "@/lib/mercadopago";
import { prisma } from "@/lib/prisma";

type SubscriptionComPlano = Subscription & { plan: Plan };

export type HistoricoCobrancaAssinatura = {
  kind: "assinatura";
  id: string;
  planNome: string;
  valor: string;
  status: string;
  mpStatus: string | null;
  criadaEm: string;
  mpPaymentId: string | null;
  metodoPagamento: MetodoPagamento | null;
  cardLastFour: string | null;
  cardBrand: string | null;
};

export type HistoricoCobrancaUpgrade = {
  kind: "upgrade";
  id: string;
  titulo: string;
  valor: string;
  status: string;
  mpStatus: string | null;
  criadaEm: string;
  mpPaymentId: string | null;
  metodoPagamento: MetodoPagamento | null;
  cardLastFour: string | null;
  cardBrand: string | null;
};

export type HistoricoCobrancaEvento = {
  kind: "evento";
  id: string;
  tipo: AssinaturaEventoTipo;
  titulo: string;
  criadaEm: string;
};

export type HistoricoCobrancaItem =
  | HistoricoCobrancaAssinatura
  | HistoricoCobrancaUpgrade
  | HistoricoCobrancaEvento;

type DadosUpgradeJson = {
  planoAnteriorNome?: unknown;
  planoNovoNome?: unknown;
};

type DadosEventoJson = {
  planoAnteriorNome?: unknown;
  planoNovoNome?: unknown;
};

function lerNome(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}

function tituloUpgrade(dados: unknown): string {
  const d =
    dados && typeof dados === "object" && !Array.isArray(dados)
      ? (dados as DadosUpgradeJson)
      : {};
  const de = lerNome(d.planoAnteriorNome);
  const para = lerNome(d.planoNovoNome);
  if (de && para) return `Upgrade ${de} → ${para}`;
  if (para) return `Upgrade para ${para}`;
  return "Upgrade";
}

function tituloEvento(
  tipo: AssinaturaEventoTipo,
  dados: unknown,
): string {
  const d =
    dados && typeof dados === "object" && !Array.isArray(dados)
      ? (dados as DadosEventoJson)
      : {};
  const de = lerNome(d.planoAnteriorNome);
  const para = lerNome(d.planoNovoNome);
  if (tipo === AssinaturaEventoTipo.DOWNGRADE_AGENDADO) {
    if (de && para) return `Downgrade agendado: ${de} → ${para}`;
    return "Downgrade agendado";
  }
  if (tipo === AssinaturaEventoTipo.CORTESIA_APLICADA) {
    const mesesRaw =
      dados && typeof dados === "object" && !Array.isArray(dados)
        ? (dados as { meses?: unknown }).meses
        : undefined;
    const meses = typeof mesesRaw === "number" ? mesesRaw : null;
    if (meses === 1) return "Cortesia: 1 mês grátis";
    if (meses && meses > 1) return `Cortesia: ${meses} meses grátis`;
    return "Cortesia de mensalidade";
  }
  if (de && para) return `Downgrade cancelado: ${de} → ${para}`;
  return "Downgrade cancelado";
}

/**
 * Enriquece cobranças sem dados de cartão buscando no MP e persistindo.
 * Limita a 8 lookups para não atrasar o dashboard.
 * Merge: Subscriptions + upgrades acreditados (valor > 0) + AssinaturaEvento.
 */
export async function enriquecerHistoricoCobrancas(
  accountId: string,
  subscriptions: SubscriptionComPlano[],
): Promise<HistoricoCobrancaItem[]> {
  const subscriptionIds = subscriptions.map((s) => s.id);

  const [upgradesRaw, eventosRaw] = await Promise.all([
    subscriptionIds.length === 0
      ? Promise.resolve([])
      : prisma.paymentAttempt.findMany({
          where: {
            subscriptionId: { in: subscriptionIds },
            motivo: {
              in: [PaymentAttemptMotivo.UPGRADE, PaymentAttemptMotivo.PACOTE],
            },
            status: PaymentAttemptStatus.ACREDITADO,
            valor: { gt: 0 },
          },
          orderBy: { criadaEm: "desc" },
          take: 50,
          select: {
            id: true,
            valor: true,
            status: true,
            mpStatus: true,
            criadaEm: true,
            mpPaymentId: true,
            metodoPagamento: true,
            dadosEmJson: true,
            subscription: {
              select: {
                mpCardLastFour: true,
                mpCardBrand: true,
              },
            },
          },
        }),
    prisma.assinaturaEvento.findMany({
      where: { accountId },
      orderBy: { criadaEm: "desc" },
      take: 50,
      select: {
        id: true,
        tipo: true,
        criadaEm: true,
        dadosEmJson: true,
      },
    }),
  ]);

  const podeBuscarMp = mercadopagoConfigurado();
  let lookupsRestantes = 8;

  const items: HistoricoCobrancaItem[] = [];

  for (const s of subscriptions) {
    let cardLastFour = s.mpCardLastFour;
    let cardBrand = s.mpCardBrand;

    if (
      podeBuscarMp &&
      s.mpPaymentId &&
      lookupsRestantes > 0 &&
      (!cardLastFour || !cardBrand)
    ) {
      lookupsRestantes -= 1;
      const det = await buscarDetalheCartaoMp(s.mpPaymentId);
      if (det) {
        cardLastFour = cardLastFour ?? det.lastFour;
        cardBrand = cardBrand ?? det.brand;
        if (
          (det.lastFour && !s.mpCardLastFour) ||
          (det.brand && !s.mpCardBrand)
        ) {
          try {
            await prisma.subscription.update({
              where: { id: s.id },
              data: {
                ...(det.lastFour && !s.mpCardLastFour
                  ? { mpCardLastFour: det.lastFour }
                  : {}),
                ...(det.brand && !s.mpCardBrand
                  ? { mpCardBrand: det.brand }
                  : {}),
              },
            });
          } catch {
            // não bloqueia o dashboard se o update falhar
          }
        }
      }
    }

    items.push({
      kind: "assinatura",
      id: s.id,
      planNome: s.plan.nome,
      valor: s.precoPagoNoMomento.toString(),
      status: s.status,
      mpStatus: s.mpStatus,
      criadaEm: s.criadaEm.toISOString(),
      mpPaymentId: s.mpPaymentId,
      metodoPagamento: s.metodoPagamento,
      cardLastFour,
      cardBrand,
    });
  }

  for (const u of upgradesRaw) {
    items.push({
      kind: "upgrade",
      id: u.id,
      titulo: tituloUpgrade(u.dadosEmJson),
      valor: u.valor.toString(),
      status: u.status,
      mpStatus: u.mpStatus,
      criadaEm: u.criadaEm.toISOString(),
      mpPaymentId: u.mpPaymentId,
      metodoPagamento: u.metodoPagamento,
      cardLastFour: u.subscription.mpCardLastFour,
      cardBrand: u.subscription.mpCardBrand,
    });
  }

  for (const ev of eventosRaw) {
    items.push({
      kind: "evento",
      id: ev.id,
      tipo: ev.tipo,
      titulo: tituloEvento(ev.tipo, ev.dadosEmJson),
      criadaEm: ev.criadaEm.toISOString(),
    });
  }

  items.sort(
    (a, b) => new Date(b.criadaEm).getTime() - new Date(a.criadaEm).getTime(),
  );

  return items;
}
