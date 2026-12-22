import { isSubSegmentoEstetica, type SubSegmentoEsteticaValue } from "@/lib/nicho";

export type ServicoPadraoEstetica = {
  nome: string;
  descricao: string;
  categoria: string;
  iconeSlug: string;
  duracaoMinutos: number;
  preco: number;
};

const SERVICOS_SALAO_BELEZA: ServicoPadraoEstetica[] = [
  { nome: "Corte feminino", descricao: "Corte, lavagem e finalização", categoria: "Cabelo", iconeSlug: "tesoura", duracaoMinutos: 45, preco: 80 },
  { nome: "Escova", descricao: "Escova modeladora com secador", categoria: "Cabelo", iconeSlug: "chapinha", duracaoMinutos: 40, preco: 50 },
  { nome: "Progressiva", descricao: "Alisamento e redução de volume", categoria: "Cabelo", iconeSlug: "sparkles", duracaoMinutos: 180, preco: 250 },
  { nome: "Coloração", descricao: "Coloração completa com tonalizante", categoria: "Cabelo", iconeSlug: "paleta", duracaoMinutos: 120, preco: 150 },
  { nome: "Manicure", descricao: "Cutilagem, esmaltação e hidratação", categoria: "Unhas", iconeSlug: "pincel", duracaoMinutos: 40, preco: 40 },
  { nome: "Pedicure", descricao: "Cuidado completo dos pés", categoria: "Unhas", iconeSlug: "gema", duracaoMinutos: 50, preco: 50 },
  { nome: "Design de sobrancelha", descricao: "Design com pinça e henna opcional", categoria: "Sobrancelha", iconeSlug: "olho", duracaoMinutos: 30, preco: 45 },
  { nome: "Maquiagem social", descricao: "Maquiagem para eventos e ocasiões", categoria: "Maquiagem", iconeSlug: "maquiagem", duracaoMinutos: 60, preco: 120 },
];

const SERVICOS_CORPORAL_FACIAL: ServicoPadraoEstetica[] = [
  { nome: "Limpeza de pele", descricao: "Limpeza profunda com extração e máscara", categoria: "Facial", iconeSlug: "gota", duracaoMinutos: 60, preco: 120 },
  { nome: "Peeling", descricao: "Renovação celular com ácido", categoria: "Facial", iconeSlug: "sparkles", duracaoMinutos: 45, preco: 150 },
  { nome: "Drenagem linfática", descricao: "Massagem drenante corporal", categoria: "Corporal", iconeSlug: "gota", duracaoMinutos: 60, preco: 130 },
  { nome: "Massagem relaxante", descricao: "Massagem corporal para alívio de tensão", categoria: "Corporal", iconeSlug: "coracao", duracaoMinutos: 60, preco: 140 },
  { nome: "Hidratação facial", descricao: "Protocolo hidratante com máscara", categoria: "Facial", iconeSlug: "sol", duracaoMinutos: 50, preco: 110 },
  { nome: "Radiofrequência", descricao: "Tratamento de firmeza e contorno", categoria: "Corporal", iconeSlug: "sparkles", duracaoMinutos: 50, preco: 180 },
  { nome: "Depilação a laser", descricao: "Sessão de depilação a laser", categoria: "Corporal", iconeSlug: "sol", duracaoMinutos: 40, preco: 160 },
];

const SERVICOS_NAIL: ServicoPadraoEstetica[] = [
  { nome: "Manicure simples", descricao: "Cutilagem e esmaltação tradicional", categoria: "Unhas", iconeSlug: "pincel", duracaoMinutos: 40, preco: 40 },
  { nome: "Pedicure simples", descricao: "Cuidado e esmaltação dos pés", categoria: "Unhas", iconeSlug: "gema", duracaoMinutos: 50, preco: 50 },
  { nome: "Esmaltação em gel", descricao: "Esmaltação em gel de longa duração", categoria: "Unhas", iconeSlug: "sparkles", duracaoMinutos: 50, preco: 70 },
  { nome: "Alongamento de unhas", descricao: "Alongamento em gel ou fibra", categoria: "Unhas", iconeSlug: "gema", duracaoMinutos: 90, preco: 150 },
  { nome: "Nail art", descricao: "Decoração artística nas unhas", categoria: "Unhas", iconeSlug: "paleta", duracaoMinutos: 30, preco: 40 },
  { nome: "Manutenção de alongamento", descricao: "Manutenção e preenchimento", categoria: "Unhas", iconeSlug: "pincel", duracaoMinutos: 60, preco: 80 },
  { nome: "Spa dos pés", descricao: "Esfoliação, hidratação e massagem", categoria: "Unhas", iconeSlug: "gota", duracaoMinutos: 60, preco: 90 },
];

