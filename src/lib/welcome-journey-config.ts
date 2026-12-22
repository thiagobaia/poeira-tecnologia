import {
  BrainCircuit,
  CalendarDays,
  PawPrint,
  Scissors,
  Sparkles,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import { AVALIACOES_WELCOME_THRESHOLD } from "@/lib/avaliacoes-welcome-config";
import { CLIENTES_WELCOME_THRESHOLD } from "@/lib/clientes-welcome-config";
import { SERVICOS_WELCOME_THRESHOLD } from "@/lib/servicos-welcome-config";

export type WelcomeJourneyStepId =
  | "catalogo"
  | "clientes"
  | "agenda"
  | "reputacao"
  | "insights"
  | "operacao";

export type WelcomeJourneyModule =
  | "servicos"
  | "clientes"
  | "avaliacoes"
  | "profissionais";

export type WelcomeJourneyProgress = {
  servicoCount: number;
  clienteCount: number;
  avaliacaoCount: number;
  agendamentoCount: number;
};

export type WelcomeJourneyStepDefinition = {
  id: WelcomeJourneyStepId;
  label: string;
  icon: LucideIcon;
};

export type WelcomeJourneyStepState = WelcomeJourneyStepDefinition & {
  isCurrent: boolean;
  isCompleted: boolean;
};

type JourneyCompletionRule = {
  field: keyof WelcomeJourneyProgress;
  min: number;
};

/** Subtítulo único da timeline em todas as experiências de boas-vindas. */
export const WELCOME_JOURNEY_SUBTITLE =
  "O catálogo é o primeiro elo. Clientes, agenda e inteligência se conectam na medida em que você opera.";

/** Passos da jornada — mesma ordem e ícones em Serviços, Clientes e Avaliações. */
export const WELCOME_JOURNEY_STEPS: readonly WelcomeJourneyStepDefinition[] = [
  { id: "catalogo", label: "Catálogo", icon: Scissors },
  { id: "clientes", label: "Clientes", icon: Users },
  { id: "agenda", label: "Agenda", icon: CalendarDays },
  { id: "reputacao", label: "Reputação", icon: Star },
  { id: "insights", label: "Insights", icon: Sparkles },
  { id: "operacao", label: "Operação Inteligente", icon: BrainCircuit },
] as const;

/** Critérios de conclusão por etapa. `null` = sem critério definido (sempre apagada). */
export const WELCOME_JOURNEY_COMPLETION: Record<
  WelcomeJourneyStepId,
  JourneyCompletionRule | null
> = {
  catalogo: { field: "servicoCount", min: SERVICOS_WELCOME_THRESHOLD },
  clientes: { field: "clienteCount", min: CLIENTES_WELCOME_THRESHOLD },
  agenda: { field: "agendamentoCount", min: 1 },
  reputacao: { field: "avaliacaoCount", min: AVALIACOES_WELCOME_THRESHOLD },
  insights: null,
  operacao: null,
};

/** Etapa destacada (pulso) conforme o módulo da experiência de boas-vindas. */
export const WELCOME_JOURNEY_CURRENT_STEP: Record<
  WelcomeJourneyModule,
  WelcomeJourneyStepId
> = {
  servicos: "catalogo",
  clientes: "clientes",
  avaliacoes: "reputacao",
  profissionais: "agenda",
};

export function isWelcomeJourneyStepCompleted(
  stepId: WelcomeJourneyStepId,
  progress: WelcomeJourneyProgress,
): boolean {
  const rule = WELCOME_JOURNEY_COMPLETION[stepId];
  if (!rule) {
    return false;
  }

  return progress[rule.field] >= rule.min;
}

export function subtituloJornadaWelcome(
  nicho?: string | null,
): string {
  if (nicho === "PETSHOP") {
    return "O catálogo é o primeiro elo. Tutores, agenda e inteligência se conectam na medida em que você opera.";
  }
  if (nicho === "ESTETICA") {
    return "O catálogo é o primeiro elo. Clientes, agenda e o portfolio se conectam na medida em que você opera.";
  }
  return WELCOME_JOURNEY_SUBTITLE;
}

export function resolveWelcomeJourneySteps(
  module: WelcomeJourneyModule,
  progress: WelcomeJourneyProgress,
  nicho?: string | null,
): WelcomeJourneyStepState[] {
  const currentStepId = WELCOME_JOURNEY_CURRENT_STEP[module];

  return WELCOME_JOURNEY_STEPS.map((step) => ({
    ...step,
    icon:
      step.id === "catalogo"
        ? nicho === "PETSHOP"
          ? PawPrint
          : nicho === "ESTETICA"
            ? Sparkles
            : Scissors
        : step.icon,
    label:
      nicho === "PETSHOP" && step.id === "clientes" ? "Tutores" : step.label,
    isCurrent: step.id === currentStepId,
    isCompleted: isWelcomeJourneyStepCompleted(step.id, progress),
  }));
}
