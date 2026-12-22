import {
  isSubSegmentoEstetica,
  isSubSegmentoPetshop,
  type NichoValue,
  type SubSegmentoPetshopValue,
} from "@/lib/nicho";
import {
  VOCABULARIO_ESTETICA,
  VOCABULARIO_SUB_ESTETICA,
} from "@/lib/nicho-vocabulario-estetica";

export type NichoVocabulario = {
  servico: string;
  servicos: string;
  profissional: string;
  profissionais: string;
  cliente: string;
  clientes: string;
  novoCliente: string;
  agendamento: string;
  atendimento: string;
  menuAgenda: string;
  menuAtendimentos: string;
  nossosProfissionais: string;
  nossosClientes: string;
  ctaAgendar: string;
  ctaAgendarCurto: string;
  negocio: string;
  negocioPossessivo: string;
  negocioPrep: string;
  negocioFechado: string;
  nomeNegocioLabel: string;
  sobrePlaceholder: string;
  fotoNegocioLabel: string;
  fraseManifestoPadrao: string;
  instagramPlaceholder: string;
  facebookPlaceholder: string;
  tiktokPlaceholder: string;
  youtubePlaceholder: string;
  dashboardTitulo: string;
  kpiCard1: string;
  kpiCard3: string;
};

/** Palavras femininas do vocabulário ("Nova hospedagem", não "Novo hospedagem"). */
const SERVICO_FEMININO = new Set(["Hospedagem", "Estadia", "Sessão"]);

/** Rótulo do botão de criar serviço com o gênero certo. */
export function rotuloNovoServico(v: Pick<NichoVocabulario, "servico">): string {
  return `${SERVICO_FEMININO.has(v.servico) ? "Nova" : "Novo"} ${v.servico.toLowerCase()}`;
}

const VOCABULARIO: Record<"BARBEARIA" | "PETSHOP", NichoVocabulario> = {
  BARBEARIA: {
    servico: "Serviço",
    servicos: "Serviços",
    profissional: "Profissional",
    profissionais: "Profissionais",
    cliente: "Cliente",
    clientes: "Clientes",
    novoCliente: "Novo cliente",
    agendamento: "Agendamento",
    atendimento: "Atendimento",
    menuAgenda: "Agenda",
    menuAtendimentos: "Atendimentos",
    nossosProfissionais: "Profissionais",
    nossosClientes: "Nossos clientes",
    ctaAgendar: "Agende seu horário",
    ctaAgendarCurto: "Agendar horário",
    negocio: "barbearia",
    negocioPossessivo: "sua barbearia",
    negocioPrep: "da barbearia",
    negocioFechado: "Barbearia fechada",
    nomeNegocioLabel: "Nome da barbearia",
    sobrePlaceholder: "Descreva sua barbearia",
    fotoNegocioLabel: "Foto da barbearia",
    fraseManifestoPadrao: "Precisão não é detalhe. É tudo.",
    instagramPlaceholder: "@suabarbearia",
    facebookPlaceholder: "facebook.com/suabarbearia",
    tiktokPlaceholder: "@suabarbearia",
    youtubePlaceholder: "youtube.com/@suabarbearia",
    dashboardTitulo: "Barbearia",
    kpiCard1: "Hoje",
    kpiCard3: "Próximo atendimento",
  },
  PETSHOP: {
    servico: "Serviço",
    servicos: "Serviços",
    profissional: "Profissional",
    profissionais: "Profissionais",
    cliente: "Tutor",
    clientes: "Tutores",
    novoCliente: "Novo tutor",
    agendamento: "Agendamento",
    atendimento: "Atendimento",
    menuAgenda: "Agenda",
    menuAtendimentos: "Atendimentos",
    nossosProfissionais: "Nossos profissionais",
    nossosClientes: "Nossos tutores",
    ctaAgendar: "Agende o banho do seu pet",
    ctaAgendarCurto: "Agendar banho",
    negocio: "petshop",
    negocioPossessivo: "seu petshop",
    negocioPrep: "do petshop",
    negocioFechado: "Petshop fechado",
    nomeNegocioLabel: "Nome do petshop",
    sobrePlaceholder: "Descreva seu petshop",
    fotoNegocioLabel: "Foto do petshop",
    fraseManifestoPadrao: "Cuidado de verdade. Pro seu pet.",
    instagramPlaceholder: "@seupetshop",
    facebookPlaceholder: "facebook.com/seupetshop",
    tiktokPlaceholder: "@seupetshop",
    youtubePlaceholder: "youtube.com/@seupetshop",
    dashboardTitulo: "Petshop",
    kpiCard1: "Pets hoje",
    kpiCard3: "Retornos pendentes",
  },
};

