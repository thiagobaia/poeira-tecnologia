"use client";

import { NichoIcon } from "@/components/tenant-public/nicho-icon";
import { cn } from "@/lib/cn";
import {
  isNichoSelecionavelNoCadastro,
  NICHO_CADASTRO_LABELS,
  NICHO_CADASTRO_ORDEM,
  SUB_SEGMENTO_PETSHOP_OPTIONS,
  type NichoValue,
  type SubSegmentoPetshopValue,
} from "@/lib/nicho";

type CardsVariant = "dark" | "light";

function SubSegmentoIcon({
  value,
  className = "h-9 w-9",
}: {
  value: SubSegmentoPetshopValue;
  className?: string;
}) {
  const stroke = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.5",
    "aria-hidden": true as const,
  };

  switch (value) {
    case "BANHO_TOSA":
      return (
        <svg {...stroke}>
          <path d="M4 14h16v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3Z" />
          <path d="M7 14V9a5 5 0 0 1 10 0v5" />
          <path d="M12 5V3" />
          <path d="M16 4.5 15 6" />
          <path d="M8 4.5 9 6" />
        </svg>
      );
    case "DOG_WALKER":
      return (
        <svg {...stroke} fill="currentColor" stroke="none">
          <ellipse cx="12" cy="16.2" rx="3.6" ry="3.1" />
          <circle cx="7.2" cy="10.6" r="1.85" />
          <circle cx="16.8" cy="10.6" r="1.85" />
          <circle cx="9.4" cy="7.1" r="1.65" />
          <circle cx="14.6" cy="7.1" r="1.65" />
        </svg>
      );
    case "HOTEL_CRECHE":
      return (
        <svg {...stroke}>
          <path d="M4 20V10l8-6 8 6v10" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );
    case "TOSADOR_AUTONOMO":
      return (
        <svg {...stroke}>
          <circle cx="6" cy="6" r="2.6" />
          <circle cx="6" cy="18" r="2.6" />
          <path d="M8.1 8.1 20 20M8.1 15.9 20 4" />
        </svg>
      );
  }
}

export function NichoCadastroCards({
  value,
  onSelect,
  nichosDisponiveis,
  variant = "dark",
  error,
}: {
  value: NichoValue | null;
  onSelect: (nicho: NichoValue) => void;
  nichosDisponiveis?: string[];
  variant?: CardsVariant;
  error?: string;
}) {
  const isDark = variant === "dark";

  return (
    <div>
      <div
        className="grid grid-cols-2 gap-3.5 sm:gap-4"
        role="radiogroup"
        aria-label="Segmento do negócio"
      >
        {NICHO_CADASTRO_ORDEM.map((nicho) => {
          const selecionado = value === nicho;
          const disponivel = isNichoSelecionavelNoCadastro(
            nicho,
            nichosDisponiveis,
          );
          return (
            <button
              key={nicho}
              type="button"
              role="radio"
              aria-checked={selecionado}
              aria-disabled={!disponivel}
              disabled={!disponivel}
              onClick={() => {
                if (disponivel) onSelect(nicho);
              }}
              className={cn(
                "relative flex min-h-[160px] flex-col items-center justify-center gap-3.5 rounded-2xl p-5 text-center sm:min-h-[172px] sm:gap-4",
                isDark
                  ? "wizard-nicho-btn border border-white/10 bg-[rgba(16,18,26,0.75)]"
                  : "border border-border bg-surface transition hover:border-[#1F5C3F] hover:shadow-sm",
                isDark && selecionado && "wizard-nicho-btn--selected",
                !isDark &&
                  selecionado &&
                  "border-[#1F5C3F] bg-[#1F5C3F]/5 shadow-[0_0_0_1px_rgba(47,106,247,0.25)]",
                !disponivel && "pointer-events-none cursor-not-allowed opacity-50",
              )}
            >
              {!disponivel ? (
                <span
                  className={cn(
                    "absolute top-3 right-3 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                    isDark
                      ? "border border-white/15 bg-white/10 text-white/55"
                      : "border border-border bg-background text-muted",
                  )}
                >
                  Indisponível
                </span>
              ) : null}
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
                <NichoIcon nicho={nicho} className="h-10 w-10" />
              </span>
              <span
                className={cn(
                  isDark
                    ? "text-[17px] font-semibold leading-snug"
                    : "text-[0.9375rem] font-medium tracking-wide sm:text-base",
                  isDark
                    ? "wizard-nicho-label text-white/85"
                    : "text-foreground",
                )}
              >
                {NICHO_CADASTRO_LABELS[nicho]}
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

export function SubSegmentoPetshopCards({
  value,
  onSelect,
  variant = "dark",
  error,
}: {
  value: SubSegmentoPetshopValue | null;
  onSelect: (value: SubSegmentoPetshopValue) => void;
  variant?: CardsVariant;
  error?: string;
}) {
  const isDark = variant === "dark";

  return (
    <div>
      <div
        className="grid grid-cols-2 gap-3 sm:gap-3.5"
        role="radiogroup"
        aria-label="Tipo de negócio pet"
      >
        {SUB_SEGMENTO_PETSHOP_OPTIONS.map((opcao) => {
          const selecionado = value === opcao.value;
          return (
            <button
              key={opcao.value}
              type="button"
              role="radio"
              aria-checked={selecionado}
              onClick={() => onSelect(opcao.value)}
              className={cn(
                "flex min-h-[128px] flex-col items-center justify-center gap-3 rounded-2xl p-4 text-center sm:min-h-[140px]",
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
                <SubSegmentoIcon value={opcao.value} />
              </span>
              <span
                className={cn(
                  isDark
                    ? "text-[17px] font-semibold leading-snug"
                    : "text-[0.8125rem] font-medium leading-snug tracking-wide sm:text-sm",
                  isDark
                    ? "wizard-nicho-label text-white/85"
                    : "text-foreground",
                )}
              >
                {opcao.label}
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
