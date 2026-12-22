"use client";

import { cn } from "@/lib/cn";
import { X } from "lucide-react";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

type StoreSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Mobile: bottom sheet. Desktop: painel à direita. */
  className?: string;
  /** Altura no mobile (default ~95vh) */
  fullHeight?: boolean;
  /** `sheet` (padrão) ou `modal` centralizado no desktop. */
  variant?: "sheet" | "modal";
};

/**
 * Portal to document.body so theme transforms/filters cannot trap `position: fixed`.
 * Copies store CSS variables from the nearest themed ancestor so accents still apply.
 */
function useStoreThemeStyle(): { style: CSSProperties | undefined; tema: string | null } {
  const [style, setStyle] = useState<CSSProperties | undefined>(undefined);
  const [tema, setTema] = useState<string | null>(null);

  useEffect(() => {
    const host = document.querySelector(
      "[data-tema-store]",
    ) as HTMLElement | null;
    if (!host) return;
    setTema(host.dataset.temaStore ?? null);

    const cs = getComputedStyle(host);
    const pick = (name: string) => cs.getPropertyValue(name).trim();
    const next: Record<string, string> = {};
    for (const key of [
      "--store-accent",
      "--store-accent-text",
      "--store-bg",
      "--store-bg-alt",
      "--store-card",
      "--store-text",
      "--store-text-muted",
      "--store-border",
      "--store-radius",
      "--accent",
      "--bg",
      "--text",
      "--muted",
      "--border",
      "--surface",
      "--foreground",
    ]) {
      const value = pick(key);
      if (value) next[key] = value;
    }
    setStyle(next as CSSProperties);
  }, []);

  return { style, tema };
}

export function StoreSheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
  fullHeight = true,
  variant = "sheet",
}: StoreSheetProps) {
  const [mounted, setMounted] = useState(false);
  const { style: themeStyle, tema } = useStoreThemeStyle();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200]"
      style={themeStyle}
      data-store-sheet
      data-tema-sheet={tema ?? undefined}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Fechar painel"
        onClick={onClose}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="store-sheet-title"
        className={cn(
          "absolute z-10 flex flex-col bg-[var(--store-card,var(--surface,#fff))] text-[var(--store-text,var(--foreground,#111))] shadow-2xl",
          "inset-x-0 bottom-0 max-h-[95vh] rounded-t-2xl border-t border-[var(--store-border,var(--border))]",
          variant === "modal"
            ? "md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[min(92vh,720px)] md:w-[min(100%-2rem,560px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:border"
            : "md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[min(100%,480px)] md:rounded-none md:border-l md:border-t-0",
          fullHeight &&
            (variant === "modal" ? "h-[95vh] md:h-auto" : "h-[95vh] md:h-full"),
          className,
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--store-border,var(--border))] px-4 py-4 sm:px-5">
          <div className="min-w-0 pt-0.5">
            <h2
              id="store-sheet-title"
              className="text-[1.15rem] font-semibold leading-tight"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--store-text-muted,var(--muted))] transition-colors hover:bg-[var(--store-bg-alt,var(--surface))] hover:text-[var(--store-text,var(--foreground))]"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {children}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
