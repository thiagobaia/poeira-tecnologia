import { adaptarCopyNicho } from "@/lib/nicho-vocabulario";

export type InsightTextoOverlay = {
  rotulo?: string;
  titulo?: string;
  descricao?: string;
};

export function copyInsightNicho(
  nicho: string | null | undefined,
  texto: string,
  subSegmento?: string | null,
): string {
  if (!texto || (nicho !== "PETSHOP" && nicho !== "ESTETICA")) return texto;
  const adaptado = adaptarCopyNicho(texto, nicho, subSegmento);
  if (nicho !== "PETSHOP") return adaptado;
  return adaptado
    .replace(/\bcadeira ocupada\b/gi, "tempo ocupado")
    .replace(/\bmin de cadeira ocupada\b/gi, "min de atendimento");
}

type SlotLike = {
  titulo: string;
  explicacao: string;
  acaoSugerida?: string;
  metrica?: string | null;
};

export function copySlotInsightNicho<T extends SlotLike>(
  slot: T,
  nicho?: string | null,
  subSegmento?: string | null,
): T {
  if (nicho !== "PETSHOP" && nicho !== "ESTETICA") return slot;
  return {
    ...slot,
    titulo: copyInsightNicho(nicho, slot.titulo, subSegmento),
    explicacao: copyInsightNicho(nicho, slot.explicacao, subSegmento),
    acaoSugerida: slot.acaoSugerida
      ? copyInsightNicho(nicho, slot.acaoSugerida, subSegmento)
      : slot.acaoSugerida,
    metrica: slot.metrica
      ? copyInsightNicho(nicho, slot.metrica, subSegmento)
      : slot.metrica,
  };
}

type DormantLike = {
  tipo: string;
  rotulo: string;
  titulo: string;
  descricao: string;
};

const OVERLAY_TUTORES: Record<string, InsightTextoOverlay> = {
  fidelidade: {
    rotulo: "Mais fiel",
    titulo: "Quem mais volta",
    descricao:
      "Com tutores cadastrados e comparecimentos na agenda, o sistema revela quem mantém a frequência e merece atenção especial.",
  },
  risco: {
    descricao:
      "O sistema cruza última visita e padrão de retorno para sinalizar tutores em risco de abandono — antes que virem ex-tutores.",
  },
  ticket: {
    titulo: "Quanto cada tutor gasta em média",
    descricao:
      "Quando a base cresce, o sistema calcula ticket médio por tutor e aponta oportunidades de elevar o valor de cada visita.",
  },
};

const OVERLAY_SERVICOS: Record<string, InsightTextoOverlay> = {
  combo: {
    descricao:
      "Quando tutores combinam serviços na agenda, o sistema sugere pacotes que elevam ticket médio e fidelização.",
  },
};

const OVERLAY_AVALIACOES: Record<string, InsightTextoOverlay> = {
  media: {
    descricao:
      "Com avaliações cadastradas, o sistema calcula a média geral e acompanha a evolução da satisfação dos tutores.",
  },
};

const OVERLAY_PLANOS: Record<string, InsightTextoOverlay> = {
  "mais-assinado": {
    rotulo: "Mais vendido",
    titulo: "Qual pacote lidera",
    descricao:
      "Com pacotes ativos, o sistema revela o pacote com mais tutores vinculados.",
  },
  mrr: {
    rotulo: "Em uso",
    titulo: "Pacotes ativos no mês",
    descricao: "O sistema soma os pacotes em uso — sua recorrência mensal.",
  },
  "a-vencer": {
    rotulo: "Próximos de vencer",
    titulo: "Quem renovar em breve",
    descricao:
      "O sistema monitora sessões restantes e sinaliza pacotes que precisam de atenção.",
  },
};

const OVERLAYS: Record<string, Record<string, InsightTextoOverlay>> = {
  tutores: OVERLAY_TUTORES,
  servicos: OVERLAY_SERVICOS,
  avaliacoes: OVERLAY_AVALIACOES,
  planos: OVERLAY_PLANOS,
};

export function copyInsightsDormantNicho<T extends DormantLike>(
  insights: T[],
  nicho: string | null | undefined,
  modulo: string,
): T[] {
  if (nicho === "ESTETICA") {
    return insights.map((insight) => ({
      ...insight,
      rotulo: copyInsightNicho(nicho, insight.rotulo),
      titulo: copyInsightNicho(nicho, insight.titulo),
      descricao: copyInsightNicho(nicho, insight.descricao),
    }));
  }
  if (nicho !== "PETSHOP") return insights;
  const overlays = OVERLAYS[modulo] ?? {};
  return insights.map((insight) => {
    const overlay = overlays[insight.tipo];
    if (!overlay) {
      return {
        ...insight,
        rotulo: copyInsightNicho(nicho, insight.rotulo),
        titulo: copyInsightNicho(nicho, insight.titulo),
        descricao: copyInsightNicho(nicho, insight.descricao),
      };
    }
    return {
      ...insight,
      rotulo: overlay.rotulo ?? insight.rotulo,
      titulo: overlay.titulo ?? insight.titulo,
      descricao:
        overlay.descricao ?? copyInsightNicho(nicho, insight.descricao),
    };
  });
}
