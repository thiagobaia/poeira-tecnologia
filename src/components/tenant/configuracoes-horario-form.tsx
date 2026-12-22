"use client";

import {
  salvarHorarioConfig,
  salvarHorarioFuncionamento,
  type ConfiguracaoActionState,
} from "@/actions/tenant/configuracoes";
import {
  FieldGroupAccordion,
  FieldGroupList,
} from "@/components/tenant/configuracoes-tabs";
import { SaveFormButton } from "@/components/ui/save-form-button";
import { Switch } from "@/components/ui/switch";
import { naRegua } from "@/lib/regua-dia";
import { DIAS_SEMANA, DIA_SEMANA_LABELS } from "@/lib/dia-semana";
import type { HorarioConfigData } from "@/lib/horario-config";
import type { DiaSemana } from "@/generated/prisma/client";
import { dateToTimeString } from "@/lib/validations/profissional";
import {
  ANTECEDENCIA_MINIMA_OPCOES,
  DURACAO_MAXIMA_OPCOES,
  INTERVALO_ATENDIMENTO_OPCOES,
  LIMITE_MAXIMO_DIAS_OPCOES,
  TOLERANCIA_ATRASO_OPCOES,
} from "@/lib/validations/horario-config";
import {
  INTERVALO_RETORNO_DIAS_LABELS,
  INTERVALO_RETORNO_DIAS_VALUES,
} from "@/lib/petshop";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: ConfiguracaoActionState = {
  success: false,
  message: "",
};

type HorarioDia = {
  ativo: boolean;
  horaInicio: string;
  horaFim: string;
};

type ConfiguracoesHorarioFormProps = {
  tenantSlug: string;
  horarios: Array<{
    diaSemana: DiaSemana;
    horaInicio: Date;
    horaFim: Date;
  }>;
  horarioConfig: HorarioConfigData;
  isPetshop?: boolean;
  nicho?: string | null;
};

function buildInitialHorarios(
  horarios: ConfiguracoesHorarioFormProps["horarios"],
): Record<DiaSemana, HorarioDia> {
  const map = {} as Record<DiaSemana, HorarioDia>;

  for (const dia of DIAS_SEMANA) {
    const existente = horarios.find((item) => item.diaSemana === dia);
    map[dia] = {
      ativo: Boolean(existente),
      horaInicio: existente ? dateToTimeString(existente.horaInicio) : "09:00",
      horaFim: existente ? dateToTimeString(existente.horaFim) : "19:00",
    };
  }

  return map;
}

function formatIntervaloLabel(minutos: number) {
  return minutos === 0 ? "Sem descanso" : `${minutos} min`;
}

function formatAntecedenciaLabel(horas: number) {
  return horas === 0 ? "Sem limite" : `${horas}h`;
}

function formatLimiteDiasLabel(dias: number) {
  return dias === 0 ? "Sem limite" : `${dias} dias`;
}

function formatToleranciaLabel(minutos: number) {
  return minutos === 0 ? "Sem tolerância" : `${minutos} min`;
}

function formatDuracaoMaximaLabel(minutos: number) {
  const labels: Record<number, string> = {
    0: "Sem limite",
    30: "30 min",
    60: "1h",
    90: "1h30",
    120: "2h",
    150: "2h30",
    180: "3h",
    240: "4h",
  };
  return labels[minutos] ?? `${minutos} min`;
}

function preposicaoDiaSemana(dia: DiaSemana) {
  return dia === "SAB" || dia === "DOM" ? "no" : "na";
}

function nomeDiaSemana(dia: DiaSemana) {
  return DIA_SEMANA_LABELS[dia].toLowerCase();
}

