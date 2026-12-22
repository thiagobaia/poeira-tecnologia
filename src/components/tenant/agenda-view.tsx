"use client";

import {
  buscarAgendamentosDia,
  buscarResumoMes,
} from "@/actions/tenant/agenda";
import { AgendaASeguir } from "@/components/tenant/agenda-a-seguir";
import { AgendaCalendar } from "@/components/tenant/agenda-calendar";
import {
  AgendaDayList,
  type AgendaDiaItem,
  type VisaoAgenda,
} from "@/components/tenant/agenda-day-list";
import type { GavetaDados } from "@/actions/tenant/gaveta";
import { BloquearHorarioFolha, FolgaFolha } from "@/components/tenant/agenda-bloqueios";
import {
  AgendamentoGaveta,
  type GavetaModo,
  type GavetaPrefill,
} from "@/components/tenant/agendamento-gaveta";
import { Button } from "@/components/ui/button";
import { RowMenu } from "@/components/ui/row-menu";
import { PageHeader } from "@/components/ui/page-header";
import { formatarDataCurta, toDateKeyBR } from "@/lib/agenda-date";
import type { AgendaCalendarioConfig } from "@/lib/agenda-calendario";
import {
  getProximaDataSelecionavel,
  isDateKeyClosed,
  isDateKeyPast,
  isDateKeyViewable,
} from "@/lib/agenda-calendario";
import { cn } from "@/lib/cn";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { WhatsAppTemplatesConfig } from "@/lib/whatsapp-templates";
import { Ban, CalendarOff, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

type Option = { value: string; label: string; diasTrabalho?: string[] };

type ServicoOption = {
  id: string;
  nome: string;
  duracaoMinutos: number;
  preco: string;
};

type AgendaViewProps = {
  tenantSlug: string;
  basePath?: string;
  nicho?: string | null;
  profissionais: Option[];
  servicos: ServicoOption[];
  calendarioConfig: AgendaCalendarioConfig;
  whatsappTemplates: WhatsAppTemplatesConfig;
  duracaoMaximaMinutos: number;
  isPetshop?: boolean;
  subSegmento?: string | null;
  insights?: ReactNode;
};

function somarDias(dateKey: string, dias: number) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** De segunda a domingo. */
function semanaDe(dateKey: string) {
  const segunda = somarDias(dateKey, -((new Date(`${dateKey}T12:00:00Z`).getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
}

export function AgendaView({
  tenantSlug,
  basePath = "",
  nicho = null,
  profissionais,
  servicos,
  calendarioConfig,
  whatsappTemplates,
  duracaoMaximaMinutos,
  isPetshop = false,
  subSegmento = null,
  insights,
}: AgendaViewProps) {
  const today = new Date();
  const todayKey = toDateKeyBR(today);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [profissionalFiltroId, setProfissionalFiltroId] = useState("");
  const [resumoMes, setResumoMes] = useState({
    agendamentosPorDia: {} as Record<string, number>,
    diasComBloqueio: [] as string[],
    feriados: [] as Array<{ dateKey: string; nome: string }>,
  });
  const [agendamentosSemana, setAgendamentosSemana] = useState<AgendaDiaItem[]>([]);
  const [visao, setVisao] = useState<VisaoAgenda>("dia");
  const dias = useMemo(() => semanaDe(selectedDateKey), [selectedDateKey]);
  const inicioSemana = dias[0];
  const fimSemana = dias[6];
  const [gaveta, setGaveta] = useState<{ modo: GavetaModo; prefill: GavetaPrefill } | null>(
    null,
  );
  const [folha, setFolha] = useState<"bloquear" | "folga" | null>(null);
  const dadosGaveta: GavetaDados = {
    profissionais: profissionais.map((p) => ({
      value: p.value,
      label: p.label,
      diasTrabalho: p.diasTrabalho ?? [],
    })),
    servicos,
    servicosEstadia: [],
    calendarioConfig,
    duracaoMaximaMinutos,
    isPetshop,
    nicho,
    subSegmento,
    whatsappTemplates,
  };
  const [loadingMes, startLoadMes] = useTransition();
  const [loadingSemana, startLoadSemana] = useTransition();

  const loadMes = useCallback(() => {
    startLoadMes(async () => {
      const resumo = await buscarResumoMes(
        tenantSlug,
        year,
        month,
        profissionalFiltroId || undefined,
      );
      setResumoMes(resumo);
    });
  }, [tenantSlug, year, month, profissionalFiltroId]);

  const loadSemana = useCallback(() => {
    startLoadSemana(async () => {
      const items = await buscarAgendamentosDia(
        tenantSlug,
        inicioSemana,
        profissionalFiltroId || undefined,
        fimSemana,
      );
      setAgendamentosSemana(items);
    });
  }, [tenantSlug, inicioSemana, fimSemana, profissionalFiltroId]);

  useEffect(() => {
    loadMes();
  }, [loadMes]);

  useEffect(() => {
    loadSemana();
  }, [loadSemana]);

  const handleRefresh = useCallback(() => {
    loadMes();
    loadSemana();
  }, [loadMes, loadSemana]);

  const fecharGaveta = useCallback(() => setGaveta(null), []);

  function handleChangeMonth(nextYear: number, nextMonth: number) {
    setYear(nextYear);
    setMonth(nextMonth);
  }

  function handleSelectDate(dateKey: string) {
    if (!isDateKeyViewable(dateKey, calendarioConfig, todayKey)) {
      return;
    }
    setSelectedDateKey(dateKey);
  }

  /** Vai pro dia pedido, trazendo o mês junto quando ele vira. */
  function irParaDia(dateKey: string) {
    if (!isDateKeyViewable(dateKey, calendarioConfig, todayKey)) return false;
    const [y, m] = dateKey.split("-").map(Number);
    setYear(y);
    setMonth(m);
    setSelectedDateKey(dateKey);
    return true;
  }

  // Pula os dias fechados (domingo, por exemplo) em até duas semanas.
  function mudarDia(passo: number) {
    if (visao === "semana") {
      const alvo = somarDias(selectedDateKey, passo * 7);
      // O mesmo dia da outra semana; se estiver fechado, o primeiro que abre.
      [alvo, ...semanaDe(alvo)].some(irParaDia);
      return;
    }
    const d = new Date(`${selectedDateKey}T12:00:00Z`);
    for (let i = 0; i < 14; i++) {
      d.setUTCDate(d.getUTCDate() + passo);
      if (irParaDia(d.toISOString().slice(0, 10))) return;
    }
  }

  const podeCriarAgendamento = !isDateKeyPast(selectedDateKey, todayKey);

  function handleNovoAgendamento(em?: { hora: string; dateKey: string; profissionalId?: string }) {
    const dia = em?.dateKey ?? selectedDateKey;
    if (isDateKeyPast(dia, todayKey)) {
      toast.error("Não é possível agendar em datas passadas.");
      return;
    }

    const proximaData = getProximaDataSelecionavel(
      dia,
      calendarioConfig,
      todayKey,
    );
    if (proximaData !== selectedDateKey) {
      setSelectedDateKey(proximaData);
    }
    setGaveta({
      modo: "novo",
      prefill: {
        dateKey: proximaData,
        profissionalId: em?.profissionalId ?? (profissionalFiltroId || undefined),
        horaInicio: em?.hora,
      },
    });
  }

  function handleEditar(agendamento: AgendaDiaItem) {
    setGaveta({
      modo: "editar",
      prefill: {
        agendamento: {
          id: agendamento.id,
          clienteNome: agendamento.pet?.nome
            ? `${agendamento.pet.nome} · ${agendamento.clienteNome}`
            : agendamento.clienteNome,
          servicoNome: agendamento.servicoNome,
          profissionalId: agendamento.profissionalId,
          profissionalNome: agendamento.profissionalNome,
          servicoIds: agendamento.servicoIds?.length
            ? agendamento.servicoIds
            : agendamento.servicoId
              ? [agendamento.servicoId]
              : [],
          dateKey: agendamento.dateKey,
          horaInicio: agendamento.horaInicio,
        },
      },
    });
  }

  return (
    <>
      <PageHeader
        title="Agenda"
        actions={
          <>
            <Button type="button" variant="secondary" className="whitespace-nowrap max-sm:flex-1 max-sm:px-3 max-sm:text-sm" onClick={() => setFolha("bloquear")}>
              <Ban className="mr-2 h-4 w-4" />
              Bloquear horário
            </Button>
            {/* Visível também no celular: feriado não pode ficar escondido no menu. */}
            <Button type="button" variant="secondary" className="whitespace-nowrap max-sm:flex-1 max-sm:px-3 max-sm:text-sm" onClick={() => setFolha("folga")}>
              <CalendarOff className="mr-2 h-4 w-4" />
              Folga ou feriado
            </Button>
            <RowMenu
              label="Mais opções da agenda"
              className="max-sm:-order-1"
              itens={[
                {
                  label: "Horário de funcionamento",
                  href: resolveTenantHref(basePath, "/configuracoes?tab=horario"),
                },
              ]}
            />
            <Button
              type="button"
              onClick={() => handleNovoAgendamento()}
              aria-disabled={!podeCriarAgendamento}
              className={cn("max-sm:-order-2 max-sm:w-[calc(100%-3.5rem)]", !podeCriarAgendamento && "pointer-events-auto opacity-50")}
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo agendamento
            </Button>
          </>
        }
        tabs={
          profissionais.length > 1 ? (
            <div role="tablist" aria-label="Filtrar por profissional" className="painel-abas">
              <button
                type="button"
                role="tab"
                aria-selected={profissionalFiltroId === ""}
                className="painel-aba"
                onClick={() => setProfissionalFiltroId("")}
              >
                Todos
              </button>
              {profissionais.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={profissionalFiltroId === item.value}
                  className="painel-aba"
                  onClick={() => setProfissionalFiltroId(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null
        }
      />

      {insights ? <div className="mb-6">{insights}</div> : null}

      <AgendaDayList
        tenantSlug={tenantSlug}
        dateLabel={formatarDataCurta(selectedDateKey).replace(/ de \d{4}$/, "")}
        dateKey={selectedDateKey}
        dias={dias}
        diaFechado={(d) => isDateKeyClosed(d, calendarioConfig.diasAbertos)}
        visao={visao}
        onVisao={setVisao}
        agendamentos={agendamentosSemana}
        whatsappTemplates={whatsappTemplates}
        onEditar={handleEditar}
        profissionais={profissionalFiltroId ? profissionais.filter((p) => p.value === profissionalFiltroId) : profissionais}
        onDia={irParaDia}
        onMudarDia={mudarDia}
        onHoje={() => irParaDia(todayKey)}
        onMarcarEm={(hora, dateKey, profissionalId) => handleNovoAgendamento({ hora, dateKey, profissionalId })}
        onNovoAgendamento={() => handleNovoAgendamento()}
        podeCriarAgendamento={podeCriarAgendamento}
        onRefresh={handleRefresh}
        loading={loadingSemana}
        lateral={(abrir) => (
          <>
            <AgendaASeguir agendamentos={agendamentosSemana} dateKey={selectedDateKey} onAbrir={abrir} />
            <div className={cn("min-w-0", loadingMes && "opacity-60")}>
              <AgendaCalendar
                compact
                year={year}
                month={month}
                selectedDateKey={selectedDateKey}
                agendamentosPorDia={resumoMes.agendamentosPorDia}
                diasComBloqueio={resumoMes.diasComBloqueio}
                feriados={resumoMes.feriados}
                calendarioConfig={calendarioConfig}
                onSelectDate={handleSelectDate}
                onChangeMonth={handleChangeMonth}
              />
            </div>
          </>
        )}
      />

      {gaveta ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo={gaveta.modo}
          prefill={gaveta.prefill}
          dados={dadosGaveta}
          onClose={fecharGaveta}
          onSuccess={handleRefresh}
        />
      ) : null}

      {folha === "bloquear" ? (
        <BloquearHorarioFolha
          tenantSlug={tenantSlug}
          dateKey={selectedDateKey}
          profissionais={profissionais}
          profissionalInicial={profissionalFiltroId}
          onClose={() => setFolha(null)}
          onFeito={handleRefresh}
        />
      ) : null}

      {folha === "folga" ? (
        <FolgaFolha
          tenantSlug={tenantSlug}
          profissionais={profissionais}
          onClose={() => setFolha(null)}
          onFeito={handleRefresh}
        />
      ) : null}
    </>
  );
}
