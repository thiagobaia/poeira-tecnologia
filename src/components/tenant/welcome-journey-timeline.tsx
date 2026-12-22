import {
  resolveWelcomeJourneySteps,
  subtituloJornadaWelcome,
  type WelcomeJourneyModule,
  type WelcomeJourneyProgress,
} from "@/lib/welcome-journey-config";
import { Check } from "lucide-react";
import type { CSSProperties } from "react";

type WelcomeJourneyTimelineProps = {
  titleId: string;
  module: WelcomeJourneyModule;
  progress: WelcomeJourneyProgress;
  nicho?: string | null;
};

export function WelcomeJourneyTimeline({
  titleId,
  module,
  progress,
  nicho,
}: WelcomeJourneyTimelineProps) {
  const steps = resolveWelcomeJourneySteps(module, progress, nicho);

  return (
    <section
      className="servicos-welcome__journey"
      aria-labelledby={titleId}
      data-reveal
      data-reveal-delay="3"
    >
      <div className="servicos-welcome__journey-header">
        <h2
          id={titleId}
          className="servicos-welcome__journey-title font-display"
        >
          Sua jornada começa agora
        </h2>
        <p className="servicos-welcome__journey-subtitle">
          {subtituloJornadaWelcome(nicho)}
        </p>
      </div>

      <ol className="servicos-welcome__journey-track">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isCurrent = step.isCurrent && !step.isCompleted;

          return (
            <li
              key={step.id}
              className="servicos-welcome__journey-step"
              data-current={isCurrent}
              data-completed={step.isCompleted}
              style={{ "--step-index": index } as CSSProperties}
            >
              <div className="servicos-welcome__journey-node">
                <span className="servicos-welcome__journey-icon" aria-hidden>
                  {step.isCompleted ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
              </div>
              <span className="servicos-welcome__journey-label">
                {step.label}
              </span>
              {index < steps.length - 1 ? (
                <span
                  className="servicos-welcome__journey-connector"
                  aria-hidden
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
