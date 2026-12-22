"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import {
  addMonths,
  formatarMesAno,
  getMonthGrid,
  parseDateKey,
  toDateKeyBR,
} from "@/lib/agenda-date";
import {
  getAgendaDateState,
  getDateStateTooltip,
  isDateKeySelectable,
  isDateKeyViewable,
  type AgendaCalendarioConfig,
} from "@/lib/agenda-calendario";
import { ChevronLeft, ChevronRight } from "lucide-react";

type FeriadoResumo = {
  dateKey: string;
  nome: string;
};

type AgendaCalendarProps = {
  year: number;
  month: number;
  selectedDateKey: string;
  agendamentosPorDia: Record<string, number>;
  diasComBloqueio: string[];
  feriados: FeriadoResumo[];
  calendarioConfig: AgendaCalendarioConfig;
  onSelectDate: (dateKey: string) => void;
  onChangeMonth: (year: number, month: number) => void;
  compact?: boolean;
  minDateKey?: string;
  /** view: navegação (permite dias passados); book: criação/remarcação */
  selectionMode?: "view" | "book";
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function AgendaCalendar({
  year,
  month,
  selectedDateKey,
  agendamentosPorDia,
  diasComBloqueio,
  feriados,
  calendarioConfig,
  onSelectDate,
  onChangeMonth,
  compact = false,
  minDateKey,
  selectionMode = "view",
}: AgendaCalendarProps) {
  const cells = getMonthGrid(year, month);
  const bloqueioSet = new Set(diasComBloqueio);
  const feriadoMap = new Map(feriados.map((f) => [f.dateKey, f.nome]));
  const todayKey = toDateKeyBR(new Date());
  const totalAgendamentosMes = useMemo(
    () => Object.values(agendamentosPorDia).reduce((acc, count) => acc + count, 0),
    [agendamentosPorDia],
  );

  function handlePrevMonth() {
    const next = addMonths(year, month, -1);
    onChangeMonth(next.year, next.month);
  }

  function handleNextMonth() {
    const next = addMonths(year, month, 1);
    onChangeMonth(next.year, next.month);
  }

  function handleSelect(dateKey: string) {
    const canSelect =
      selectionMode === "book"
        ? isDateKeySelectable(dateKey, calendarioConfig, todayKey) &&
          !(minDateKey && dateKey < minDateKey)
        : isDateKeyViewable(dateKey, calendarioConfig, todayKey, minDateKey);

    if (!canSelect) {
      return;
    }

    onSelectDate(dateKey);
  }

  return (
    <div
      className={cn(
        "agenda-calendar",
        compact ? "p-4" : "p-5",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrevMonth}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
          aria-label="Mês anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <h3 className="font-display text-base font-semibold text-foreground">
          {formatarMesAno(year, month)}
        </h3>
        <button
          type="button"
          onClick={handleNextMonth}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
          aria-label="Próximo mês"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className={cn("mb-3 grid grid-cols-7", "gap-1")}>
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-center text-xs font-medium text-muted"
          >
            {day}
          </div>
        ))}
      </div>

      <div className={cn("grid grid-cols-7", "gap-1")}>
        {cells.map((dateKey, index) => {
          if (!dateKey) {
            return (
              <div
                key={`empty-${index}`}
                className={cn(compact ? "h-9" : "h-12")}
              />
            );
          }

          const count = agendamentosPorDia[dateKey] ?? 0;
          const isBlocked = bloqueioSet.has(dateKey);
          const feriado = feriadoMap.get(dateKey);
          const isSelected = dateKey === selectedDateKey;
          const isToday = dateKey === todayKey;
          const dayNumber = parseDateKey(dateKey).getDate();
          const dateState = getAgendaDateState(dateKey, calendarioConfig, todayKey);
          const isDisabled =
            selectionMode === "book"
              ? dateState !== "available" ||
                (minDateKey ? dateKey < minDateKey : false)
              : !isDateKeyViewable(
                  dateKey,
                  calendarioConfig,
                  todayKey,
                  minDateKey,
                );
          const tooltip =
            getDateStateTooltip(dateState) ??
            feriado ??
            (isBlocked ? "Bloqueio na agenda" : undefined);

          return (
            <button
              key={dateKey}
              type="button"
              title={tooltip}
              disabled={isDisabled}
              onClick={() => handleSelect(dateKey)}
              className={cn(
                "flex min-w-0",
                compact ? "h-9" : "h-12",
                isDisabled && "cursor-not-allowed opacity-45 pointer-events-none",
              )}
            >
              <span
                className={cn(
                  "flex min-h-0 w-full flex-1 flex-col items-center justify-center rounded-lg text-base transition-[background-color,box-shadow,color]",
                  isSelected
                    ? "bg-foreground font-semibold text-background"
                    : feriado
                      ? "bg-amber-500/15 text-foreground hover:bg-amber-500/25"
                      : isBlocked
                        ? "bg-aco/10 text-aco hover:bg-aco/15"
                        : "text-concreto hover:bg-concreto/[0.05]",
                  isToday && !isSelected && "ring-2 ring-inset ring-accent",
                  dateState === "closed" &&
                    !isSelected &&
                    "bg-[repeating-linear-gradient(-45deg,transparent,transparent_3px,color-mix(in_srgb,var(--aco)_18%,transparent)_3px,color-mix(in_srgb,var(--aco)_18%,transparent)_6px)]",
                )}
              >
                <span className={cn("text-[15px] font-semibold leading-none")}>
                  {dayNumber}
                </span>
                {count > 0 ? (
                  <span
                    className={cn(
                      "mt-1 text-[11px] font-medium leading-none tabular-nums",
                      isSelected ? "opacity-75" : "text-muted",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {!compact ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border pt-4 text-[13px] text-muted">
          <span className="w-full text-sm text-foreground">
            <strong className="font-semibold tabular-nums">{totalAgendamentosMes}</strong>{" "}
            {totalAgendamentosMes === 1 ? "agendamento no mês" : "agendamentos no mês"}
          </span>
          {[
            { rotulo: "Feriado", ha: feriados.length > 0, classe: "bg-amber-500" },
            { rotulo: "Bloqueio", ha: diasComBloqueio.length > 0, classe: "bg-aco" },
          ]
            .filter((l) => l.ha)
            .map((l) => (
              <span key={l.rotulo} className="inline-flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", l.classe)} aria-hidden />
                {l.rotulo}
              </span>
            ))}
        </div>
      ) : null}
    </div>
  );
}
