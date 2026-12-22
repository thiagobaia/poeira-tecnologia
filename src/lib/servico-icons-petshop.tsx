import {
  Bone,
  Brush,
  Cat,
  Circle,
  Dog,
  Heart,
  PawPrint,
  Scissors,
  ShowerHead,
  Syringe,
} from "lucide-react";
import type { ReactNode } from "react";

const iconClass = "h-10 w-10";
const lucideIconProps = {
  className: iconClass,
  strokeWidth: 2,
  "aria-hidden": true as const,
};

function BowlIcon({ className = iconClass }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 14c0-2 2-4 8-4s8 2 8 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path d="M7 12.5c.8-1.5 2.4-2.5 5-2.5s4.2 1 5 2.5" />
    </svg>
  );
}

export const SERVICO_ICONS_PETSHOP: Array<{
  slug:
    | "pata"
    | "osso"
    | "banho"
    | "tosa"
    | "coleira"
    | "racao"
    | "vacina"
    | "cuidado"
    | "cachorro"
    | "gato"
    | "escova";
  label: string;
  svg: ReactNode;
}> = [
  { slug: "pata", label: "Pata", svg: <PawPrint {...lucideIconProps} /> },
  { slug: "osso", label: "Osso", svg: <Bone {...lucideIconProps} /> },
  { slug: "banho", label: "Banho", svg: <ShowerHead {...lucideIconProps} /> },
  { slug: "tosa", label: "Tosa", svg: <Scissors {...lucideIconProps} /> },
  { slug: "coleira", label: "Coleira", svg: <Circle {...lucideIconProps} /> },
  { slug: "racao", label: "Ração", svg: <BowlIcon /> },
  { slug: "vacina", label: "Vacina", svg: <Syringe {...lucideIconProps} /> },
  { slug: "cuidado", label: "Cuidado", svg: <Heart {...lucideIconProps} /> },
  { slug: "cachorro", label: "Cachorro", svg: <Dog {...lucideIconProps} /> },
  { slug: "gato", label: "Gato", svg: <Cat {...lucideIconProps} /> },
  { slug: "escova", label: "Escova", svg: <Brush {...lucideIconProps} /> },
];

export function petshopIconSvg(slug: string): ReactNode | null {
  return SERVICO_ICONS_PETSHOP.find((icon) => icon.slug === slug)?.svg ?? null;
}
