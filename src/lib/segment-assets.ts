/**
 * Assets dinâmicos por segmento (Parte 3 do brief de reestruturação).
 *
 * Centraliza:
 * - Ícones sugeridos pro formulário de serviço
 * - Especialidades usadas no formulário de profissional
 * - Placeholders de campos de formulário
 * - Labels de UI (Cliente vs Tutor, Equipe, etc)
 *
 * Barbearia continua com os valores originais (nada quebra). Petshop e sub-segmentos
 * recebem conteúdo dedicado.
 */

import type { NichoValue, SubSegmentoPetshopValue } from "@/lib/nicho";
import { isSubSegmentoPetshop } from "@/lib/nicho";
import { assetsEstetica } from "@/lib/segment-assets-estetica";
import { Bath, Scissors, Sparkles, type LucideIcon,
  DoorOpen,
  PawPrint,
} from "lucide-react";

export type ServiceIconRef = {
  /** Slug persistido no banco (ver `servico-icons.tsx`). */
  slug: string;
  label: string;
};

export type SegmentPlaceholders = {
  serviceName: string;
  serviceDesc: string;
  professionalName: string;
  clientName: string;
  clientPhone: string;
};

export type SegmentLabels = {
  client: string;
  clients: string;
  professional: string;
  professionals: string;
  team: string;
  appointment: string;
  appointments: string;
  schedule: string;
};

export type SegmentAssets = {
  /** Slugs a mostrar (na ordem) no seletor de ícone do formulário de serviço. */
  serviceIcons: ServiceIconRef[];
  /** Categorias rápidas no formulário de serviço. */
  serviceCategories: string[];
  /** Lista de especialidades sugeridas pro formulário de profissional. */
  specialties: string[];
  placeholders: SegmentPlaceholders;
  labels: SegmentLabels;
};

const BARBEARIA_ASSETS: SegmentAssets = {
  serviceIcons: [
    { slug: "tesoura", label: "Tesoura" },
    { slug: "navalha", label: "Navalha" },
    { slug: "pente", label: "Pente" },
    { slug: "barba", label: "Barba" },
    { slug: "bigode", label: "Bigode" },
    { slug: "cabelo-masculino", label: "Cabelo" },
    { slug: "spray", label: "Spray" },
    { slug: "espelho", label: "Espelho" },
    { slug: "navalha-reta", label: "Navalha reta" },
    { slug: "chapinha", label: "Chapinha" },
  ],
  serviceCategories: ["Corte", "Barba", "Combo", "Tratamento", "Acabamento"],
  specialties: ["Barbeiro", "Barbeiro/Cabeleireiro", "Cabeleireiro"],
  placeholders: {
    serviceName: "Ex: Corte degradê",
    serviceDesc: "Ex: Corte degradê com acabamento na navalha",
    professionalName: "Ex: João Silva",
    clientName: "Ex: Carlos Oliveira",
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

const PETSHOP_DEFAULT_SPECIALTIES = [
  "Banhista",
  "Tosador",
  "Banhista/Tosador",
  "Dog Walker",
  "Cuidador",
  "Recreador",
];

const PETSHOP_SPECIALTIES_BY_SUB: Record<SubSegmentoPetshopValue, string[]> = {
  BANHO_TOSA: ["Banhista", "Tosador", "Banhista/Tosador"],
  DOG_WALKER: ["Dog Walker"],
  HOTEL_CRECHE: ["Cuidador", "Recreador"],
  TOSADOR_AUTONOMO: ["Tosador"],
};

const PETSHOP_CATEGORIES_BY_SUB: Record<SubSegmentoPetshopValue, string[]> = {
  BANHO_TOSA: ["Banho", "Tosa", "Combo", "Hidratação"],
  DOG_WALKER: ["Passeio", "Combo"],
  HOTEL_CRECHE: ["Hospedagem", "Creche", "Combo"],
  TOSADOR_AUTONOMO: ["Tosa", "Combo", "Hidratação"],
};

const PETSHOP_ASSETS_BASE: Omit<SegmentAssets, "specialties" | "serviceCategories"> = {
  serviceIcons: [
    { slug: "pata", label: "Pata" },
    { slug: "osso", label: "Osso" },
    { slug: "banho", label: "Banho" },
    { slug: "tosa", label: "Tosa" },
    { slug: "coleira", label: "Coleira" },
    { slug: "racao", label: "Ração" },
    { slug: "vacina", label: "Vacina" },
    { slug: "cuidado", label: "Cuidado" },
    { slug: "cachorro", label: "Cachorro" },
    { slug: "gato", label: "Gato" },
    { slug: "escova", label: "Escova" },
  ],
  placeholders: {
    serviceName: "Ex: Banho completo",
    serviceDesc: "Ex: Banho completo com hidratação e perfume",
    professionalName: "Ex: Maria Santos",
    clientName: "Ex: Ana Oliveira",
    clientPhone: "(11) 99999-9999",
  },
  labels: {
    client: "Tutor",
    clients: "Tutores",
    professional: "Profissional",
    professionals: "Profissionais",
    team: "Equipe",
    appointment: "Atendimento",
    appointments: "Atendimentos",
    schedule: "Agenda",
  },
};

/** Retorna os assets efetivos pro segmento + sub-segmento do usuário. */
export function segmentAssets(
  nicho: string | null | undefined,
  subSegmento?: string | null,
): SegmentAssets {
  if (nicho === "ESTETICA") {
    return assetsEstetica(subSegmento);
  }
  if (nicho !== "PETSHOP") {
    return BARBEARIA_ASSETS;
  }

  const specialties = isSubSegmentoPetshop(subSegmento)
    ? PETSHOP_SPECIALTIES_BY_SUB[subSegmento]
    : PETSHOP_DEFAULT_SPECIALTIES;
  const serviceCategories = isSubSegmentoPetshop(subSegmento)
    ? PETSHOP_CATEGORIES_BY_SUB[subSegmento]
    : ["Banho", "Tosa", "Passeio", "Hospedagem", "Combo", "Hidratação"];

  return {
    ...PETSHOP_ASSETS_BASE,
    serviceCategories,
    specialties,
  };
}

/** Compatibilidade tipada com NichoValue. */
export function segmentAssetsFor(
  nicho: NichoValue,
  subSegmento?: string | null,
): SegmentAssets {
  return segmentAssets(nicho, subSegmento);
}

/**
 * Ícone do atendimento por nicho (menu, KPIs): tesoura só na barbearia,
 * banho no pet shop, brilho na estética.
 */
const ICONE_ATENDIMENTO: Record<string, LucideIcon> = {
  BARBEARIA: Scissors,
  PETSHOP: Bath,
  ESTETICA: Sparkles,
};

export function iconeAtendimentoDoNicho(
  nicho?: string | null,
  subSegmento?: string | null,
): LucideIcon {
  // Banheira é só de quem dá banho.
  if (subSegmento === "DOG_WALKER") return PawPrint;
  if (subSegmento === "HOTEL_CRECHE") return DoorOpen;
  return ICONE_ATENDIMENTO[nicho ?? ""] ?? Scissors;
}
