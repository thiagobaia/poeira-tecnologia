import { isNichoValue, type NichoValue } from "@/lib/nicho";

export type SegmentoTextos = {
  marqueeItems: string[];
  bannerWords: string[];
  tagline: string;
  mastheadTagline: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  missao: string;
  visao: string;
  ctaAgendar: string;
  heroSubtitle: string;
  heroSubtitleWithName: (nome: string) => string;
  taglineFallback: string;
  captionSuffix: string;
  servicosHeadline: string;
  heroLeadFallback: string;
  craftCollective: string;
  craftServicesDesc: string;
  heritageSubtitle: string;
  prestigeSobreTitle: string;
  streetServicosNav: string;
  iphoneMockServicos: [string, string];
};

const SEGMENTO_TEXTOS: Record<NichoValue, SegmentoTextos> = {
  BARBEARIA: {
    marqueeItems: [
      "CORTE CLÁSSICO",
      "BARBA MODELADA",
      "NAVALHA PRECISA",
      "TRADIÇÃO E ESTILO",
      "QUALIDADE GARANTIDA",
    ],
    bannerWords: ["Corte", "Barba", "Estilo", "Cuidado", "Precisão"],
    tagline: "Tradição • Qualidade • Precisão",
    mastheadTagline: "EXCELÊNCIA EM CORTES • TRADIÇÃO • QUALIDADE",
    onboardingTitle:
      "Cada cliente que passar por aqui vira parte da história da sua barbearia",
    onboardingSubtitle:
      "Nome, telefone e histórico — cada cadastro organiza a agenda, alimenta insights e prepara o relacionamento de longo prazo. Sem caderninho, sem contato perdido.",
    missao:
      "Entregar um atendimento cuidadoso, pontual e com resultado que você sente no espelho.",
    visao:
      "Ser o studio de referência para quem busca estilo com leveza e consistência.",
    ctaAgendar: "Agende seu horário",
    heroSubtitle: "Tradição e excelência em cada atendimento.",
    heroSubtitleWithName: () => "Tradição e excelência em cada atendimento.",
    taglineFallback: "Tradição no corte",
    captionSuffix: "de bairro",
    servicosHeadline: "Escolha o seu próximo look",
    heroLeadFallback:
      "Um studio moderno para quem valoriza corte, conversa e presença.",
    craftCollective: "Um coletivo masculino de serviços premium.",
    craftServicesDesc:
      "Cortes, barba e rituais de cuidado com acabamento impecável.",
    heritageSubtitle: "Tradição e contemporaneidade no mesmo espelho.",
    prestigeSobreTitle: "Tradição, precisão e presença",
    streetServicosNav: "Cortes",
    iphoneMockServicos: ["Corte", "Barba"],
  },
  PETSHOP: {
    marqueeItems: [
      "BANHO COMPLETO",
      "TOSA HIGIÊNICA",
      "TOSA NA TESOURA",
      "HIDRATAÇÃO PET",
      "CUIDADO ANIMAL",
    ],
    bannerWords: ["Banho", "Tosa", "Amor", "Cuidado", "Saúde"],
    tagline: "Carinho • Saúde • Confiança",
    mastheadTagline: "EXCELÊNCIA EM CUIDADO • CARINHO • SAÚDE • CONFIANÇA",
    onboardingTitle:
      "Cada tutor que passar por aqui vira parte da história do seu petshop",
    onboardingSubtitle:
      "Nome, telefone e pets — cada cadastro organiza a agenda, alimenta insights e garante continuidade no cuidado.",
    missao:
      "Cuidar de cada pet com carinho, segurança e atenção aos detalhes que os tutores esperam.",
    visao:
      "Ser referência em cuidado animal na região, com confiança e qualidade em cada atendimento.",
    ctaAgendar: "Agende o banho",
    heroSubtitle:
      "Cuidamos do seu pet com carinho e atenção — agende o banho e venha nos visitar.",
    heroSubtitleWithName: (nome: string) =>
      `Bem-vindo ao ${nome}. Cuidamos do seu pet com carinho e atenção — agende o banho e venha nos visitar.`,
    taglineFallback: "Cuidado de verdade. Pro seu pet.",
    captionSuffix: "cuidado pet",
    servicosHeadline: "Escolha o próximo cuidado",
    heroLeadFallback:
      "Um espaço preparado para quem quer banho, tosa e cuidado com presença.",
    craftCollective: "Um espaço dedicado ao cuidado completo do seu pet.",
    craftServicesDesc:
      "Banho, tosa e rituais de cuidado com atenção aos detalhes.",
    heritageSubtitle: "Cuidado e confiança no mesmo atendimento.",
    prestigeSobreTitle: "Carinho, saúde e confiança",
    streetServicosNav: "Serviços",
    iphoneMockServicos: ["Banho", "Tosa"],
  },
  ACADEMIA: {
    marqueeItems: [
      "MUSCULAÇÃO",
      "FUNCIONAL",
      "PERSONAL TRAINER",
      "RESULTADO REAL",
      "SUPERAÇÃO DIÁRIA",
    ],
    bannerWords: ["Força", "Foco", "Saúde", "Energia", "Treino"],
    tagline: "Foco • Disciplina • Resultado",
    mastheadTagline: "EXCELÊNCIA EM TREINO • FOCO • DISCIPLINA • RESULTADO",
    onboardingTitle:
      "Cada aluno que treinar aqui vira parte da história da sua academia",
    onboardingSubtitle:
      "Nome, objetivo, histórico de treino — cada cadastro alimenta a ficha do aluno, organiza a agenda e mantém o acompanhamento em dia.",
    missao:
      "Oferecer treinos eficientes, ambiente motivador e acompanhamento que gera resultado.",
    visao:
      "Ser a academia de referência na região em resultado e experiência do aluno.",
    ctaAgendar: "Agende uma aula",
    heroSubtitle: "Treinos que transformam — agende sua aula experimental.",
    heroSubtitleWithName: (nome: string) =>
      `Bem-vindo ao ${nome}. Treinos que transformam — agende sua aula experimental.`,
    taglineFallback: "Foco. Disciplina. Resultado.",
    captionSuffix: "resultado real",
    servicosHeadline: "Escolha o próximo treino",
    heroLeadFallback:
      "Um espaço para quem treina com foco, energia e consistência.",
    craftCollective: "Um espaço dedicado a treino, saúde e superação.",
    craftServicesDesc:
      "Musculação, funcional e acompanhamento com resultado real.",
    heritageSubtitle: "Foco e resultado no mesmo treino.",
    prestigeSobreTitle: "Foco, disciplina e resultado",
    streetServicosNav: "Treinos",
    iphoneMockServicos: ["Musculação", "Funcional"],
  },
  ESTETICA: {
    marqueeItems: [
      "LIMPEZA DE PELE",
      "DESIGN DE SOBRANCELHA",
      "MASSAGEM RELAXANTE",
      "CUIDADO PERSONALIZADO",
      "BELEZA NATURAL",
    ],
    bannerWords: ["Beleza", "Cuidado", "Leveza", "Pele", "Estilo"],
    tagline: "Beleza • Cuidado • Bem-estar",
    mastheadTagline: "EXCELÊNCIA EM ESTÉTICA • BELEZA • CUIDADO • BEM-ESTAR",
    onboardingTitle:
      "Cada cliente que passar por aqui vira parte da história do seu estúdio",
    onboardingSubtitle:
      "Nome, preferências, histórico de procedimentos — cada cadastro organiza a agenda, personaliza o atendimento e fideliza.",
    missao:
      "Realçar a beleza natural de cada cliente com técnicas modernas e atendimento acolhedor.",
    visao:
      "Ser referência em estética e bem-estar, com confiança e resultado visível.",
    ctaAgendar: "Agende seu horário",
    heroSubtitle: "Beleza e cuidado em um só lugar",
    heroSubtitleWithName: (nome: string) =>
      `${nome}. Beleza e cuidado em um só lugar.`,
    taglineFallback: "Beleza. Cuidado. Bem-estar.",
    captionSuffix: "bem-estar",
    servicosHeadline: "Escolha o próximo cuidado",
    heroLeadFallback:
      "Um studio para quem busca beleza, leveza e cuidado personalizado.",
    craftCollective: "Um studio dedicado à beleza e ao bem-estar.",
    craftServicesDesc:
      "Limpeza de pele, design e rituais de cuidado com resultado visível.",
    heritageSubtitle: "Beleza e cuidado no mesmo atendimento.",
    prestigeSobreTitle: "Beleza, cuidado e bem-estar",
    streetServicosNav: "Estética",
    iphoneMockServicos: ["Pele", "Sobrancelha"],
  },
};

export function textosDoSegmento(
  nicho: string | null | undefined,
): SegmentoTextos {
  return SEGMENTO_TEXTOS[isNichoValue(nicho) ? nicho : "BARBEARIA"];
}

export function tickerDoSegmento(nicho: string | null | undefined): string {
  return `${textosDoSegmento(nicho).marqueeItems.join(" • ")} • `;
}

export function nichoSegmento(
  nicho: string | null | undefined,
): NichoValue {
  return isNichoValue(nicho) ? nicho : "BARBEARIA";
}
