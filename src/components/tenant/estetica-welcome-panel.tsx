import { cn } from "@/lib/cn";
import type { EsteticaWelcomeStep } from "@/lib/estetica-welcome-config";
import { shouldShowEsteticaWelcome } from "@/lib/estetica-welcome-config";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import Link from "next/link";

type EsteticaWelcomePanelProps = {
  steps: EsteticaWelcomeStep[];
  nicho?: string | null;
  subSegmento?: string | null;
};

export function EsteticaWelcomePanel({
  steps,
  nicho,
  subSegmento,
}: EsteticaWelcomePanelProps) {
  if (!shouldShowEsteticaWelcome(steps)) return null;

  const v = vocabDe(nicho, subSegmento);
  const concluidos = steps.filter((step) => step.concluido).length;
  const progresso = Math.round((concluidos / steps.length) * 100);
  const atualId = steps.find((step) => !step.concluido)?.id;

  return (
    <section
      aria-labelledby="estetica-welcome-titulo"
      className="painel-hero p-5 sm:p-8"
    >
      <p className="painel-secao-eyebrow inline-flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        Primeiros passos
      </p>
      <h2
        id="estetica-welcome-titulo"
        className="painel-hero-nome mt-2 !text-[clamp(1.6rem,1.6vw+1rem,2.25rem)]"
      >
        Vamos configurar {v.negocioPossessivo}
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-aco sm:text-base">
        Cada passo libera uma parte da operação. Quando terminar, o painel
        passa a mostrar seus números.
      </p>

      <div className="mt-6 max-w-md">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-aco">
            <strong className="font-semibold text-concreto">
              {concluidos} de {steps.length}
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
          aria-valuenow={concluidos}
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-label="Progresso da configuração"
        >
          <div style={{ width: `${progresso}%` }} />
        </div>
      </div>

      <ol className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const atual = step.id === atualId;
          return (
            <li key={step.id}>
              <Link
                href={step.href}
                className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ember)]/40"
              >
                <div
                  className={cn(
                    "painel-passo",
                    step.concluido && "painel-passo--feito",
                    atual && "painel-passo--atual",
                  )}
                >
                  <span className="painel-passo-icone" aria-hidden>
                    {step.concluido ? (
                      <Check className="h-5 w-5" strokeWidth={2.5} />
                    ) : (
                      <Icon className="h-5 w-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="painel-espelho-rotulo">
                        Passo {index + 1}
                      </span>
                      {step.concluido ? (
                        <span className="painel-passo-tag painel-passo-tag--feito">
                          Feito
                        </span>
                      ) : atual ? (
                        <span className="painel-passo-tag">Agora</span>
                      ) : null}
                    </span>
                    <span className="mt-1.5 block text-base font-semibold leading-snug text-concreto">
                      {step.titulo}
                    </span>
                    {step.concluido ? null : (
                      <>
                        <span className="mt-1 block text-sm leading-relaxed text-aco">
                          {step.descricao}
                        </span>
                        <span className="painel-passo-cta">
                          Ir para o passo
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </span>
                      </>
                    )}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
