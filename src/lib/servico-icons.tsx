import { cn } from "@/lib/cn";
import { SERVICO_ICONS_PETSHOP } from "@/lib/servico-icons-petshop";
import { SERVICO_ICONS_ESTETICA } from "@/lib/servico-icons-estetica";
import {
  MirrorRound,
  PenLine,
  Scissors,
  Slice,
  SprayCan,
} from "lucide-react";
import type { ReactNode } from "react";

export type ServicoIconSlug =
  | "tesoura"
  | "navalha"
  | "pente"
  | "barba"
  | "bigode"
  | "cabelo-masculino"
  | "spray"
  | "espelho"
  | "navalha-reta"
  | "chapinha"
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
  | "escova"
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

export type ServicoIconDef = {
  slug: ServicoIconSlug;
  label: string;
  svg: ReactNode;
};

const iconClass = "h-10 w-10";

/** Stroke da família Poeira Tecnologia Serviços — alinhado a Lucide (~2px em 24×24). */
const PLATAFORMA_ICON_STROKE = 2;

const lucideIconProps = {
  className: iconClass,
  strokeWidth: PLATAFORMA_ICON_STROKE,
  "aria-hidden": true as const,
};

/**
 * Base visual dos ícones custom Poeira Tecnologia Serviços.
 * Outline puro, cantos arredondados, peso óptico uniforme em 24×24.
 */