/** Uma regra por bloco: a pergunta em cima, a resposta grande embaixo. */
function Regra({ nome, titulo, valor, opcoes, rotulo }: { nome: string; titulo: string; valor: number; opcoes: readonly number[]; rotulo: (v: number) => string }) {
  return (
    <label className="block cursor-pointer rounded-[22px] bg-[var(--trilho)] px-5 pb-3 pt-5">
      <span className="block text-sm text-aco">{titulo}</span>
      <select name={nome} defaultValue={valor} className="config-resposta">
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {rotulo(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

function RegrasAgendamentoForm({
  tenantSlug,
  horarioConfig,
  isPetshop = false,
}: {
  tenantSlug: string;
  horarioConfig: HorarioConfigData;
  isPetshop?: boolean;
}) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    salvarHorarioConfig.bind(null, tenantSlug),
    initialState,
  );
  const [dirty, setDirty] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [horarioAlmocoAtivo, setHorarioAlmocoAtivo] = useState(
    horarioConfig.horarioAlmocoAtivo,
  );
  const [horarioAlmocoInicio, setHorarioAlmocoInicio] = useState(
    horarioConfig.horarioAlmocoInicio ?? "12:00",
  );
  const [horarioAlmocoFim, setHorarioAlmocoFim] = useState(
    horarioConfig.horarioAlmocoFim ?? "13:00",
  );

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setSaveTrigger((current) => current + 1);
      setDirty(false);
      router.refresh();
      return;
    }
    toast.error(state.message);
  }, [state, router]);

  function alternarHorarioAlmoco() {
    setHorarioAlmocoAtivo((current) => !current);
    setDirty(true);
  }

  return (
    <form
      action={formAction}
      className="grid gap-6"
      onChange={() => setDirty(true)}
    >
      <input type="hidden" name="horarioAlmocoAtivo" value={horarioAlmocoAtivo ? "true" : "false"} />
      <div className={isPetshop ? "grid gap-2 md:grid-cols-2" : "grid gap-2 md:grid-cols-2 md:[&>:last-child]:col-span-2"}>
        <div className="rounded-[22px] bg-[var(--trilho)] p-5 md:col-span-2">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <label className="flex flex-1 cursor-pointer items-center gap-4">
              <Switch checked={horarioAlmocoAtivo} onCheckedChange={alternarHorarioAlmoco} />
              <span>
                <span className="block text-[15px] font-medium">Parar pro almoço</span>
                <span className="block text-sm text-aco">Ninguém consegue marcar nesse horário</span>
              </span>
            </label>
            {horarioAlmocoAtivo ? (
              <span className="flex items-center gap-2 text-[15px] text-aco">
                <input name="horarioAlmocoInicio" type="time" aria-label="Início do almoço" value={horarioAlmocoInicio} onChange={(event) => setHorarioAlmocoInicio(event.target.value)} className="config-hora" />
                até
                <input name="horarioAlmocoFim" type="time" aria-label="Fim do almoço" value={horarioAlmocoFim} onChange={(event) => setHorarioAlmocoFim(event.target.value)} className="config-hora" />
              </span>
            ) : (
              <>
                <input type="hidden" name="horarioAlmocoInicio" value="" />
                <input type="hidden" name="horarioAlmocoFim" value="" />
              </>
            )}
          </div>
          {state.fieldErrors?.horarioAlmocoInicio?.[0] ?? state.fieldErrors?.horarioAlmocoFim?.[0] ? (
            <p role="alert" className="mt-3 text-[15px] text-status-cancelado">{state.fieldErrors?.horarioAlmocoInicio?.[0] ?? state.fieldErrors?.horarioAlmocoFim?.[0]}</p>
          ) : null}
        </div>
        <Regra nome="intervaloEntreAtendimentos" titulo="Descanso entre um e outro" valor={horarioConfig.intervaloEntreAtendimentos} opcoes={INTERVALO_ATENDIMENTO_OPCOES} rotulo={formatIntervaloLabel} />
        <Regra nome="toleranciaAtrasoMinutos" titulo="Atraso aceito antes de virar falta" valor={horarioConfig.toleranciaAtrasoMinutos} opcoes={TOLERANCIA_ATRASO_OPCOES} rotulo={formatToleranciaLabel} />
        <Regra nome="antecedenciaMinimaHoras" titulo="Marcar com quanto tempo antes" valor={horarioConfig.antecedenciaMinimaHoras} opcoes={ANTECEDENCIA_MINIMA_OPCOES} rotulo={formatAntecedenciaLabel} />
        <Regra nome="limiteMaximoDias" titulo="Até quantos dias pra frente" valor={horarioConfig.limiteMaximoDias} opcoes={LIMITE_MAXIMO_DIAS_OPCOES} rotulo={formatLimiteDiasLabel} />
        <Regra nome="duracaoMaximaMinutos" titulo="Tempo máximo somando os serviços" valor={horarioConfig.duracaoMaximaMinutos} opcoes={DURACAO_MAXIMA_OPCOES} rotulo={formatDuracaoMaximaLabel} />
        {/* Sem a regra do banho são cinco: a última fecha a linha. */}
        {isPetshop ? (
          <Regra nome="intervaloRetornoDias" titulo="Sugerir o próximo banho em" valor={horarioConfig.intervaloRetornoDias} opcoes={INTERVALO_RETORNO_DIAS_VALUES} rotulo={(d) => INTERVALO_RETORNO_DIAS_LABELS[d as (typeof INTERVALO_RETORNO_DIAS_VALUES)[number]]} />
        ) : null}
      </div>

      <SaveFormButton
        isPending={isPending}
        isDirty={dirty}
        saveTrigger={saveTrigger}
        idleLabel="Salvar regras"
        className="justify-self-start"
      />
    </form>
  );
}

