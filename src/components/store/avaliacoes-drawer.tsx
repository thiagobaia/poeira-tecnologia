"use client";

import { StoreSheet } from "@/components/store/store-sheet";
import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { formatarData } from "@/lib/format";

function relativeDate(date: Date) {
  const now = Date.now();
  const diffMs = now - new Date(date).getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (days <= 0) return "hoje";
  if (days === 1) return "há 1 dia";
  if (days < 30) return `há ${days} dias`;
  return formatarData(date);
}

export function AvaliacoesDrawer() {
  const { avaliacoes, avaliacoesOpen, closeAvaliacoes } =
    useStoreInteractivity();

  return (
    <StoreSheet
      open={avaliacoesOpen}
      onClose={closeAvaliacoes}
      title="Avaliações"
      description={`${avaliacoes.length} ${avaliacoes.length === 1 ? "avaliação" : "avaliações"}`}
    >
      <ul className="space-y-4 pb-4">
        {avaliacoes.map((av) => (
          <li
            key={av.id}
            className="rounded-xl border border-[var(--store-border,var(--border))] px-4 py-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{av.autorNome}</p>
              <p
                className="text-[0.9rem] text-[var(--store-accent,var(--accent))]"
                aria-label={`${av.nota} de 5`}
              >
                {"★".repeat(av.nota)}
                {"☆".repeat(Math.max(0, 5 - av.nota))}
              </p>
            </div>
            <p className="mt-0.5 text-[0.85rem] text-[var(--store-text-muted,var(--muted))]">
              {relativeDate(av.criadaEm)}
            </p>
            <p className="mt-2 text-[0.95rem] leading-relaxed">
              {av.comentario}
            </p>
            {av.resposta ? (
              <p className="mt-2 rounded-lg bg-[var(--store-bg-alt,var(--surface))] px-3 py-2 text-[0.9rem] text-[var(--store-text-muted,var(--muted))]">
                Resposta: {av.resposta}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </StoreSheet>
  );
}
