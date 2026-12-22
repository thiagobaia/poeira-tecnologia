import { PremiumCard, PremiumCardGrid } from "@/components/ui/premium-card";
import { PROFISSIONAIS_WELCOME_GHOST_SLOTS } from "@/lib/profissionais-welcome-config";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Percent, User } from "lucide-react";
import Link from "next/link";

export type ProfissionalWelcomeItem = {
  id: string;
  nome: string;
  especialidade: string;
  ativo: boolean;
  percentualComissao: number | null;
};

type ProfissionaisWelcomeCardsProps = {
  basePath: string;
  profissionais: ProfissionalWelcomeItem[];
};

function ProfissionalGhostCard({ slotIndex }: { slotIndex: number }) {
  return (
    <PremiumCard
      context="agenda"
      className="servicos-welcome-ghost-card"
      aria-label={`Espaço reservado para profissional ${slotIndex + 1}`}
    >
      <div className="premium-card__body" aria-hidden>
        <div className="servicos-welcome-ghost-card__media-wrap flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-agenda)_8%,var(--surface))]">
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
              <Percent className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
              <span className="servicos-welcome-ghost-card__shimmer">0%</span>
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

function ProfissionalRealWelcomeCard({
  profissional,
  basePath,
}: {
  profissional: ProfissionalWelcomeItem;
  basePath: string;
}) {
  const editHref = resolveTenantHref(
    basePath,
    `/profissionais/${profissional.id}/editar`,
  );
  const comissaoLabel =
    profissional.percentualComissao != null
      ? `${profissional.percentualComissao.toFixed(0).replace(/\.0$/, "")}% comissão`
      : "Comissão não definida";

  return (
    <Link href={editHref} className="servicos-welcome-real-card-link">
      <PremiumCard context="agenda" hoverable className="servicos-welcome-real-card">
        <div className="premium-card__body">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent-agenda)_12%,var(--surface))]">
            <User
              className="h-10 w-10"
              style={{ color: "var(--accent-agenda)" }}
              aria-hidden
            />
          </div>

          <div className="premium-card__content">
            <h3 className="premium-card__title servico-text-clamp-2" title={profissional.nome}>
              {profissional.nome}
            </h3>

            <span className="servico-categoria-badge servico-categoria-badge--catalogo mt-2 w-fit">
              {profissional.especialidade || "Sem especialidade"}
            </span>

            <p className="premium-card__desc mt-2 servico-text-clamp-2 text-aco">
              {comissaoLabel}
            </p>

            <div className="mt-auto pt-4">
              <span className="premium-card__duration">
                <Percent className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
                {profissional.ativo ? "Ativo na equipe" : "Inativo"}
              </span>
              <p
                className="premium-card__price mt-1.5 text-sm"
                style={{ color: "var(--accent-agenda)" }}
              >
                Pronto para agendar
              </p>
            </div>
          </div>
        </div>

        <div className="premium-card__footer">
          <span className="text-sm font-medium" style={{ color: "var(--accent-agenda)" }}>
            Editar profissional →
          </span>
        </div>
      </PremiumCard>
    </Link>
  );
}

export function ProfissionaisWelcomeCards({
  basePath,
  profissionais,
}: ProfissionaisWelcomeCardsProps) {
  const realCards = profissionais.slice(0, PROFISSIONAIS_WELCOME_GHOST_SLOTS);
  const ghostCount = PROFISSIONAIS_WELCOME_GHOST_SLOTS - realCards.length;
  const totalCards = realCards.length + ghostCount;

  return (
    <section
      className="servicos-welcome__cards"
      aria-label="Prévia do cadastro de profissionais"
    >
      <div className="servicos-welcome__cards-header">
        <h2 className="servicos-welcome__cards-title font-display">
          Sua equipe está tomando forma
        </h2>
        <p className="servicos-welcome__cards-subtitle">
          {realCards.length === 0
            ? "Este espaço será preenchido pelo primeiro profissional que você cadastrar."
            : "Um profissional real — continue montando a equipe."}
        </p>
      </div>

      <div className="premium-data-shell" data-accent-context="agenda">
        <PremiumCardGrid
          className={
            totalCards === 1 ? "premium-card-grid--single-centered" : undefined
          }
        >
          {realCards.map((profissional) => (
            <ProfissionalRealWelcomeCard
              key={profissional.id}
              profissional={profissional}
              basePath={basePath}
            />
          ))}
          {Array.from({ length: ghostCount }, (_, index) => (
            <ProfissionalGhostCard
              key={`ghost-${index}`}
              slotIndex={realCards.length + index}
            />
          ))}
        </PremiumCardGrid>
      </div>
    </section>
  );
}
