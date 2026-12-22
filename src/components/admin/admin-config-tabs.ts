import type { LucideIcon } from "lucide-react";
import {
  Bot,
  Globe,
  MessageCircle,
  Mail,
  Images,
  Palette,
  SlidersHorizontal,
  UserCircle,
} from "lucide-react";

export const ADMIN_CONFIG_TABS = [
  "geral",
  "galeria",
  "site",
  "emails",
  "aparencia",
  "ia-conversas",
  "agentes",
  "minha-conta",
] as const;

export type AdminConfigTab = (typeof ADMIN_CONFIG_TABS)[number];

export function isAdminConfigTab(value: unknown): value is AdminConfigTab {
  return (
    typeof value === "string" &&
    (ADMIN_CONFIG_TABS as readonly string[]).includes(value)
  );
}

export type AdminConfigTabMeta = {
  id: AdminConfigTab;
  label: string;
  descricao: string;
  Icon: LucideIcon;
};

export const ADMIN_CONFIG_TAB_META: Record<AdminConfigTab, AdminConfigTabMeta> =
  {
    geral: {
      id: "geral",
      label: "Geral",
      descricao: "Trial, cadastros, manutenção e regras de afiliados.",
      Icon: SlidersHorizontal,
    },
    galeria: {
      id: "galeria",
      label: "Galeria",
      descricao: "Fotos padrão da one-page por segmento.",
      Icon: Images,
    },
    site: {
      id: "site",
      label: "Site",
      descricao: "Logos, ícones e fundos da home pública.",
      Icon: Globe,
    },
    emails: {
      id: "emails",
      label: "E-mails",
      descricao: "Liga, desliga e reescreve os e-mails que a plataforma manda pros clientes.",
      Icon: Mail,
    },
    aparencia: {
      id: "aparencia",
      label: "Aparência",
      descricao: "Tema visual do painel admin.",
      Icon: Palette,
    },
    "ia-conversas": {
      id: "ia-conversas",
      label: "IA das conversas",
      descricao: "Quem paga a IA que responde o WhatsApp dos seus clientes: você ou cada negócio.",
      Icon: MessageCircle,
    },
    agentes: {
      id: "agentes",
      label: "Agentes",
      descricao: "Chaves da API para agentes externos, com o que cada um pode fazer.",
      Icon: Bot,
    },
    "minha-conta": {
      id: "minha-conta",
      label: "Minha conta",
      descricao: "Nome, e-mail e senha do administrador logado.",
      Icon: UserCircle,
    },
  };

export const ADMIN_CONFIG_TABS_ORDER: AdminConfigTabMeta[] =
  ADMIN_CONFIG_TABS.map((id) => ADMIN_CONFIG_TAB_META[id]);
