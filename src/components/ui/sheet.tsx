"use client";

import { cn } from "@/lib/cn";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
};

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: SheetProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full justify-end">
        <button
          type="button"
          className="fixed inset-0 bg-black/40"
          aria-label="Fechar painel"
          onClick={onClose}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-title"
          className={cn(
            "gaveta-lateral relative z-10 flex w-full max-w-[440px] flex-col border-l border-border bg-surface shadow-2xl",
            "animate-[sheet-slide-in_220ms_ease-out]",
            className,
          )}
        >
          <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-2 pt-5 sm:px-6">
            <div className="min-w-0">
              <h2
                id="sheet-title"
                className="font-display text-[26px] !font-normal leading-tight tracking-[-0.04em] text-foreground"
              >
                {title}
              </h2>
              {description ? (
                <p className="mt-1 text-base text-muted">{description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </header>
          <div className="px-5 py-5 sm:px-6">{children}</div>
        </aside>
      </div>
    </div>
  );
}