type SubSegmentoVocabPatch = Pick<
  NichoVocabulario,
  | "profissional"
  | "profissionais"
  | "servico"
  | "servicos"
  | "cliente"
  | "clientes"
  | "novoCliente"
  | "agendamento"
  | "atendimento"
  | "menuAgenda"
  | "menuAtendimentos"
  | "nossosProfissionais"
  | "ctaAgendar"
  | "ctaAgendarCurto"
  | "dashboardTitulo"
  | "kpiCard1"
  | "kpiCard3"
>;

const VOCABULARIO_SUB_PETSHOP: Record<
  SubSegmentoPetshopValue,
  SubSegmentoVocabPatch
> = {
  BANHO_TOSA: {
    profissional: "Banhista",
    profissionais: "Profissionais",
    servico: "Serviço",
    servicos: "Serviços",
    cliente: "Tutor",
    clientes: "Tutores",
    novoCliente: "Novo tutor",
    agendamento: "Agendamento",
    atendimento: "Atendimento",
    menuAgenda: "Agenda",
    menuAtendimentos: "Atendimentos",
    nossosProfissionais: "Nossos profissionais",
    ctaAgendar: "Agende o banho",
    ctaAgendarCurto: "Agende o banho",
    dashboardTitulo: "Banho & Tosa",
    kpiCard1: "Banhos hoje",
    kpiCard3: "Tosas hoje",
  },
  DOG_WALKER: {
    profissional: "Passeador",
    profissionais: "Profissionais",
    servico: "Passeio",
    servicos: "Passeios",
    cliente: "Tutor",
    clientes: "Tutores",
    novoCliente: "Novo tutor",
    agendamento: "Passeio agendado",
    atendimento: "Passeio",
    menuAgenda: "Agenda",
    menuAtendimentos: "Passeios",
    nossosProfissionais: "Nossos profissionais",
    ctaAgendar: "Agende um passeio",
    ctaAgendarCurto: "Agende um passeio",
    dashboardTitulo: "Dog Walker",
    kpiCard1: "Passeios hoje",
    kpiCard3: "Passeios da semana",
  },
  HOTEL_CRECHE: {
    profissional: "Cuidador",
    profissionais: "Profissionais",
    servico: "Hospedagem",
    servicos: "Hospedagens",
    cliente: "Tutor",
    clientes: "Tutores",
    novoCliente: "Novo tutor",
    agendamento: "Reserva",
    atendimento: "Estadia",
    menuAgenda: "Reservas",
    menuAtendimentos: "Estadias",
    nossosProfissionais: "Nossos profissionais",
    ctaAgendar: "Reserve a estadia",
    ctaAgendarCurto: "Reserve a estadia",
    dashboardTitulo: "Hotel & Creche Pet",
    kpiCard1: "Check-ins hoje",
    kpiCard3: "Check-outs hoje",
  },
  TOSADOR_AUTONOMO: {
    profissional: "Tosador",
    profissionais: "Profissionais",
    servico: "Serviço",
    servicos: "Serviços",
    cliente: "Tutor",
    clientes: "Tutores",
    novoCliente: "Novo tutor",
    agendamento: "Agendamento",
    atendimento: "Atendimento",
    menuAgenda: "Agenda",
    menuAtendimentos: "Atendimentos",
    nossosProfissionais: "Nossos profissionais",
    ctaAgendar: "Agende a tosa",
    ctaAgendarCurto: "Agende a tosa",
    dashboardTitulo: "Tosador",
    kpiCard1: "Tosas hoje",
    kpiCard3: "Retornos pendentes",
  },
};