function PlataformaServicoIcon({
  children,
  className = iconClass,
}: {
  children: ReactNode;
  className?: string;
}) {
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
      strokeWidth={PLATAFORMA_ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const SERVICO_ICONS: ServicoIconDef[] = [
  {
    slug: "tesoura",
    label: "Tesoura",
    svg: <Scissors {...lucideIconProps} />,
  },
  {
    slug: "navalha",
    label: "Navalha",
    svg: <Slice {...lucideIconProps} />,
  },
  {
    slug: "pente",
    label: "Pente",
    svg: (
      <PlataformaServicoIcon>
        <path d="M4 6.5h16a1 1 0 0 1 1 1v2.5H3V7.5a1 1 0 0 1 1-1z" />
        <path d="M6 9v10M9.5 9v11.5M13 9v11.5M16.5 9v10" />
        <path d="M7.5 19.5h9" />
      </PlataformaServicoIcon>
    ),
  },
  {
    slug: "barba",
    label: "Barba",
    svg: (
      <PlataformaServicoIcon>
        <path d="M8 10.5c0 .6 1.6 1.2 4 1.2s4-.6 4-1.2" />
        <path d="M7 11.5c0 4.8 2.2 8.2 5 8.8s5-4 5-8.8" />
        <path d="M9.5 14.5v3.5M12 15v4.5M14.5 14.5v3.5" />
      </PlataformaServicoIcon>
    ),
  },
  {
    slug: "bigode",
    label: "Bigode",
    svg: (
      <PlataformaServicoIcon>
        <path d="M3 14.5c1.8-2 3.8-2.4 5.5-.8" />
        <path d="M3 14.5c0 2.2 1.4 3.6 3.2 3.8" />
        <path d="M21 14.5c-1.8-2-3.8-2.4-5.5-.8" />
        <path d="M21 14.5c0 2.2-1.4 3.6-3.2 3.8" />
        <path d="M8.5 15.5h7" />
      </PlataformaServicoIcon>
    ),
  },
  {
    slug: "cabelo-masculino",
    label: "Cabelo",
    svg: (
      <PlataformaServicoIcon>
        <path d="M7.5 13.5c0-4.8 2.2-7.3 4.5-7.3s4.5 2.5 4.5 7.3" />
        <path d="M8.5 10.5c1-2.2 2.2-3.2 3.5-3.2s2.5 1 3.5 3.2" />
        <path d="M9.5 8.5c.7-1.1 1.5-1.6 2.5-1.6s1.8.5 2.5 1.6" />
        <path d="M10 7.5c.4-.7.9-1 1.5-1s1.1.3 1.5 1" />
        <path d="M9 11l.5 1.2M12 9.5V11M15 11l-.5 1.2" />
      </PlataformaServicoIcon>
    ),
  },
  {
    slug: "spray",
    label: "Spray",
    svg: <SprayCan {...lucideIconProps} />,
  },
  {
    slug: "espelho",
    label: "Espelho",
    svg: <MirrorRound {...lucideIconProps} />,
  },
  {
    slug: "navalha-reta",
    label: "Navalha reta",
    svg: <PenLine {...lucideIconProps} />,
  },
  {
    slug: "chapinha",
    label: "Chapinha",
    svg: (
      <PlataformaServicoIcon>
        <rect x="2.5" y="10.5" width="15.5" height="4.5" rx="1.1" />
        <path d="M18 10.5v4.5" />
        <path d="M5.5 8.5V10.5M16.5 8.5V10.5" />
        <path d="M19.5 12.75v1.75" />
        <path d="M20.5 14.75c.35.35.35.9 0 1.25" />
      </PlataformaServicoIcon>
    ),
  },
  ...SERVICO_ICONS_PETSHOP,
  ...SERVICO_ICONS_ESTETICA,
];

export const SERVICO_CATEGORIAS_PADRAO = [
  "Corte",
  "Barba",
  "Combo",
  "Tratamento",
  "Acabamento",
] as const;

export const SERVICO_CATEGORIA_ACCENT_KEYS = [
  "corte",
  "barba",
  "combo",
  "tratamento",
  "acabamento",
  "outro",
] as const;

export type ServicoCategoriaAccentKey =
  (typeof SERVICO_CATEGORIA_ACCENT_KEYS)[number];

const SERVICO_CATEGORIA_ACCENT_MAP: Record<string, ServicoCategoriaAccentKey> =
  {
    Corte: "corte",
    Barba: "barba",
    Combo: "combo",
    Tratamento: "tratamento",
    Acabamento: "acabamento",
    Outro: "outro",
  };

export function resolveServicoCategoriaAccentKey(
  categoria: string | null | undefined,
): ServicoCategoriaAccentKey {
  if (!categoria?.trim()) {
    return "outro";
  }

  return SERVICO_CATEGORIA_ACCENT_MAP[categoria.trim()] ?? "outro";
}

export const DURACOES_RAPIDAS = [15, 30, 45, 60, 90] as const;

export function getServicoIcon(slug: string | null | undefined) {
  return SERVICO_ICONS.find((icon) => icon.slug === slug);
}

/** Ícones efetivos pra um segmento, na ordem do `segment-assets`, com label do segmento. */
export function iconsDoSegmento(
  refs: Array<{ slug: string; label: string }>,
  iconeAtual?: string | null,
): ServicoIconDef[] {
  const bySlug = new Map(SERVICO_ICONS.map((icon) => [icon.slug, icon]));
  const result: ServicoIconDef[] = [];
  const seen = new Set<string>();

  for (const ref of refs) {
    const found = bySlug.get(ref.slug as ServicoIconSlug);
    if (!found || seen.has(found.slug)) continue;
    result.push({ ...found, label: ref.label });
    seen.add(found.slug);
  }

  if (iconeAtual && !seen.has(iconeAtual)) {
    const extra = bySlug.get(iconeAtual as ServicoIconSlug);
    if (extra) result.unshift(extra);
  }

  return result;
}

type ServicoIconVisualProps = {
  iconeSlug?: string | null;
  imagemUrl?: string | null;
  nome: string;
  size?: "sm" | "md" | "lg" | "catalogo";
  gradientPlaceholder?: boolean;
  className?: string;
};

const sizeClasses = {
  sm: "h-12 w-12 rounded-2xl",
  md: "h-16 w-16 rounded-2xl",
  lg: "h-20 w-20 rounded-2xl",
  catalogo: "h-28 w-28 rounded-[14px]",
};

export function ServicoIconVisual({
  iconeSlug,
  imagemUrl,
  nome,
  size = "md",
  gradientPlaceholder = false,
  className,
}: ServicoIconVisualProps) {
  const icon = getServicoIcon(iconeSlug);
  const sizeClass = sizeClasses[size];
  const isCatalogo = size === "catalogo";

  if (imagemUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imagemUrl}
        alt={nome}
        className={cn(
          sizeClass,
          "shrink-0 object-cover shadow-card",
          className,
        )}
      />
    );
  }

  if (icon) {
    return (
      <div
        className={cn(
          sizeClass,
          "flex shrink-0 items-center justify-center",
          gradientPlaceholder
            ? "servico-icon-gradient"
            : "bg-luz-servico/10 text-luz-servico",
          isCatalogo && "[&_svg]:h-12 [&_svg]:w-12",
          className,
        )}
      >
        {icon.svg}
      </div>
    );
  }

  return (
    <div
      className={cn(
        sizeClass,
        "flex shrink-0 items-center justify-center text-xl font-semibold",
        gradientPlaceholder
          ? "servico-icon-gradient"
          : "bg-surface text-luz-servico",
        className,
      )}
    >
      {nome.charAt(0).toUpperCase()}
    </div>
  );
}
