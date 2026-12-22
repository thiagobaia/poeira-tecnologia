import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  CalendarDays,
  CircleDollarSign,
  LineChart,
  Package,
  Repeat,
  Scissors,
  Sparkles,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";

export type RelatoriosWelcomeProgress = {
  servicoCount: number;
  profissionalCount: number;
  clienteCount: number;
  agendamentoCount: number;
  atendimentoCount: number;
};

export type RelatoriosWelcomeJourneyStepId =
  | "servicos"
  | "profissionais"
  | "clientes"
  | "agendamentos"
  | "atendimentos"
  | "relatorio";

export type RelatoriosWelcomeJourneyStep = {
  id: RelatoriosWelcomeJourneyStepId;
  label: string;
  description: string;
  icon: LucideIcon;
  isCompleted: boolean;
  isActive: boolean;
};

export type RelatoriosUnlockArea = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

export function shouldShowRelatoriosWelcome(metricas: {
  receitaTotal: number;
  compareceu: number;
}): boolean {
  // Relatórios abrem direto, mesmo zerados.
  void metricas;
  return false;
}

export function resolveRelatoriosWelcomeJourney(
  progress: RelatoriosWelcomeProgress,
  nicho?: string | null,
): RelatoriosWelcomeJourneyStep[] {
  const isPetshop = nicho === "PETSHOP";
  const completed = {
    servicos: progress.servicoCount >= 1,
    profissionais: progress.profissionalCount >= 1,
    clientes: progress.clienteCount >= 1,
    agendamentos: progress.agendamentoCount >= 1,
    atendimentos: progress.atendimentoCount >= 1,
    relatorio: false,
  };

  const steps: Omit<RelatoriosWelcomeJourneyStep, "isActive">[] = [
    {
      id: "servicos",
      label: "Serviços cadastrados",
      description: "Monte o catálogo que alimenta receita e leitura de desempenho.",
      icon: Scissors,
      isCompleted: completed.servicos,
    },
    {
      id: "profissionais",
      label: "Profissionais cadastrados",
      description: "Quem executa o serviço também aparece nos rankings da unidade.",
      icon: UserRound,
      isCompleted: completed.profissionais,
    },
    {
      id: "clientes",
      label: isPetshop ? "Tutores cadastrados" : "Clientes cadastrados",
      description: isPetshop
        ? "A base de tutores dá contexto para recorrência e retenção."
        : "A base de clientes dá contexto para recorrência e retenção.",
      icon: Users,
      isCompleted: completed.clientes,
    },
    {
      id: "agendamentos",
      label: "Primeiros agendamentos",
      description: "A agenda começa a registrar intenção e movimento na operação.",
      icon: CalendarDays,
      isCompleted: completed.agendamentos,
    },
    {
      id: "atendimentos",
      label: "Primeiros atendimentos",
      description: "Atendimentos concluídos transformam agenda em fato operacional.",
      icon: Sparkles,
      isCompleted: completed.atendimentos,
    },
    {
      id: "relatorio",
      label: "Relatório inteligente ativo",
      description: "Receita e atendimentos realizados liberam este painel completo.",
      icon: LineChart,
      isCompleted: completed.relatorio,
    },
  ];

  const firstPendingIndex = steps.findIndex((step) => !step.isCompleted);

  return steps.map((step, index) => ({
    ...step,
    isActive: index === firstPendingIndex,
  }));
}

export const RELATORIOS_UNLOCK_AREAS: RelatoriosUnlockArea[] = [
  {
    id: "receita",
    title: "Receita e ticket médio",
    description:
      "Veja quanto a unidade faturou e qual o valor médio por atendimento.",
    icon: CircleDollarSign,
  },
  {
    id: "servicos",
    title: "Serviços mais rentáveis",
    description: "Descubra quais serviços puxam o resultado e merecem mais atenção.",
    icon: TrendingUp,
  },
  {
    id: "profissionais",
    title: "Profissionais com melhor desempenho",
    description: "Compare produtividade e receita gerada por cada membro da equipe.",
    icon: BarChart3,
  },
  {
    id: "clientes",
    title: "Clientes recorrentes",
    description:
      "Entenda quem volta, quem gasta mais e quem merece um recontato.",
    icon: Repeat,
  },
  {
    id: "produtos",
    title: "Produtos e planos",
    description: "Acompanhe vendas complementares e receita recorrente por assinatura.",
    icon: Package,
  },
  {
    id: "tendencias",
    title: "Tendências da operação",
    description: "Leia evolução ao longo do tempo e distribuição dos agendamentos.",
    icon: LineChart,
  },
];
