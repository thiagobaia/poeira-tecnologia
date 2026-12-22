"use client";

import { cn } from "@/lib/cn";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * No celular os cards do Espelho viram um carrossel com swipe (scroll-snap
 * nativo, sem JS de arrasto); a partir de md é uma grade comum. Os pontos
 * só acompanham qual card está visível.
 */
export function PainelEspelhoCarrossel({ children }: { children: ReactNode }) {
  const trilhoRef = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState(0);
  const total = Children.count(children);

  useEffect(() => {
    const trilho = trilhoRef.current;
    if (!trilho) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const i = Array.from(trilho.children).indexOf(entry.target);
            if (i >= 0) setAtivo(i);
          }
        }
      },
      { root: trilho, threshold: 0.6 },
    );
    Array.from(trilho.children).forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [total]);

  function irPara(i: number) {
    const alvo = trilhoRef.current?.children[i] as HTMLElement | undefined;
    alvo?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }

  return (
    <div>
      <div ref={trilhoRef} className="painel-espelho-grid">
        {children}
      </div>
      <div
        className="mt-3 flex justify-center gap-1.5 md:hidden"
        role="tablist"
        aria-label="Métricas do espelho"
      >
        {Array.from({ length: total }, (_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={ativo === i}
            aria-label={`Métrica ${i + 1} de ${total}`}
            onClick={() => irPara(i)}
            className="flex h-6 w-6 touch-manipulation items-center justify-center"
          >
            <span
              className={cn(
                "block h-1.5 rounded-full transition-all duration-300",
                ativo === i
                  ? "w-5 bg-[var(--ember)]"
                  : "w-1.5 bg-[color-mix(in_srgb,var(--foreground)_25%,transparent)]",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