export function vocab(
  nicho: NichoValue,
  subSegmento?: string | null,
): NichoVocabulario {
  if (nicho === "ESTETICA") {
    const base = VOCABULARIO_ESTETICA;
    if (!isSubSegmentoEstetica(subSegmento)) return base;
    return { ...base, ...VOCABULARIO_SUB_ESTETICA[subSegmento] };
  }
  const base = VOCABULARIO[nicho === "PETSHOP" ? "PETSHOP" : "BARBEARIA"];
  if (nicho !== "PETSHOP" || !isSubSegmentoPetshop(subSegmento)) {
    return base;
  }
  return { ...base, ...VOCABULARIO_SUB_PETSHOP[subSegmento] };
}

export function vocabDe(
  nicho: string | null | undefined,
  subSegmento?: string | null,
): NichoVocabulario {
  if (nicho === "ESTETICA") return vocab("ESTETICA", subSegmento);
  return vocab(nicho === "PETSHOP" ? "PETSHOP" : "BARBEARIA", subSegmento);
}

/** Keep the original copy unless the unit is PETSHOP. */
export function textoPublico(
  nicho: string | null | undefined,
  original: string,
  petshop: string,
): string {
  return nicho === "PETSHOP" ? petshop : original;
}

/** Hero eyebrow on the public one-page: barbearia keeps theme copy; other niches use the segment. */
export function eyebrowPublico(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
  fallback: string,
): string {
  if (nicho === "PETSHOP") {
    return vocabDe(nicho, subSegmento).dashboardTitulo;
  }
  if (nicho === "ACADEMIA") return "Academia";
  if (nicho === "ESTETICA") {
    return vocabDe(nicho, subSegmento).dashboardTitulo;
  }
  return fallback;
}

/** Rewrite barbearia-centric copy when the unit is PETSHOP. */
export function adaptarCopyNicho(
  texto: string,
  nicho: string | null | undefined,
  subSegmento?: string | null,
): string {
  if (!texto || (nicho !== "PETSHOP" && nicho !== "ESTETICA")) return texto;
  const v = vocabDe(nicho, subSegmento);
  return texto
    .replace(/\bsua barbearia\b/gi, v.negocioPossessivo)
    .replace(/\bda barbearia\b/gi, v.negocioPrep)
    .replace(/\bna barbearia\b/gi, `no ${v.negocio}`)
    .replace(/\ba barbearia\b/gi, `o ${v.negocio}`)
    .replace(/\bBarbearia\b/g, v.dashboardTitulo)
    .replace(/\bbarbearia\b/gi, v.negocio)
    .replace(/\bClientes\b/g, v.clientes)
    .replace(/\bCliente\b/g, v.cliente)
    .replace(/\bclientes\b/g, v.clientes.toLowerCase())
    .replace(/\bcliente\b/g, v.cliente.toLowerCase());
}

export function mensagensFuncionamento(
  nicho?: string | null,
  subSegmento?: string | null,
) {
  const v = vocabDe(nicho, subSegmento);
  return {
    fechadoNesteDia: `${v.negocioFechado} neste dia.`,
    foraHorario: `Horário fora do funcionamento ${v.negocioPrep}.`,
    naoFuncionaNesteDia: `${v.dashboardTitulo} não funciona neste dia.`,
    naoFuncionaNoDia: (dia: string) =>
      `${v.dashboardTitulo} não funciona às ${dia}. Não é possível liberar o profissional neste dia.`,
    dentroFuncionamento: (inicio: string, fim: string) =>
      `O horário deve estar dentro do funcionamento ${v.negocioPrep} (${inicio}–${fim}) neste dia.`,
  };
}

export function ocultaProfissionaisSidebar(
  subSegmento?: string | null,
): boolean {
  return subSegmento === "TOSADOR_AUTONOMO";
}

export function isDogWalker(subSegmento?: string | null): boolean {
  return subSegmento === "DOG_WALKER";
}

export function isHotelCreche(subSegmento?: string | null): boolean {
  return subSegmento === "HOTEL_CRECHE";
}
