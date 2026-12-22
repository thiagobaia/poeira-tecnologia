import type { SubSegmentoEsteticaValue } from "@/lib/nicho";
import type { SegmentAssets } from "@/lib/segment-assets";

const ICONS_ESTETICA = [
  { slug: "sparkles", label: "Brilho" },
  { slug: "paleta", label: "Paleta" },
  { slug: "tesoura", label: "Tesoura" },
  { slug: "pincel", label: "Pincel" },
  { slug: "gota", label: "Gota" },
  { slug: "coracao", label: "Coração" },
  { slug: "sol", label: "Sol" },
  { slug: "gema", label: "Gema" },
  { slug: "olho", label: "Olho" },
  { slug: "pena", label: "Pena" },
  { slug: "maquiagem", label: "Maquiagem" },
  { slug: "estrela", label: "Estrela" },
];

const ESTETICA_BASE: Omit<SegmentAssets, "specialties" | "serviceCategories"> = {
  serviceIcons: ICONS_ESTETICA,
  placeholders: {
    serviceName: "Ex: Limpeza de pele",
    serviceDesc: "Ex: Limpeza profunda com extração e máscara",
    professionalName: "Ex: Maria Silva",
    clientName: "Ex: Ana Oliveira",
    clientPhone: "(11) 99999-9999",
  },
  labels: {
    client: "Cliente",
    clients: "Clientes",
    professional: "Profissional",
    professionals: "Profissionais",
    team: "Equipe",
    appointment: "Atendimento",
    appointments: "Atendimentos",
    schedule: "Agenda",
  },
};

const SPECIALTIES_BY_SUB: Record<SubSegmentoEsteticaValue, string[]> = {
  SALAO_BELEZA: [
    "Cabeleireira",
    "Manicure",
    "Maquiadora",
    "Designer de sobrancelha",
  ],
  ESTETICA_CORPORAL_FACIAL: [
    "Esteticista",
    "Massoterapeuta",
    "Terapeuta capilar",
  ],
  NAIL_DESIGNER: ["Nail designer", "Manicure"],
  MAQUIADORA: ["Maquiadora"],
  SOBRANCELHA_CILIOS: ["Designer de sobrancelha", "Lash designer"],
};

const CATEGORIES_BY_SUB: Record<SubSegmentoEsteticaValue, string[]> = {
  SALAO_BELEZA: ["Cabelo", "Unhas", "Sobrancelha", "Maquiagem", "Combo"],
  ESTETICA_CORPORAL_FACIAL: ["Facial", "Corporal", "Combo"],
  NAIL_DESIGNER: ["Unhas", "Combo"],
  MAQUIADORA: ["Maquiagem", "Combo"],
  SOBRANCELHA_CILIOS: ["Sobrancelha", "Cílios", "Combo"],
};

export const ESTETICA_DEFAULT_SPECIALTIES = [
  "Esteticista",
  "Cabeleireira",
  "Nail designer",
  "Maquiadora",
  "Designer de sobrancelha",
];

export function assetsEstetica(
  subSegmento?: string | null,
): SegmentAssets {
  const specialties =
    subSegmento && subSegmento in SPECIALTIES_BY_SUB
      ? SPECIALTIES_BY_SUB[subSegmento as SubSegmentoEsteticaValue]
      : ESTETICA_DEFAULT_SPECIALTIES;
  const serviceCategories =
    subSegmento && subSegmento in CATEGORIES_BY_SUB
      ? CATEGORIES_BY_SUB[subSegmento as SubSegmentoEsteticaValue]
      : ["Cabelo", "Facial", "Unhas", "Maquiagem", "Combo"];

  return {
    ...ESTETICA_BASE,
    serviceCategories,
    specialties,
  };
}
