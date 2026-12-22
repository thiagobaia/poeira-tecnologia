"use client";

import { cn } from "@/lib/cn";
import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

export type RowMenuItem = {
  label: string;
  onSelect?: () => void;
  href?: string;
  destrutivo?: boolean;
  disabled?: boolean;
  icone?: React.ReactNode;
};

/** Ações de linha (Editar, Desativar, Excluir): botão "⋯" que abre um menu. */
export function RowMenu({
  itens,
  label = "Mais ações",
  className,
}: {
  itens: RowMenuItem[];
  label?: string;
  className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!aberto) return;
    function fora(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setAberto(false);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const itemClass = (destrutivo?: boolean) =>
    cn(
      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--foreground)_5%,transparent)] disabled:opacity-50",
      destrutivo ? "text-error" : "text-foreground",
    );

  return (
    <div ref={ref} className={cn("relative shrink-0", className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={menuId}
        onClick={(e) => {
          e.stopPropagation();
          setAberto((v) => !v);
        }}
        className="flex size-9 items-center justify-center rounded-lg text-aco transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] hover:text-foreground"
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
      {aberto ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 min-w-44 overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        >
          {itens.map((item) =>
            item.href ? (
              <Link
                key={item.label}
                role="menuitem"
                href={item.href}
                className={itemClass(item.destrutivo)}
                onClick={() => setAberto(false)}
              >
                {item.icone}
                {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={itemClass(item.destrutivo)}
                onClick={(e) => {
                  e.stopPropagation();
                  setAberto(false);
                  item.onSelect?.();
                }}
              >
                {item.icone}
                {item.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
