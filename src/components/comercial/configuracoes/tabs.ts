import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Info,
  Palette,
  ShieldCheck,
  UserRound,
} from "lucide-react";

export const CONFIG_TABS = [
  "perfil",
  "seguranca",
  "notificacoes",
  "aparencia",
  "sobre",
] as const;

export type ConfigTab = (typeof CONFIG_TABS)[number];

export function isConfigTab(value: unknown): value is ConfigTab {
  return (
    typeof value === "string" &&
    (CONFIG_TABS as readonly string[]).includes(value)
  );
}

export type ConfigTabMeta = {
  id: ConfigTab;
  label: string;
  descricao: string;
  Icon: LucideIcon;
};

export const CONFIG_TAB_META: Record<ConfigTab, ConfigTabMeta> = {
  perfil: {
    id: "perfil",
    label: "Perfil",
    descricao: "Foto, nome, e-mail e localização.",
    Icon: UserRound,
  },
  seguranca: {
    id: "seguranca",
    label: "Segurança",
    descricao: "Senha, sessões e autenticação.",
    Icon: ShieldCheck,
  },
  notificacoes: {
    id: "notificacoes",
    label: "Notificações",
    descricao: "O que você recebe por e-mail.",
    Icon: Bell,
  },
  aparencia: {
    id: "aparencia",
    label: "Aparência",
    descricao: "Tema, idioma e densidade.",
    Icon: Palette,
  },
  sobre: {
    id: "sobre",
    label: "Sobre",
    descricao: "Versão, ambiente e informações legais.",
    Icon: Info,
  },
};

export const CONFIG_TABS_ORDER: ConfigTabMeta[] = CONFIG_TABS.map(
  (id) => CONFIG_TAB_META[id],
);