const SERVICOS_MAQUIADORA: ServicoPadraoEstetica[] = [
  { nome: "Maquiagem social", descricao: "Maquiagem para eventos e festas", categoria: "Maquiagem", iconeSlug: "maquiagem", duracaoMinutos: 60, preco: 150 },
  { nome: "Maquiagem para noivas", descricao: "Produção completa para o grande dia", categoria: "Maquiagem", iconeSlug: "sparkles", duracaoMinutos: 90, preco: 350 },
  { nome: "Maquiagem artística", descricao: "Maquiagem criativa e editorial", categoria: "Maquiagem", iconeSlug: "paleta", duracaoMinutos: 75, preco: 200 },
  { nome: "Maquiagem para ensaio fotográfico", descricao: "Maquiagem pensada para foto e vídeo", categoria: "Maquiagem", iconeSlug: "olho", duracaoMinutos: 60, preco: 180 },
  { nome: "Automaquiagem (aula)", descricao: "Aula individual de automaquiagem", categoria: "Maquiagem", iconeSlug: "pincel", duracaoMinutos: 90, preco: 220 },
  { nome: "Maquiagem para debutante", descricao: "Produção para 15 anos", categoria: "Maquiagem", iconeSlug: "estrela", duracaoMinutos: 75, preco: 220 },
];

const SERVICOS_SOBRANCELHA: ServicoPadraoEstetica[] = [
  { nome: "Design de sobrancelha", descricao: "Design com pinça, henna ou tinta", categoria: "Sobrancelha", iconeSlug: "olho", duracaoMinutos: 30, preco: 45 },
  { nome: "Micropigmentação", descricao: "Preenchimento duradouro das sobrancelhas", categoria: "Sobrancelha", iconeSlug: "pincel", duracaoMinutos: 120, preco: 450 },
  { nome: "Extensão de cílios fio a fio", descricao: "Extensão clássica fio a fio", categoria: "Cílios", iconeSlug: "pena", duracaoMinutos: 90, preco: 180 },
  { nome: "Volume russo", descricao: "Extensão de cílios com volume russo", categoria: "Cílios", iconeSlug: "sparkles", duracaoMinutos: 120, preco: 250 },
  { nome: "Lash lifting", descricao: "Curvatura natural dos cílios", categoria: "Cílios", iconeSlug: "pena", duracaoMinutos: 50, preco: 130 },
  { nome: "Brow lamination", descricao: "Laminagem e alinhamento das sobrancelhas", categoria: "Sobrancelha", iconeSlug: "olho", duracaoMinutos: 50, preco: 140 },
  { nome: "Remoção de micropigmentação", descricao: "Remoção segura de pigmento", categoria: "Sobrancelha", iconeSlug: "gota", duracaoMinutos: 60, preco: 180 },
  { nome: "Manutenção de cílios", descricao: "Manutenção da extensão", categoria: "Cílios", iconeSlug: "pena", duracaoMinutos: 60, preco: 90 },
];

const SERVICOS_POR_SUB: Record<SubSegmentoEsteticaValue, ServicoPadraoEstetica[]> = {
  SALAO_BELEZA: SERVICOS_SALAO_BELEZA,
  ESTETICA_CORPORAL_FACIAL: SERVICOS_CORPORAL_FACIAL,
  NAIL_DESIGNER: SERVICOS_NAIL,
  MAQUIADORA: SERVICOS_MAQUIADORA,
  SOBRANCELHA_CILIOS: SERVICOS_SOBRANCELHA,
};

export function servicosPadraoEstetica(
  subSegmento: string | null | undefined,
): ServicoPadraoEstetica[] {
  if (!isSubSegmentoEstetica(subSegmento)) return [];
  return SERVICOS_POR_SUB[subSegmento];
}

