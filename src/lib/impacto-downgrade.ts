/**
 * Lista o que fica congelado / indisponível ao efetivar um downgrade.
 * Usa a mesma noção de limites do plano que reconciliacao-pacotes /
 * congelar-extras (unidades, temas, paletas, domínio, features).
 * Seguro para Client Components (puro).
 */

import { parsePlanoFeatures } from "@/lib/plan-features";
import { TENANT_PALETAS, TENANT_TEMAS } from "@/lib/tenant-site-themes";

export type PlanoLimitesDowngrade = {
  features: string | string[];
  maxUnidades: number;
  temDominioCustom: boolean;
  temCrmWhatsapp?: boolean;
  temasLiberados: string[];
  paletasLiberadas: string[];
};

function featuresLista(features: string | string[]): string[] {
  if (Array.isArray(features)) {
    return features.map((f) => f.trim()).filter(Boolean);
  }
  return parsePlanoFeatures(features);
}

function nomeTema(slug: string): string {
  return TENANT_TEMAS.find((t) => t.slug === slug)?.nome ?? slug;
}

function nomePaleta(slug: string): string {
  return TENANT_PALETAS.find((p) => p.slug === slug)?.nome ?? slug;
}

/**
 * Recursos do plano atual que o plano inferior não cobre —
 * ficam congelados (não apagados) quando a mudança começar.
 */
export function listarRecursosCongeladosNoDowngrade(
  planoAtual: PlanoLimitesDowngrade,
  planoNovo: PlanoLimitesDowngrade,
): string[] {
  const itens: string[] = [];

  const featuresAtual = featuresLista(planoAtual.features);
  const featuresNovo = new Set(
    featuresLista(planoNovo.features).map((f) => f.toLowerCase()),
  );
  for (const f of featuresAtual) {
    if (!featuresNovo.has(f.toLowerCase())) {
      itens.push(f);
    }
  }

  if (planoAtual.maxUnidades > planoNovo.maxUnidades) {
    itens.push(
      `Unidades além de ${planoNovo.maxUnidades} (hoje o plano permite ${planoAtual.maxUnidades})`,
    );
  }

  if (planoAtual.temDominioCustom && !planoNovo.temDominioCustom) {
    itens.push("Domínio personalizado");
  }

  if (planoAtual.temCrmWhatsapp && !planoNovo.temCrmWhatsapp) {
    itens.push("CRM WhatsApp");
  }

  const temasNovo = new Set(planoNovo.temasLiberados);
  const temasPerdidos = planoAtual.temasLiberados.filter(
    (slug) => !temasNovo.has(slug),
  );
  for (const slug of temasPerdidos) {
    itens.push(`Tema ${nomeTema(slug)}`);
  }

  const paletasNovo = new Set(planoNovo.paletasLiberadas);
  const paletasPerdidas = planoAtual.paletasLiberadas.filter(
    (slug) => !paletasNovo.has(slug),
  );
  for (const slug of paletasPerdidas) {
    itens.push(`Paleta ${nomePaleta(slug)}`);
  }

  return itens;
}

export type RecursoCongeladoApresentacao = {
  titulo: string;
  descricao: string;
};

/**
 * Converte o rótulo técnico da lista de congelamento em título + efeito
 * prático para a UI do checkout de downgrade (só apresentação).
 */
export function apresentarRecursoCongelado(
  item: string,
  opts?: { planoNovoNome?: string },
): RecursoCongeladoApresentacao {
  const planoNovo = opts?.planoNovoNome?.trim() || "novo plano";
  const unidades = item.match(
    /^Unidades além de (\d+)\s*\(hoje o plano permite (\d+)\)/i,
  );
  if (unidades) {
    const limiteNovo = Number(unidades[1]);
    const limiteAtual = Number(unidades[2]);
    const extras = Math.max(0, limiteAtual - limiteNovo);
    const titulo =
      limiteNovo === 1
        ? "Unidades além da 1ª"
        : `Unidades além de ${limiteNovo}`;
    const descricao =
      extras > 0
        ? `Suas outras ${extras} unidade${extras === 1 ? "" : "s"} ficam pausadas. Os dados permanecem, mas ninguém acessa até você voltar ao plano.`
        : "Unidades além do novo limite ficam pausadas. Os dados permanecem, mas ninguém acessa até você voltar ao plano.";
    return { titulo, descricao };
  }

  if (/^dom[ií]nio\s+(personalizado|pr[oó]prio)/i.test(item)) {
    return {
      titulo: "Domínio próprio",
      descricao:
        "Seu domínio personalizado deixa de funcionar. O painel continua acessível pelo endereço padrão da Poeira Tecnologia.",
    };
  }

  if (/^tema\s+/i.test(item)) {
    const nome = item.replace(/^tema\s+/i, "").trim();
    return {
      titulo: nome ? `Tema ${nome}` : "Tema premium",
      descricao: `O visual atual muda para o tema padrão. Você pode escolher outro entre os disponíveis do plano ${planoNovo}.`,
    };
  }

  if (/^paleta\s+/i.test(item)) {
    const nome = item.replace(/^paleta\s+/i, "").trim();
    return {
      titulo: nome ? `Paleta ${nome}` : "Paleta premium",
      descricao: `A paleta atual deixa de estar disponível. Você pode escolher outra entre as liberadas no plano ${planoNovo}.`,
    };
  }

  if (/crm\s*whatsapp/i.test(item)) {
    return {
      titulo: "CRM WhatsApp",
      descricao:
        "O CRM WhatsApp fica pausado. Conversas e histórico permanecem salvos para quando você voltar ao plano.",
    };
  }

  return {
    titulo: item,
    descricao:
      "Este recurso fica pausado no novo plano. Nada é apagado — ao voltar ao plano maior, ele é reativado.",
  };
}