export function ConfiguracoesHorarioForm({
  tenantSlug,
  horarios,
  horarioConfig,
  isPetshop = false,
}: ConfiguracoesHorarioFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    salvarHorarioFuncionamento.bind(null, tenantSlug),
    initialState,
  );
  const [dirty, setDirty] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [horariosState, setHorariosState] = useState<Record<DiaSemana, HorarioDia>>(
    () => buildInitialHorarios(horarios),
  );
  const [accordionAberto, setAccordionAberto] = useState<string | null>("horario-funcionamento");

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setSaveTrigger((current) => current + 1);
      setDirty(false);
      router.refresh();
      return;
    }
    toast.error(state.message);
  }, [state, router]);

  function toggleDia(dia: DiaSemana) {
    setDirty(true);
    setHorariosState((current) => ({
      ...current,
      [dia]: { ...current[dia], ativo: !current[dia].ativo },
    }));
  }

  function updateHorario(
    dia: DiaSemana,
    field: "horaInicio" | "horaFim",
    value: string,
  ) {
    setDirty(true);
    setHorariosState((current) => ({
      ...current,
      [dia]: { ...current[dia], [field]: value },
    }));
  }

  return (
    <div className="space-y-6">
      <FieldGroupList
        openId={accordionAberto}
        onToggle={(id) =>
          setAccordionAberto((current) => (current === id ? null : id))
        }
      >
        <FieldGroupAccordion
          id="horario-funcionamento"
          title="Quando você abre"
          isFirst
        >
          <form
            action={formAction}
            className="space-y-4"
            onChange={() => setDirty(true)}
          >
            <ul className="grid gap-1">
              {DIAS_SEMANA.map((dia) => {
                const h = horariosState[dia];
                return (
                  <li key={dia} className="flex min-h-[60px] flex-wrap items-center gap-x-5 gap-y-2 py-1">
                    <label className="flex w-40 cursor-pointer items-center gap-3 text-[15px] font-medium">
                      <Switch checked={h.ativo} onCheckedChange={() => toggleDia(dia)} />
                      {DIA_SEMANA_LABELS[dia].replace("-feira", "")}
                    </label>
                    {h.ativo ? <input type="hidden" name={`horario_${dia}_ativo`} value="on" /> : null}
                    <span className="relative order-last h-3 w-full overflow-hidden rounded-full bg-[var(--trilho)] md:order-none md:w-auto md:flex-1" aria-hidden>
                      {h.ativo && naRegua(h.horaFim) > naRegua(h.horaInicio) ? (
                        <span className="absolute inset-y-0 rounded-full bg-[var(--accent)]" style={{ left: `${naRegua(h.horaInicio)}%`, right: `${100 - naRegua(h.horaFim)}%` }} />
                      ) : null}
                    </span>
                    {h.ativo ? (
                      <span className="ml-auto flex items-center gap-2 text-[15px] text-aco">
                        <input
                          type="time"
                          name={`horario_${dia}_inicio`}
                          value={h.horaInicio}
                          onChange={(event) => updateHorario(dia, "horaInicio", event.target.value)}
                          aria-label={`Abre ${preposicaoDiaSemana(dia)} ${nomeDiaSemana(dia)}`}
                          className="config-hora"
                        />
                        até
                        <input
                          type="time"
                          name={`horario_${dia}_fim`}
                          value={h.horaFim}
                          onChange={(event) => updateHorario(dia, "horaFim", event.target.value)}
                          aria-label={`Fecha ${preposicaoDiaSemana(dia)} ${nomeDiaSemana(dia)}`}
                          className="config-hora"
                        />
                      </span>
                    ) : (
                      <span className="ml-auto text-[15px] text-aco md:w-[272px] md:text-center">Fechado</span>
                    )}
                  </li>
                );
              })}
            </ul>

            <SaveFormButton
              isPending={isPending}
              isDirty={dirty}
              saveTrigger={saveTrigger}
              idleLabel="Salvar horário"
            />
          </form>
        </FieldGroupAccordion>

        <FieldGroupAccordion
          id="horario-regras"
          title="Regras pra marcar"
          isLast
        >
          <RegrasAgendamentoForm
            tenantSlug={tenantSlug}
            horarioConfig={horarioConfig}
            isPetshop={isPetshop}
          />
        </FieldGroupAccordion>
      </FieldGroupList>
    </div>
  );
}
