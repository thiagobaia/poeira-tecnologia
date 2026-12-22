import { ClienteAvatar } from "@/components/tenant/cliente-avatar";
import { PremiumCard, PremiumCardGrid } from "@/components/ui/premium-card";
import { StarRating } from "@/components/ui/star-rating";
import { AVALIACOES_WELCOME_GHOST_SLOTS } from "@/lib/avaliacoes-welcome-config";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Star } from "lucide-react";
import Link from "next/link";

export type AvaliacaoWelcomeItem = {
  id: string;
  autorNome: string;
  nota: number;
  comentario: string;
  visivel: boolean;
};

type AvaliacoesWelcomeCardsProps = {
  basePath: string;
  avaliacoes: AvaliacaoWelcomeItem[];
};

function AvaliacaoGhostCard({ slotIndex }: { slotIndex: number }) {
  return (
    <PremiumCard
      context="avaliacoes"
      className="servicos-welcome-ghost-card"
      aria-label={`Espaço reservado para avaliação ${slotIndex + 1}`}
    >
      <div className="premium-card__body" aria-hidden>
        <div className="servicos-welcome-ghost-card__media-wrap flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-avaliacoes)_8%,var(--surface))]">
          <Star className="h-10 w-10 opacity-35" aria-hidden />
          <div className="servicos-welcome-ghost-card__veil" />
        </div>

        <div className="premium-card__content">
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--title" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--category" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc-short" />

          <div className="mt-auto pt-4">
            <span className="premium-card__duration servicos-welcome-ghost-card__duration">
              <Star className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
              <span className="servicos-welcome-ghost-card__shimmer">★★★★★</span>
            </span>
            <p className="premium-card__price mt-1.5 servicos-welcome-ghost-card__price text-sm">
              aguardando primeira avaliação
            </p>
          </div>
        </div>
      </div>

      <div
        className="premium-card__footer servicos-welcome-ghost-card__footer"
        aria-hidden
      >
        <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--footer" />
      </div>
    </PremiumCard>
  );
}

function AvaliacaoRealWelcomeCard({
  avaliacao,
  basePath,
}: {
  avaliacao: AvaliacaoWelcomeItem;
  basePath: string;
}) {
  const comentarioResumo =
    avaliacao.comentario.length > 80
      ? `${avaliacao.comentario.slice(0, 80)}…`
      : avaliacao.comentario;

  return (
    <Link
      href={resolveTenantHref(basePath, "/avaliacoes")}
      className="servicos-welcome-real-card-link"
    >
      <PremiumCard context="avaliacoes" hoverable className="servicos-welcome-real-card">
        <div className="premium-card__body">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-avaliacoes)_12%,var(--surface))]">
            <ClienteAvatar nome={avaliacao.autorNome} size="lg" />
          </div>

          <div className="premium-card__content">
            <h3
              className="premium-card__title servico-text-clamp-2"
              title={avaliacao.autorNome}
            >
              {avaliacao.autorNome}
            </h3>

            <div className="mt-2">
              <StarRating nota={avaliacao.nota} size="sm" />
            </div>

            <p className="premium-card__desc mt-2 servico-text-clamp-2 text-aco">
              {comentarioResumo}
            </p>

            <div className="mt-auto pt-4">
              <span className="premium-card__duration">
                {avaliacao.visivel ? "Visível na página" : "Oculta da página"}
              </span>
              <p
                className="premium-card__price mt-1.5 text-sm"
                style={{ color: "var(--accent-avaliacoes)" }}
              >
                Reputação em construção
              </p>
            </div>
          </div>
        </div>

        <div className="premium-card__footer">
          <span
            className="text-sm font-medium"
            style={{ color: "var(--accent-avaliacoes)" }}
          >
            Ver avaliações →
          </span>
        </div>
      </PremiumCard>
    </Link>
  );
}

export function AvaliacoesWelcomeCards({
  basePath,
  avaliacoes,
}: AvaliacoesWelcomeCardsProps) {
  const realCards = avaliacoes.slice(0, AVALIACOES_WELCOME_GHOST_SLOTS);
  const ghostCount = AVALIACOES_WELCOME_GHOST_SLOTS - realCards.length;
  const totalCards = realCards.length + ghostCount;

  return (
    <section
      className="servicos-welcome__cards"
      aria-label="Prévia das avaliações"
    >
      <div className="servicos-welcome__cards-header">
        <h2 className="servicos-welcome__cards-title font-display">
          Sua vitrine de reputação está tomando forma
        </h2>
        <p className="servicos-welcome__cards-subtitle">
          {realCards.length === 0
            ? "Estes espaços serão preenchidos pelas avaliações que você cadastrar ou receber."
            : "Continue construindo prova social — cada depoimento fortalece a confiança."}
        </p>
      </div>

      <div className="premium-data-shell" data-accent-context="avaliacoes">
        <PremiumCardGrid
          className={
            totalCards === 1 ? "premium-card-grid--single-centered" : undefined
          }
        >
          {realCards.map((avaliacao) => (
            <AvaliacaoRealWelcomeCard
              key={avaliacao.id}
              avaliacao={avaliacao}
              basePath={basePath}
            />
          ))}
          {Array.from({ length: ghostCount }, (_, index) => (
            <AvaliacaoGhostCard
              key={`ghost-${index}`}
              slotIndex={realCards.length + index}
            />
          ))}
        </PremiumCardGrid>
      </div>
    </section>
  );
}
