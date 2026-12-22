"use client";

import { HeroSlideshow } from "@/components/tenant-public/hero-slideshow";
import { cn } from "@/lib/cn";
import { Check } from "lucide-react";

/**
 * Miniatura de um efeito da capa rodando de verdade, em loop, com a foto de
 * capa da própria conta.
 */
export function EfeitoMiniatura({
  rotulo,
  fotos,
  efeitoTransicao,
  efeitoFotoViva,
  fotoVivaAtiva,
  selecionado,
  recomendado = false,
  onEscolher,
}: {
  rotulo: string;
  fotos: string[];
  efeitoTransicao: string;
  efeitoFotoViva: string;
  fotoVivaAtiva: boolean;
  selecionado: boolean;
  recomendado?: boolean;
  onEscolher: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onEscolher}
      aria-pressed={selecionado}
      aria-label={recomendado ? `${rotulo} (recomendado)` : rotulo}
      className={cn(
        "group min-w-0 overflow-hidden rounded-lg border text-left transition-colors duration-150",
        selecionado
          ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
          : "border-border hover:border-[color-mix(in_srgb,var(--foreground)_30%,var(--border))]",
      )}
    >
      <div className="relative aspect-video bg-black">
        {fotos.length > 0 ? (
          <div className="absolute inset-0">
            <HeroSlideshow
              fotos={fotos}
              efeitoTransicao={efeitoTransicao}
              tempoTransicaoSegundos={3}
              efeitoFotoViva={efeitoFotoViva}
              efeitoFotoVivaAtivo={fotoVivaAtiva}
            />
          </div>
        ) : null}
        {recomendado ? (
          <span className="absolute left-1.5 top-1.5 z-10 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-black">
            Recomendado
          </span>
        ) : null}
        {selecionado ? (
          <span className="absolute right-1.5 top-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)]">
            <Check className="size-3" aria-hidden />
          </span>
        ) : null}
      </div>
      <p className="truncate px-2 py-1.5 text-xs font-medium text-foreground">{rotulo}</p>
    </button>
  );
}
