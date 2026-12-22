import { PremiumCard, PremiumCardGrid } from "@/components/ui/premium-card";
import { CLIENTES_WELCOME_GHOST_SLOTS } from "@/lib/clientes-welcome-config";
import { ORIGEM_CADASTRO_LABELS } from "@/lib/clientes-segmentacao";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Phone, User } from "lucide-react";
import Link from "next/link";

export type ClienteWelcomeItem = {
  id: string;
  nome: string;
  telefone: string;
  criadoPor: "APP" | "RECEPCAO";
};

type ClientesWelcomeCardsProps = {
  basePath: string;
  clientes: ClienteWelcomeItem[];
};

function ClienteGhostCard({ slotIndex }: { slotIndex: number }) {
  return (
    <PremiumCard
      context="clientes"
      className="servicos-welcome-ghost-card"
      aria-label={`Espaço reservado para cliente ${slotIndex + 1}`}
    >
      <div className="premium-card__body" aria-hidden>
        <div className="servicos-welcome-ghost-card__media-wrap flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-clientes)_8%,var(--surface))]">
          <User className="h-10 w-10 opacity-35" aria-hidden />
          <div className="servicos-welcome-ghost-card__veil" />
        </div>

        <div className="premium-card__content">
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--title" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--category" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc" />
          <div className="servicos-welcome-ghost-card__bar servicos-welcome-ghost-card__bar--desc-short" />

          <div className="mt-auto pt-4">
            <span className="premium-card__duration servicos-welcome-ghost-card__duration">
              <Phone className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
              <span className="servicos-welcome-ghost-card__shimmer">(00) 00000-0000</span>
            </span>
            <p className="premium-card__price mt-1.5 servicos-welcome-ghost-card__price text-sm">
              aguardando cadastro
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

function ClienteRealWelcomeCard({
  cliente,
  basePath,
}: {
  cliente: ClienteWelcomeItem;
  basePath: string;
}) {
  const editHref = resolveTenantHref(basePath, `/clientes/${cliente.id}/editar`);

  return (
    <Link href={editHref} className="servicos-welcome-real-card-link">
      <PremiumCard context="clientes" hoverable className="servicos-welcome-real-card">
        <div className="premium-card__body">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-clientes)_12%,var(--surface))]">
            <User
              className="h-10 w-10"
              style={{ color: "var(--accent-clientes)" }}
              aria-hidden
            />
          </div>

          <div className="premium-card__content">
            <h3 className="premium-card__title servico-text-clamp-2" title={cliente.nome}>
              {cliente.nome}
            </h3>

            <span className="servico-categoria-badge servico-categoria-badge--catalogo mt-2 w-fit">
              {ORIGEM_CADASTRO_LABELS[cliente.criadoPor]}
            </span>

            <p className="premium-card__desc mt-2 servico-text-clamp-2 text-aco">
              {cliente.telefone}
            </p>

            <div className="mt-auto pt-4">
              <span className="premium-card__duration">
                <Phone className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
                Contato cadastrado
              </span>
              <p
                className="premium-card__price mt-1.5 text-sm"
                style={{ color: "var(--accent-clientes)" }}
              >
                Pronto para agendar
              </p>
            </div>
          </div>
        </div>

        <div className="premium-card__footer">
          <span className="text-sm font-medium" style={{ color: "var(--accent-clientes)" }}>
            Editar cliente →
          </span>
        </div>
      </PremiumCard>
    </Link>
  );
}

export function ClientesWelcomeCards({
  basePath,
  clientes,
}: ClientesWelcomeCardsProps) {
  const realCards = clientes.slice(0, CLIENTES_WELCOME_GHOST_SLOTS);
  const ghostCount = CLIENTES_WELCOME_GHOST_SLOTS - realCards.length;
  const totalCards = realCards.length + ghostCount;

  return (
    <section
      className="servicos-welcome__cards"
      aria-label="Prévia do cadastro de clientes"
    >
      <div className="servicos-welcome__cards-header">
        <h2 className="servicos-welcome__cards-title font-display">
          Sua base de clientes está tomando forma
        </h2>
        <p className="servicos-welcome__cards-subtitle">
          {realCards.length === 0
            ? "Estes espaços serão preenchidos pelos clientes que você cadastrar."
            : realCards.length === 1
              ? "Um cliente real, mais espaços aguardando o próximo."
              : `${realCards.length} clientes reais — continue preenchendo o cadastro.`}
        </p>
      </div>

      <div className="premium-data-shell" data-accent-context="clientes">
        <PremiumCardGrid
          className={
            totalCards === 1 ? "premium-card-grid--single-centered" : undefined
          }
        >
          {realCards.map((cliente) => (
            <ClienteRealWelcomeCard
              key={cliente.id}
              cliente={cliente}
              basePath={basePath}
            />
          ))}
          {Array.from({ length: ghostCount }, (_, index) => (
            <ClienteGhostCard
              key={`ghost-${index}`}
              slotIndex={realCards.length + index}
            />
          ))}
        </PremiumCardGrid>
      </div>
    </section>
  );
}