export function dadosServicosPadraoEstetica(
  accountId: string,
  unidadeId: string,
  subSegmento: string | null | undefined,
) {
  return servicosPadraoEstetica(subSegmento).map((servico) => ({
    accountId,
    unidadeId,
    nome: servico.nome,
    descricao: servico.descricao,
    categoria: servico.categoria,
    iconeSlug: servico.iconeSlug,
    duracaoMinutos: servico.duracaoMinutos,
    // Sem preço inventado (como no pet): fora do site até o dono definir.
    preco: 0,
    ativo: false,
  }));
}

export function copyCadastroEstetica(subSegmento?: string | null): {
  titulo: string;
  placeholderNome: string;
  placeholderSubdominio: string;
} {
  switch (subSegmento) {
    case "SALAO_BELEZA":
      return {
        titulo: "Vamos preparar seu salão.",
        placeholderNome: "Salão da Maria",
        placeholderSubdominio: "salao-da-maria",
      };
    case "ESTETICA_CORPORAL_FACIAL":
      return {
        titulo: "Vamos preparar sua clínica.",
        placeholderNome: "Clínica da Maria",
        placeholderSubdominio: "clinica-da-maria",
      };
    case "NAIL_DESIGNER":
      return {
        titulo: "Vamos preparar seu estúdio de unhas.",
        placeholderNome: "Estúdio da Maria",
        placeholderSubdominio: "estudio-da-maria",
      };
    case "MAQUIADORA":
      return {
        titulo: "Vamos preparar seu estúdio de maquiagem.",
        placeholderNome: "Estúdio da Maria",
        placeholderSubdominio: "estudio-da-maria",
      };
    case "SOBRANCELHA_CILIOS":
      return {
        titulo: "Vamos preparar seu estúdio.",
        placeholderNome: "Estúdio da Maria",
        placeholderSubdominio: "estudio-da-maria",
      };
    default:
      return {
        titulo: "Vamos preparar seu estúdio.",
        placeholderNome: "Estúdio da Maria",
        placeholderSubdominio: "estudio-da-maria",
      };
  }
}

export function descricaoPadraoEstetica(
  nome: string,
  subSegmento?: string | null,
): string {
  switch (subSegmento) {
    case "SALAO_BELEZA":
      return `Bem-vinda ao ${nome}. Salão de beleza completo — agende seu horário e venha se cuidar.`;
    case "ESTETICA_CORPORAL_FACIAL":
      return `Bem-vinda ao ${nome}. Estética corporal e facial com cuidado personalizado — agende seu horário.`;
    case "NAIL_DESIGNER":
      return `Bem-vinda ao ${nome}. Unhas feitas com precisão e estilo — agende seu horário.`;
    case "MAQUIADORA":
      return `Bem-vinda ao ${nome}. Maquiagem profissional para o seu momento — agende sua produção.`;
    case "SOBRANCELHA_CILIOS":
      return `Bem-vinda ao ${nome}. Design de sobrancelha e cílios com resultado natural — agende seu horário.`;
    default:
      return `Bem-vinda ao ${nome}. Cuidamos da sua beleza com atenção aos detalhes — agende seu horário.`;
  }
}

export function mostraTaxaRetornoEstetica(subSegmento?: string | null): boolean {
  return (
    subSegmento === "SALAO_BELEZA" ||
    subSegmento === "ESTETICA_CORPORAL_FACIAL" ||
    subSegmento === "SOBRANCELHA_CILIOS"
  );
}

export function mostraPacotesVendidosEstetica(
  subSegmento?: string | null,
): boolean {
  return (
    subSegmento === "ESTETICA_CORPORAL_FACIAL" ||
    subSegmento === "SOBRANCELHA_CILIOS" ||
    subSegmento === "NAIL_DESIGNER"
  );
}

export function mostraSessoesPacoteEstetica(
  subSegmento?: string | null,
): boolean {
  return (
    subSegmento === "ESTETICA_CORPORAL_FACIAL" ||
    subSegmento === "SOBRANCELHA_CILIOS"
  );
}

export function mostraFichaClinicaEstetica(
  subSegmento?: string | null,
): boolean {
  return (
    subSegmento === "ESTETICA_CORPORAL_FACIAL" ||
    subSegmento === "SOBRANCELHA_CILIOS"
  );
}
