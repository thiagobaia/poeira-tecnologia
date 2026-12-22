"use client";

import { cn } from "@/lib/cn";
import { useEffect, useState, type ReactNode } from "react";

type NavGrupoVariant = "admin" | "tenant" | "dashboard";

type NavGrupoColapsavelProps = {
  label: string;
  icone: ReactNode;
  children: ReactNode;
  /** Abre automaticamente quando um filho está ativo. */
  grupoAtivo: boolean;
  variant: NavGrupoVariant;
  expandida?: boolean;
};

const VARIANT: Record<
  NavGrupoVariant,
  {
    button: string;
    buttonActive: string;
    chevron: string;
  }
> = {
  admin: {
    button:
      "text-white/50 hover:bg-white/5 hover:text-white",
    buttonActive: "bg-white/10 text-white",
    chevron: "text-white/40",
  },
  tenant: {
    button:
      "text-[color-mix(in_srgb,currentColor_75%,transparent)] hover:bg-[color-mix(in_srgb,var(--mineral)_5%,transparent)] hover:text-inherit",
    buttonActive:
      "border-l-2 border-luz-servico bg-luz-servico/15 text-luz-servico",
    chevron: "opacity-60",
  },
  dashboard: {
    button:
      "border-l-2 border-l-transparent text-muted hover:bg-foreground/[0.04] hover:text-foreground",
    buttonActive:
      "border-l-2 border-l-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]",
    chevron: "opacity-60",
  },
};

export function NavGrupoColapsavel({
  label,
  icone,
  children,
  grupoAtivo,
  variant,
  expandida = true,
}: NavGrupoColapsavelProps) {
  const [aberto, setAberto] = useState(grupoAtivo);
  const styles = VARIANT[variant];

  useEffect(() => {
    if (grupoAtivo) setAberto(true);
  }, [grupoAtivo]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium transition-colors",
          grupoAtivo ? styles.buttonActive : styles.button,
          !expandida && variant === "tenant" && "lg:justify-center lg:px-0",
        )}
        title={!expandida ? label : undefined}
      >
        <span className="shrink-0 text-base" aria-hidden>
          {icone}
        </span>
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            !expandida && variant === "tenant" && "lg:hidden",
          )}
        >
          {label}
        </span>
        {expandida ? (
          <span
            className={cn(
              "shrink-0 text-[15px] transition-transform duration-200",
              styles.chevron,
              aberto ? "rotate-90" : "",
            )}
            aria-hidden
          >
            ▶
          </span>
        ) : null}
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          aberto && expandida ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div
            className={cn(
              "mt-1 space-y-0.5",
              variant === "admin" && "ml-3 border-l border-white/10 pl-3",
              variant === "tenant" &&
                "ml-3 border-l border-[color-mix(in_srgb,var(--mineral)_12%,transparent)] pl-2",
              variant === "dashboard" && "ml-3 border-l border-border/70 pl-2",
            )}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
