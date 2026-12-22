"use client";

import {
  IconBell,
  IconClock,
  IconClockX,
} from "@/components/tenant/financeiro-icons";
import {
  STATUS_VISUAL_CONFIG,
  type StatusVisualAtendimento,
} from "@/lib/atendimento-status";
import { cn } from "@/lib/cn";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { plural } from "@/lib/plural";
import { IconeAtendimento } from "@/components/tenant/icone-atendimento";
import type { PainelAgendamentoHoje } from "@/lib/painel-data";
import { resolveTenantHref } from "@/lib/tenant-href";
import { CheckCircle } from "lucide-react";
import Link from "next/link";

type PainelAgendamentosHojeProps = {
  basePath: string;
  agendamentos: PainelAgendamentoHoje[];
  totalPendentes: number;
  compareceuHoje: number;
  temAgendamentosHoje: boolean;
  isFimDeSemana: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ProfissionalAvatar({ nome }: { nome: string }) {
  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
      style={{
        background:
          "color-mix(in srgb, var(--color-accent, var(--accent)) 20%, transparent)",
        border:
          "1px solid color-mix(in srgb, var(--color-accent, var(--accent)) 40%, transparent)",
        color: "var(--color-accent, var(--accent))",
      }}
      aria-hidden
    >
      {getInitials(nome)}
    </span>
  );
}

function StatusIcon({
  status,
  nicho,
  className,
}: {
  status: StatusVisualAtendimento;
  nicho?: string | null;
  className?: string;
}) {
  const props = { size: 14, className };

  switch (status) {
    case "AGUARDANDO":
      return <IconClock {...props} />;
    case "HORA_CHEGOU":
      return <IconBell {...props} />;
    case "EM_ATENDIMENTO":
      return <IconeAtendimento nicho={nicho} {...props} />;
    case "ATRASADO":
      return <IconClockX {...props} />;
    default:
      return <IconClock {...props} />;
  }
}

function AgendamentoRow({
  agendamento,
  nicho,
}: {
  agendamento: PainelAgendamentoHoje;
  nicho?: string | null;
}) {
  const config = STATUS_VISUAL_CONFIG[agendamento.statusVisual];

  return (
    <div className="painel-agendamento-row rounded-lg border border-stone-200/60 bg-stone-50 p-4 transition-all duration-200 ease-out hover:shadow-md dark:border-zinc-700/40 dark:bg-zinc-800/50 sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-x-4">
        <div className="shrink-0">
          <p
            className="text-xl font-bold leading-tight"
            style={{ color: config.color }}
          >
            {agendamento.horaInicio}
          </p>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-base font-semibold leading-snug text-concreto">
              {agendamento.pet
                ? `${agendamento.pet.nome}${agendamento.pet.raca ? ` (${agendamento.pet.raca})` : ""} — ${agendamento.clienteNome}`
                : agendamento.clienteNome}
            </p>
            {agendamento.tipoEntrada === "ENCAIXE" || agendamento.tipoEntrada === "PRESENCIAL" ? (
              <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-xs font-medium uppercase tracking-wide text-accent">
                Sem horário
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 break-words text-sm text-aco">
            {agendamento.servicoNome}
          </p>
        </div>

        <div className="flex min-w-0 items-center gap-2.5">
          <ProfissionalAvatar nome={agendamento.profissionalNome} />
          <p className="min-w-0 break-words text-sm leading-snug text-aco">
            {agendamento.profissionalNome}
          </p>
        </div>

        <div className="flex shrink-0 sm:justify-end">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium",
              agendamento.statusVisual === "HORA_CHEGOU" && "[&_svg]:animate-pulse",
              agendamento.statusVisual === "EM_ATENDIMENTO" &&
                "[&_svg]:animate-bounce",
            )}
            style={{ background: config.bgColor, color: config.color }}
          >
            <StatusIcon status={agendamento.statusVisual} nicho={nicho} />
            {config.label}
          </span>
        </div>
      </div>
    </div>
  );
}

function DiaSemAgendamentos({
  basePath,
  isFimDeSemana,
  nicho,
  subSegmento,
}: {
  basePath: string;
  isFimDeSemana: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
}) {
  const v = vocabDe(nicho, subSegmento);
  if (isFimDeSemana) {
    return (
      <div className="tenant-empty-state">
        <p className="text-base font-medium text-concreto">
          Fim de semana tranquilo
        </p>
        <p className="mt-2 text-base text-aco">
          Nenhum agendamento para hoje. Aproveite para descansar.
        </p>
      </div>
    );
  }

  return (
    <div className="tenant-empty-state">
      <p className="text-base font-medium text-concreto">
        Dia livre hoje — que tal verificar os {v.clientes.toLowerCase()} sumidos?
      </p>
      <p className="mt-2 text-base text-aco">
        Não há agendamentos para hoje. É uma boa hora para reativar quem não
        aparece há um tempo.
      </p>
      <Link
        href={resolveTenantHref(basePath, "/clientes?aba=sumidos")}
        className="mt-4 inline-flex text-base font-medium text-mineral underline-offset-4 hover:underline"
      >
        Ver {v.clientes.toLowerCase()} sumidos
      </Link>
    </div>
  );
}

function TodosConcluidos({ compareceuHoje }: { compareceuHoje: number }) {
  return (
    <div className="tenant-empty-state flex flex-col items-center text-center">
      <CheckCircle
        className="h-14 w-14 text-status-confirmado"
        aria-hidden
      />
      <p className="mt-4 text-base font-semibold text-concreto">
        Todos os atendimentos de hoje foram concluídos!
      </p>
      <p className="mt-2 text-base text-aco">
        {compareceuHoje}{" "}
        {plural(compareceuHoje, "atendimento realizado", "atendimentos realizados")}
      </p>
    </div>
  );
}

export function PainelAgendamentosHoje({
  basePath,
  agendamentos,
  totalPendentes,
  compareceuHoje,
  temAgendamentosHoje,
  isFimDeSemana,
  nicho,
  subSegmento,
}: PainelAgendamentosHojeProps) {
  if (!temAgendamentosHoje) {
    return (
      <DiaSemAgendamentos
        basePath={basePath}
        isFimDeSemana={isFimDeSemana}
        nicho={nicho}
        subSegmento={subSegmento}
      />
    );
  }

  if (agendamentos.length === 0) {
    return <TodosConcluidos compareceuHoje={compareceuHoje} />;
  }

  return (
    <div className="min-w-0 space-y-3">
      {agendamentos.map((agendamento) => (
        <AgendamentoRow key={agendamento.id} agendamento={agendamento} nicho={nicho} />
      ))}

      {totalPendentes > 5 ? (
        <div className="pt-1 text-right">
          <Link
            href={resolveTenantHref(basePath, "/atendimentos")}
            className="text-base font-medium text-mineral underline-offset-4 hover:underline"
          >
            Ver todos →
          </Link>
        </div>
      ) : null}
    </div>
  );
}
