import { isSubSegmentoEstetica } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";

export type CopyOnepageEstetica = {
  heroSubtitle: string;
  servicosTitulo: string;
  servicosSubtitulo: string;
  servicosVazio: string;
  equipeTitulo: string;
  equipeSubtitulo: string;
  equipeVazio: string;
  avaliacoesTitulo: string;
  avaliacoesVazio: string;
  localizacaoTitulo: string;
  localizacaoSubtitulo: string;
  pacotesTitulo: string;
  pacotesSubtitulo: string;
  contatoWhatsapp: string;
  instagramCta: string;
  footer: string;
};

function artigoNegocioEstetica(negocio: string): "nosso" | "nossa" {
  return negocio === "clínica" ? "nossa" : "nosso";
}

function pluralNegocioEstetica(negocio: string): string {
  if (negocio === "salão") return "salões";
  if (negocio === "clínica") return "clínicas";
  return `${negocio}s`;
}

export function copyOnepageEstetica(
  nicho: string | null | undefined,
  subSegmento?: string | null,
): CopyOnepageEstetica {
  const v = vocabDe(nicho, subSegmento);
  const negocio = v.negocio;

  return {
    heroSubtitle: v.fraseManifestoPadrao,
    servicosTitulo: `Nossos ${v.servicos.toLowerCase()}`,
    servicosSubtitulo: "Conheça nossos procedimentos e serviços",
    servicosVazio: `Em breve, novos ${v.servicos.toLowerCase()} por aqui.`,
    equipeTitulo: v.nossosProfissionais,
    equipeSubtitulo: "Profissionais especializadas",
    equipeVazio: "Nossa equipe aparece aqui assim que for cadastrada.",
    avaliacoesTitulo: "O que nossas clientes dizem",
    avaliacoesVazio: "As avaliações das clientes aparecem aqui.",
    localizacaoTitulo: `Encontre ${artigoNegocioEstetica(negocio)} ${negocio}`,
    localizacaoSubtitulo: `Visite ${artigoNegocioEstetica(negocio)} ${negocio} e viva a experiência de perto.`,
    pacotesTitulo: "Pacotes e sessões",
    pacotesSubtitulo: "Tratamentos pensados para o seu ritmo",
    contatoWhatsapp: `Olá! Vi o site de vocês e gostaria de agendar um horário ${v.negocioPrep}.`,
    instagramCta: "Siga no Instagram",
    footer: `Sistema de gestão para ${pluralNegocioEstetica(negocio)}`,
  };
}

export function heroSubtitleEstetica(
  fraseManifesto: string | null | undefined,
  nicho: string | null | undefined,
  subSegmento?: string | null,
): string {
  const personalizado = fraseManifesto?.trim();
  if (personalizado) return personalizado;
  return copyOnepageEstetica(nicho, subSegmento).heroSubtitle;
}

export function mensagemWhatsappPublica(
  nomeNegocio: string,
  nicho?: string | null,
  subSegmento?: string | null,
): string {
  if (nicho === "ESTETICA") {
    return copyOnepageEstetica(nicho, subSegmento).contatoWhatsapp;
  }
  if (nicho === "PETSHOP") {
    return `Olá! Vi o site de vocês e gostaria de mais informações sobre o ${nomeNegocio}.`;
  }
  return `Olá! Vi o site de vocês e gostaria de mais informações sobre a ${nomeNegocio}.`;
}

export function agrupaServicosEstetica<T extends { categoria: string | null }>(
  servicos: T[],
): Array<{ categoria: string | null; itens: T[] }> {
  if (servicos.length < 8) {
    return [{ categoria: null, itens: servicos }];
  }

  const temCategoria = servicos.some((item) => item.categoria?.trim());
  if (!temCategoria) {
    return [{ categoria: null, itens: servicos }];
  }

  const grupos = new Map<string, T[]>();
  for (const servico of servicos) {
    const chave = servico.categoria?.trim() || "Outros";
    const atual = grupos.get(chave) ?? [];
    atual.push(servico);
    grupos.set(chave, atual);
  }

  return [...grupos.entries()].map(([categoria, itens]) => ({
    categoria,
    itens,
  }));
}

export function isEsteticaComSubSegmento(subSegmento?: string | null) {
  return isSubSegmentoEstetica(subSegmento);
}
