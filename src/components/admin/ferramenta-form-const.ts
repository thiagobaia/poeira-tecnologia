import type { ElementType } from "react";
import type {
  FerramentaBadge,
  FerramentaCategoria,
  FerramentaDownloadItem,
  FerramentaStatus,
} from "@/lib/validations/ferramenta";
import { FileText, Film, Image as ImageIcon, Settings2, Wallet } from "lucide-react";

export type FerramentaFormData = {
  id: string;
  nome: string;
  slug: string;
  inclui?: string[];
  requisitos?: string[];
  descricao: string;
  descricaoCurta: string | null;
  preco: string;
  ativa: boolean;
  destaque: boolean;
  imagemCapa: string | null;
  tags: string[];
  categoria: string;
  videoUrl: string | null;
  documentacao: string | null;
  galeria: string[];
  downloads: FerramentaDownloadItem[];
  statusPublicacao: string;
  badge: string | null;
  linkPublico: string | null;
};

export type AbaId = "geral" | "midia" | "docs" | "downloads" | "preco";

export const FERRAMENTA_ABAS: Array<{
  id: AbaId;
  label: string;
  Icon: ElementType;
}> = [
  { id: "geral", label: "Geral", Icon: Settings2 },
  { id: "midia", label: "Mídia", Icon: ImageIcon },
  { id: "docs", label: "Documentação", Icon: FileText },
  { id: "downloads", label: "Downloads", Icon: Film },
  { id: "preco", label: "Preço & Publicação", Icon: Wallet },
];

export const FERRAMENTA_CAMPO_ABA: Record<string, AbaId> = {
  nome: "geral",
  slug: "geral",
  descricao: "geral",
  descricaoCurta: "geral",
  tags: "geral",
  categoria: "geral",
  linkPublico: "geral",
  imagemCapa: "midia",
  galeria: "midia",
  videoUrl: "midia",
  documentacao: "docs",
  downloads: "downloads",
  preco: "preco",
  badge: "preco",
  statusPublicacao: "preco",
  gratuita: "preco",
};

export function badgeInicial(badge: string | null | undefined): FerramentaBadge {
  if (
    badge === "novo" ||
    badge === "popular" ||
    badge === "destaque" ||
    badge === "em_breve"
  ) {
    return badge;
  }
  return "";
}

export type { FerramentaBadge, FerramentaCategoria, FerramentaStatus };
