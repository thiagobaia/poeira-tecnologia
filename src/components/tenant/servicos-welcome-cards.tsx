import { PremiumCard, PremiumCardGrid } from "@/components/ui/premium-card";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import {
  resolveServicoCategoriaAccentKey,
  ServicoIconVisual,
} from "@/lib/servico-icons";
import { SERVICOS_WELCOME_GHOST_SLOTS } from "@/lib/servicos-welcome-config";
import { resolveTenantHref } from "@/lib/tenant-href";
import { cn } from "@/lib/cn";
import { Clock } from "lucide-react";
import Link from "next/link";

export type ServicoWelcomeItem = {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  iconeSlug: string | null;
  imagemUrl: string | null;
  duracaoMinutos: number;
  preco: string;
  ativo: boolean;
};

type ServicosWelcomeCardsProps = {
  basePath: string;
  servicos: ServicoWelcomeItem[];
};

const GHOST_ICON_SLUGS = ["tesoura", "barba", "navalha"] as const;

function ServicoGhostCard({ slotIndex }: { slotIndex: number }) {
  const iconSlug = GHOST_ICON_SLUGS[slotIndex % GHOST_ICON_SLUGS.length];

  return (
    <PremiumCard
      context="servicos"
      variant="catalogo"
      className="servicos-welcome-ghost-card"
      aria-label={`Espaço reservado para serviço ${slotIndex + 1}`}
    >
      <div className="premium-card__body" aria-hidden>
        <div className="servicos-welcome-ghost-card__media-wrap">
          <ServicoIconVisual
            iconeSlug={iconSlug}
            nome=""
            size="catalogo"
            gradientPlaceholder
            className="premium-card__media servicos-welcome-ghost-card__media"
          />
          <div className="servicos-welcome-ghost-card__veil" />
        </div>

        <div className="premium-card__content">
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--title" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--category" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc-short" />

          <div className="mt-auto pt-4">
            <span className="premium-card__duration servicos-welcome-ghost-card__duration">
              <Clock className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
              <span className="servicos-welcome-ghost-card__shimmer">— min</span>
            </span>
            <p className="premium-card__price mt-1.5 servicos-welcome-ghost-card__price">
              R$ --,--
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

function ServicoRealWelcomeCard({
  servico,
  basePath,
}: {
  servico: ServicoWelcomeItem;
  basePath: string;
}) {
  const editHref = resolveTenantHref(basePath, `/catalogo/servicos/${servico.id}/editar`);

  return (
    <Link href={editHref} className="servicos-welcome-real-card-link">
      <PremiumCard
        context="servicos"
        variant="catalogo"
        hoverable
        className={cn(
          "servicos-welcome-real-card",
          !servico.ativo && "opacity-70",
        )}
      >
        <div className="premium-card__body">
          <ServicoIconVisual
            iconeSlug={servico.iconeSlug}
            imagemUrl={servico.imagemUrl}
            nome={servico.nome}
            size="catalogo"
            gradientPlaceholder
            className="premium-card__media"
          />

          <div className="premium-card__content">
            <h3
              className="premium-card__title servico-text-clamp-2"
              title={servico.nome}
            >
              {servico.nome}
            </h3>

            {servico.categoria ? (
              <span
                className="servico-categoria-badge servico-categoria-badge--catalogo mt-2 w-fit"
                data-cat={resolveServicoCategoriaAccentKey(servico.categoria)}
              >
                {servico.categoria}
              </span>
            ) : (
              <span className="mt-2 block min-h-[1.25rem]" aria-hidden />
            )}

            <p
              className={cn(
                "premium-card__desc mt-2 servico-text-clamp-2",
                !servico.descricao && "invisible",
              )}
              title={servico.descricao ?? undefined}
            >
              {servico.descricao ?? "\u00a0"}
            </p>

            <div className="mt-auto pt-4">
              <span className="premium-card__duration">
                <Clock className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
                {formatarDuracao(servico.duracaoMinutos)}
              </span>
              <p className="premium-card__price mt-1.5">
                {Number(servico.preco) > 0 ? formatarMoeda(servico.preco) : "Preço a definir"}
              </p>
            </div>
          </div>
        </div>

        <div className="premium-card__footer">
          <span className="text-sm font-medium text-accent-servicos">
            Editar serviço →
          </span>
        </div>
      </PremiumCard>
    </Link>
  );
}

export function ServicosWelcomeCards({
  basePath,
  servicos,
}: ServicosWelcomeCardsProps) {
  const realCards = servicos.slice(0, SERVICOS_WELCOME_GHOST_SLOTS);
  const ghostCount = SERVICOS_WELCOME_GHOST_SLOTS - realCards.length;

  return (
    <section
      className="servicos-welcome__cards"
      aria-label="Prévia do catálogo de serviços"
    >
      <div className="servicos-welcome__cards-header">
        <h2 className="servicos-welcome__cards-title font-display">
          Seu catálogo está tomando forma
        </h2>
        <p className="servicos-welcome__cards-subtitle">
          {realCards.length === 0
            ? "Estes espaços serão preenchidos pelos serviços que você criar."
            : realCards.length === 1
              ? "Um serviço real, mais espaços aguardando o próximo."
              : `${realCards.length} serviços reais — continue preenchendo o catálogo.`}
        </p>
      </div>

      <div className="premium-data-shell" data-accent-context="servicos">
        <PremiumCardGrid>
          {realCards.map((servico) => (
            <ServicoRealWelcomeCard
              key={servico.id}
              servico={servico}
              basePath={basePath}
            />
          ))}
          {Array.from({ length: ghostCount }, (_, index) => (
            <ServicoGhostCard
              key={`ghost-${index}`}
              slotIndex={realCards.length + index}
            />
          ))}
        </PremiumCardGrid>
      </div>
    </section>
  );
}
