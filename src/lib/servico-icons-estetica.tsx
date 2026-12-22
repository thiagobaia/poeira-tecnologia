import {
  Droplets,
  Eye,
  Feather,
  Gem,
  Heart,
  Paintbrush,
  Palette,
  Sparkles,
  Star,
  Sun,
} from "lucide-react";
import type { ReactNode } from "react";

const iconClass = "h-10 w-10";
const lucideProps = {
  className: iconClass,
  strokeWidth: 2,
  "aria-hidden": true as const,
};

export const SERVICO_ICONS_ESTETICA: Array<{
  slug:
    | "sparkles"
    | "paleta"
    | "pincel"
    | "gota"
    | "coracao"
    | "sol"
    | "gema"
    | "olho"
    | "pena"
    | "maquiagem"
    | "estrela";
  label: string;
  svg: ReactNode;
}> = [
  { slug: "sparkles", label: "Brilho", svg: <Sparkles {...lucideProps} /> },
  { slug: "paleta", label: "Paleta", svg: <Palette {...lucideProps} /> },
  { slug: "pincel", label: "Pincel", svg: <Paintbrush {...lucideProps} /> },
  { slug: "gota", label: "Gota", svg: <Droplets {...lucideProps} /> },
  { slug: "coracao", label: "Coração", svg: <Heart {...lucideProps} /> },
  { slug: "sol", label: "Sol", svg: <Sun {...lucideProps} /> },
  { slug: "gema", label: "Gema", svg: <Gem {...lucideProps} /> },
  { slug: "olho", label: "Olho", svg: <Eye {...lucideProps} /> },
  { slug: "pena", label: "Pena", svg: <Feather {...lucideProps} /> },
  { slug: "maquiagem", label: "Maquiagem", svg: <Paintbrush {...lucideProps} /> },
  { slug: "estrela", label: "Estrela", svg: <Star {...lucideProps} /> },
];
