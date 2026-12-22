"use client";

import { cn } from "@/lib/cn";
import { useEffect, useState } from "react";

function IconCheck({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M5 12l5 5l10 -10" />
    </svg>
  );
}

type SaveFormButtonProps = {
  isPending: boolean;
  isDirty?: boolean;
  saveTrigger?: number;
  idleLabel: string;
  pendingLabel?: string;
  className?: string;
  type?: "submit" | "button";
  disabled?: boolean;
  onClick?: () => void;
};

export function SaveFormButton({
  isPending,
  isDirty = false,
  saveTrigger = 0,
  idleLabel,
  pendingLabel = "Salvando...",
  className,
  type = "submit",
  disabled,
  onClick,
}: SaveFormButtonProps) {
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (!saveTrigger) return;

    setShowSaved(true);
    const timer = window.setTimeout(() => setShowSaved(false), 2000);
    return () => window.clearTimeout(timer);
  }, [saveTrigger]);

  const isSavedState = showSaved && !isPending;

  return (
    <button
      type={type}
      disabled={disabled ?? isPending}
      onClick={onClick}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-medium tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-luz-servico/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60",
        isSavedState
          ? "bg-status-confirmado/15 text-status-confirmado ring-1 ring-status-confirmado/25"
          : isDirty
            ? "border-2 border-accent bg-accent/5 text-foreground hover:bg-accent/10"
            : "btn-primary bg-accent text-[var(--accent-contrast,var(--tinta))] shadow-[0_4px_20px_rgba(212,160,78,0.22)] hover:bg-accent-hover hover:shadow-[0_6px_24px_rgba(212,160,78,0.3)]",
        className,
      )}
    >
      {isDirty && !isPending && !isSavedState ? (
        <span
          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-luz-servico ring-2 ring-surface"
          aria-hidden
        />
      ) : null}
      {isSavedState ? (
        <>
          <IconCheck className="h-4 w-4" />
          Salvo!
        </>
      ) : isPending ? (
        pendingLabel
      ) : (
        idleLabel
      )}
    </button>
  );
}
