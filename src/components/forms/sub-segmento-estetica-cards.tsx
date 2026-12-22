"use client";

import { cn } from "@/lib/cn";
import {
  SUB_SEGMENTO_ESTETICA_OPTIONS,
  type SubSegmentoEsteticaValue,
} from "@/lib/nicho";
import {
  Droplets,
  Eye,
  Paintbrush,
  Scissors,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<SubSegmentoEsteticaValue, LucideIcon> = {
  SALAO_BELEZA: Scissors,
  ESTETICA_CORPORAL_FACIAL: Droplets,
  NAIL_DESIGNER: Paintbrush,
  MAQUIADORA: Sparkles,
  SOBRANCELHA_CILIOS: Eye,
};

const DESCRICOES: Record<SubSegmentoEsteticaValue, string> = {
  SALAO_BELEZA: "Cabelo, unha, maquiagem e depilação",
  ESTETICA_CORPORAL_FACIAL: "Limpeza de pele, peeling, drenagem e massagem",
  NAIL_DESIGNER: "Manicure, pedicure, nail art e alongamento",
  MAQUIADORA: "Maquiagem para eventos, noivas e ensaios",
  SOBRANCELHA_CILIOS: "Design, micropigmentação, cílios e lash lifting",
};

type CardsVariant = "dark" | "light";

export function SubSegmentoEsteticaCards({
  value,
  onSelect,
  variant = "dark",
  error,
}: {
  value: SubSegmentoEsteticaValue | null;
  onSelect: (value: SubSegmentoEsteticaValue) => void;
  variant?: CardsVariant;
  error?: string;
}) {
  const isDark = variant === "dark";

  return (
    <div>
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Tipo de negócio de estética"
      >
        {SUB_SEGMENTO_ESTETICA_OPTIONS.map((opcao) => {
          const selecionado = value === opcao.value;
          const Icon = ICONS[opcao.value];
          return (
            <button
              key={opcao.value}
              type="button"
              role="radio"
              aria-checked={selecionado}
              onClick={() => onSelect(opcao.value)}
              className={cn(
                "flex min-h-[128px] flex-col items-center justify-center gap-2.5 rounded-2xl p-4 text-center sm:min-h-[148px]",
                isDark
                  ? "wizard-nicho-btn border border-white/10 bg-[rgba(16,18,26,0.75)]"
                  : "border border-border bg-surface transition hover:border-[#1F5C3F] hover:shadow-sm",
                isDark && selecionado && "wizard-nicho-btn--selected",
                !isDark &&
                  selecionado &&
                  "border-[#1F5C3F] bg-[#1F5C3F]/5 shadow-[0_0_0_1px_rgba(47,106,247,0.25)]",
              )}
            >
              <span
                className={cn(
                  "transition-colors duration-300",
                  isDark
                    ? "wizard-nicho-icon text-white/75"
                    : selecionado
                      ? "text-[#1F5C3F]"
                      : "text-muted",
                )}
              >
                <Icon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
              </span>
              <span
                className={cn(
                  isDark
                    ? "text-[17px] font-semibold leading-snug"
                    : "text-[0.8125rem] font-medium leading-snug tracking-wide sm:text-sm",
                  isDark ? "wizard-nicho-label text-white/85" : "text-foreground",
                )}
              >
                {opcao.label}
              </span>
              <span
                className={cn(
                  "text-[0.6875rem] leading-snug",
                  isDark ? "text-white/45" : "text-muted",
                )}
              >
                {DESCRICOES[opcao.value]}
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <p
          className={cn(
            "mt-4 text-center text-[16px]",
            isDark ? "text-red-400" : "text-red-600",
          )}
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
