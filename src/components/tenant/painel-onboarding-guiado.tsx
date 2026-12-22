"use client";

import { cn } from "@/lib/cn";
import type {
  PainelOnboardingGuiado as Guiado,
  PainelPasso,
} from "@/lib/painel-onboarding-guiado";
import {
  ArrowRight,
  Check,
  Clock,
  Globe,
  Lock,
  PartyPopper,
  Scissors,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

type PainelOnboardingGuiadoProps = {
  tenantSlug: string;
  guiado: Guiado;
  /** "sua barbearia", "seu petshop"… */
  negocioPossessivo: string;
  /** Painel completo: só aparece quando o checklist termina ou é dispensado. */
  children: ReactNode;
};

const ICONES: Record<PainelPasso["id"], LucideIcon> = {
  horario: Clock,
  equipe: Users,
  servicos: Scissors,
  pagina: Globe,
  publicar: PartyPopper,
};

function storageKey(tenantSlug: string) {
  return `plataforma:painel-onboarding-dismiss:${tenantSlug}`;
}

function PassoCard({ passo, atual }: { passo: PainelPasso; atual: boolean }) {
  const Icone = ICONES[passo.id];
  const interativo = !passo.bloqueado;

  const conteudo = (
    <div
      className={cn(
        "painel-passo",
        passo.concluido && "painel-passo--feito",
        passo.bloqueado && "painel-passo--trancado",
        atual && "painel-passo--atual",
      )}
    >
      <span className="painel-passo-icone" aria-hidden>
        {passo.concluido ? (
          <Check className="h-5 w-5" strokeWidth={2.5} />
        ) : passo.bloqueado ? (
          <Lock className="h-4 w-4" />
        ) : (
          <Icone className="h-5 w-5" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="painel-espelho-rotulo">Passo {passo.numero}</span>
          {passo.concluido ? (
            <span className="painel-passo-tag painel-passo-tag--feito">Feito</span>
          ) : atual ? (
            <span className="painel-passo-tag">Agora</span>
          ) : null}
        </div>
        <h3 className="mt-1.5 text-base font-semibold leading-snug text-concreto sm:text-[1.0625rem]">
          {passo.titulo}
        </h3>
        {passo.concluido ? null : (
          <p className="mt-1 text-sm leading-relaxed text-aco">{passo.descricao}</p>
        )}

        {passo.bloqueado ? (
          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-aco">
            <Lock className="h-3 w-3" aria-hidden />
            {passo.bloqueadoPor}
          </p>
        ) : passo.concluido ? null : (
          <p className="painel-passo-cta">
            {passo.cta}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </p>
        )}
      </div>
    </div>
  );

  if (!interativo) {
    return <li className="cursor-not-allowed">{conteudo}</li>;
  }

  const classeLink =
    "block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ember)]/40";

  return (
    <li>
      {passo.externo ? (
        <a
          href={passo.href}
          target="_blank"
          rel="noopener noreferrer"
          className={classeLink}
        >
          {conteudo}
        </a>
      ) : (
        <Link href={passo.href} className={classeLink}>
          {conteudo}
        </Link>
      )}
    </li>
  );
}

export function PainelOnboardingGuiado({
  tenantSlug,
  guiado,
  negocioPossessivo,
  children,
}: PainelOnboardingGuiadoProps) {
  const [dispensado, setDispensado] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey(tenantSlug)) === "1") {
        setDispensado(true);
      }
    } catch {
      // ignore
    }
  }, [tenantSlug]);

  function dispensar() {
    try {
      localStorage.setItem(storageKey(tenantSlug), "1");
    } catch {
      // ignore
    }
    setDispensado(true);
  }

  if (!guiado.pendente || dispensado) return <>{children}</>;

  const progresso = Math.round((guiado.concluidos / guiado.total) * 100);
  const atualId = guiado.passos.find((p) => !p.concluido && !p.bloqueado)?.id;

  return (
    <section
      aria-labelledby="painel-onboarding-titulo"
      data-tour="primeiros-passos"
      className="painel-hero p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="painel-secao-eyebrow inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Primeiros passos
          </p>
          <h2
            id="painel-onboarding-titulo"
            className="painel-hero-nome mt-2 !text-[clamp(1.6rem,1.6vw+1rem,2.25rem)]"
          >
            Vamos configurar {negocioPossessivo}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-aco sm:text-base">
            Cinco passos rápidos, na ordem. Conclua um e o próximo destrava —
            no fim, sua página estará no ar pronta pra receber agendamentos.
          </p>
        </div>

        <button
          type="button"
          onClick={dispensar}
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-medium text-aco transition-colors hover:bg-concreto/5 hover:text-concreto"
        >
          Dispensar
        </button>
      </div>

      <div className="mt-6 max-w-md">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-aco">
            <strong className="font-semibold text-concreto">
              {guiado.concluidos} de {guiado.total}
            </strong>{" "}
            concluídos
          </span>
          <span className="font-semibold tabular-nums text-[var(--ember)]">
            {progresso}%
          </span>
        </div>
        <div
          className="painel-kpi-trilho"
          role="progressbar"
          aria-valuenow={guiado.concluidos}
          aria-valuemin={0}
          aria-valuemax={guiado.total}
          aria-label="Progresso da configuração"
        >
          <div style={{ width: `${progresso}%` }} />
        </div>
      </div>

      <ol className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {guiado.passos.map((passo) => (
          <PassoCard key={passo.id} passo={passo} atual={passo.id === atualId} />
        ))}
      </ol>
    </section>
  );
}
