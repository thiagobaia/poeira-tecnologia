"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Janela central para uma ação curta. Fecha no X, no Esc e clicando fora. */
export function Janela({ titulo, onClose, children, larga = false }: { titulo: string; onClose: () => void; children: ReactNode; larga?: boolean }) {
  const id = useId();
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = useRef(onClose);
  useEffect(() => {
    fechar.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    if (!caixa.current?.contains(antes)) caixa.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") return fechar.current();
      if (e.key !== "Tab" || !caixa.current) return;
      const alvos = [...caixa.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter((x) => !x.hasAttribute("disabled") && x.offsetParent);
      const primeiro = alvos[0];
      const ultimo = alvos.at(-1);
      if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === caixa.current)) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro?.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      antes?.focus?.();
    };
  }, []);

  return (
    <div className="janela-fundo fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/45 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`janela-caixa config-corpo w-full ${larga ? "max-w-2xl" : "max-w-md"} rounded-[28px] bg-surface p-6 text-foreground outline-none sm:p-7`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id={id} className="text-xl font-medium tracking-[-0.03em]">
            {titulo}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-aco hover:bg-[var(--trilho)] hover:text-foreground">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
