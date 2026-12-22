"use client";

import {
  atualizarStatusAgendamento,
  type AgendaWhatsAppContext,
} from "@/actions/tenant/agenda";
import { AgendaGrade, type ColunaGrade, type ProfissionalGrade } from "@/components/tenant/agenda-grade";
import { AgendaDetalheSheet } from "@/components/tenant/agenda-detalhe-sheet";
import {
  CancelarHorarioDialog,
  ConcluirFolha,
  type CancelarAlvo,
  type ConcluirAlvo,
} from "@/components/tenant/agendamento-acoes";
import { WhatsAppNotificarModal } from "@/components/tenant/whatsapp-notificar-modal";
import { Button } from "@/components/ui/button";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { formatarDataCurta, getDiaSemanaFromDateKey, toDateKeyBR } from "@/lib/agenda-date";
import { STATUS_AGENDAMENTO_LABELS } from "@/lib/agenda-status";
import { AGENDA_STATUS_STRIPE } from "@/lib/agenda-status-visual";
import { formatarMoeda } from "@/lib/format";
import type { StatusAgendamento } from "@/generated/prisma/client";
import type { PetResumoAgendamento } from "@/lib/petshop-agendamento";
import { PetAlertaIcone } from "@/components/tenant/pets/pet-alerta-inline";
import {
  TurnoCard,
  TurnoSheet,
  type TurnoAgenda,
} from "@/components/tenant/agenda-turno";
import { agruparTurnos } from "@/lib/passeio-turno";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { PanelRows } from "@/components/ui/panel";
import { RowMenu } from "@/components/ui/row-menu";
import {
  montarMensagemWhatsAppAgendamento,
  type WhatsAppTemplatesConfig,
} from "@/lib/whatsapp-templates";
import { CalendarOff, ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

export type ServicoDetalheAgenda = {
  id: string;
  nome: string;
  valor: number;
  duracaoMinutos: number;
  cobertoPlano: boolean;
};

export type AgendaDiaItem = {
  id: string;
  horario: string;
  horaInicio: string;
  clienteNome: string;
  clienteTelefone: string;
  servicoNome: string;
  servicoDuracaoMinutos: number;
  servicoIds: string[];
  servicosDetalhe: ServicoDetalheAgenda[];
  profissionalNome: string;
  profissionalId: string;
  servicoId: string | null;
  status: StatusAgendamento;
  dataHoraInicio: string;
  dateKey: string;
  precoCobrado: string;
  pet: PetResumoAgendamento | null;
  /** Passeio em grupo: capacidade do serviço (> 1 agrupa o turno). */
  capacidadeTurno?: number;
};

export type VisaoAgenda = "dia" | "semana" | "lista";
const VISOES: { id: VisaoAgenda; nome: string }[] = [
  { id: "dia", nome: "Dia" },
  { id: "semana", nome: "Semana" },
  { id: "lista", nome: "Lista" },
];
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

type AgendaDayListProps = {
  tenantSlug: string;
  dateLabel: string;
  dateKey: string;
  /** Colunas da grade (já filtradas pela aba do topo). */
  profissionais: ProfissionalGrade[];
  onMudarDia: (dias: number) => void;
  onHoje: () => void;
  onDia: (dateKey: string) => void;
  onMarcarEm: (hora: string, dateKey: string, profissionalId?: string) => void;
  visao: VisaoAgenda;
  onVisao: (visao: VisaoAgenda) => void;
  /** Os sete dias da semana aberta. */
  dias: string[];
  diaFechado: (dateKey: string) => boolean;
  /** A semana inteira, com os cancelados. */
  agendamentos: AgendaDiaItem[];
  /** Coluna ao lado (calendário e o que vem a seguir). */
  lateral: (abrir: (item: AgendaDiaItem) => void) => ReactNode;
  whatsappTemplates: WhatsAppTemplatesConfig;
  onEditar: (agendamento: AgendaDiaItem) => void;
  onNovoAgendamento: () => void;
  podeCriarAgendamento?: boolean;
  onRefresh?: () => void;
  loading?: boolean;
};

function StatusSelo({ status }: { status: StatusAgendamento }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-foreground">
      <span className="size-2 rounded-full" style={{ background: AGENDA_STATUS_STRIPE[status] }} aria-hidden />
      {STATUS_AGENDAMENTO_LABELS[status]}
    </span>
  );
}

/** Quem aparece na grade: a equipe e quem saiu dela mas ainda tem horário no dia. */
function profissionaisDoDia(profissionais: ProfissionalGrade[], ativos: AgendaDiaItem[]): ProfissionalGrade[] {
  const lista = [...profissionais];
  for (const a of ativos) {
    if (!lista.some((p) => p.value === a.profissionalId)) lista.push({ value: a.profissionalId, label: a.profissionalNome });
  }
  return lista;
}

export function cancelarAlvoDe(item: AgendaDiaItem): CancelarAlvo {
  return {
    id: item.id,
    clienteNome: item.pet?.nome ? `${item.pet.nome} (${item.clienteNome})` : item.clienteNome,
    dateKey: item.dateKey,
    horaInicio: item.horaInicio,
  };
}

export function concluirAlvoDe(item: AgendaDiaItem): ConcluirAlvo {
  const temPlano = item.servicosDetalhe.some((s) => s.cobertoPlano);
  return {
    id: item.id,
    clienteId: "",
    clienteNome: item.pet?.nome ? `${item.pet.nome} · ${item.clienteNome}` : item.clienteNome,
    servicoNome: item.servicoNome,
    valor: Number(item.precoCobrado),
    coberto: temPlano ? "Coberto pelo plano ou pacote do cliente (usa 1 sessão)." : null,
  };
}

/** Uma linha por horário: toca pra abrir; o menu remarca ou cancela direto. */
function LinhaAgendamento({
  agendamento,
  onSelect,
  onRemarcar,
  onCancelar,
}: {
  agendamento: AgendaDiaItem;
  onSelect: (agendamento: AgendaDiaItem) => void;
  onRemarcar: (agendamento: AgendaDiaItem) => void;
  onCancelar: (agendamento: AgendaDiaItem) => void;
}) {
  const { pet, status } = agendamento;
  const aberto = status !== "CANCELADO" && status !== "COMPARECEU";
  const nome = pet?.nome ?? agendamento.clienteNome;
  return (
    <li className={cn("flex items-center gap-1 pr-3", status === "CANCELADO" && "opacity-60")}>
      <button
        type="button"
        onClick={() => onSelect(agendamento)}
        aria-label={`Agendamento de ${nome} às ${agendamento.horaInicio}`}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pl-5 text-left sm:gap-4"
      >
        <span className="w-12 shrink-0 text-[15px] font-semibold tabular-nums text-foreground">{agendamento.horaInicio}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className={cn("truncate font-semibold text-foreground", status === "CANCELADO" && "line-through")}>{nome}</span>
            {pet ? <PetAlertaIcone alergias={pet.alergias} observacoes={pet.observacoes} /> : null}
          </span>
          <span className="block truncate text-sm text-aco">
            {agendamento.servicoNome} · {agendamento.profissionalNome}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="font-semibold tabular-nums text-foreground">{formatarMoeda(Number(agendamento.precoCobrado))}</span>
          <StatusSelo status={status} />
        </span>
      </button>
      {aberto ? (
        <RowMenu
          label={`Opções de ${nome}`}
          itens={[
            { label: "Remarcar", onSelect: () => onRemarcar(agendamento) },
            { label: "Cancelar", destrutivo: true, onSelect: () => onCancelar(agendamento) },
          ]}
        />
      ) : null}
    </li>
  );
}

export function AgendaDayList({
  tenantSlug,
  dateLabel,
  dateKey,
  profissionais,
  onMudarDia,
  onHoje,
  onDia,
  onMarcarEm,
  visao,
  onVisao,
  dias,
  diaFechado,
  agendamentos,
  lateral,
  whatsappTemplates,
  onEditar,
  onNovoAgendamento,
  podeCriarAgendamento = true,
  onRefresh,
  loading,
}: AgendaDayListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedAgendamento, setSelectedAgendamento] =
    useState<AgendaDiaItem | null>(null);
  const [whatsAppPrompt, setWhatsAppPrompt] =
    useState<AgendaWhatsAppContext | null>(null);
  const [verCancelados, setVerCancelados] = useState(false);
  const [turnoAberto, setTurnoAberto] = useState<TurnoAgenda | null>(null);
  const [cancelarAlvo, setCancelarAlvo] = useState<CancelarAlvo | null>(null);
  const [concluirAlvo, setConcluirAlvo] = useState<ConcluirAlvo | null>(null);

  function aposAcao() {
    setSelectedAgendamento(null);
    onRefresh?.();
    router.refresh();
  }


  // Cancelado não ocupa o dia: fica fora da conta e da grade, como no calendário.
  const daSemana = agendamentos.filter((a) => a.status !== "CANCELADO");
  const ativos = daSemana.filter((a) => a.dateKey === dateKey);
  const cancelados = agendamentos.filter((a) => a.status === "CANCELADO" && (visao === "semana" || a.dateKey === dateKey));
  // Passeio em grupo vira um bloco só; o resto segue uma linha por agendamento.
  const blocos = agruparTurnos(ativos);

  function handleStatus(agendamentoId: string, status: StatusAgendamento) {
    startTransition(async () => {
      const result = await atualizarStatusAgendamento(
        tenantSlug,
        agendamentoId,
        status,
      );

      if (result.success) {
        const envio = result.whatsappEnvio;

        if (envio?.sessaoPerdida) {
          toast.warning(
            "WhatsApp desconectado — reconecte em Configurações > WhatsApp",
          );
        } else if (envio?.sucesso) {
          toast.success("Cliente avisado no WhatsApp");
        } else if (envio?.automatico && !envio.sucesso) {
          toast.warning("WhatsApp indisponível — avise manualmente");
        }

        if (result.whatsapp) {
          if (!envio?.sucesso) {
            toast.success(result.message, {
              duration: 8000,
              action: {
                label: "Avisar o cliente",
                onClick: () => setWhatsAppPrompt(result.whatsapp!),
              },
            });
          }
        } else if (!envio?.sucesso) {
          toast.success(result.message);
        }

        setSelectedAgendamento((current) =>
          current?.id === agendamentoId ? null : current,
        );
        onRefresh?.();
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  const hojeKey = toDateKeyBR(new Date());
  const naSemana = visao === "semana";
  const mostrados = naSemana ? daSemana : ativos;
  const previsto = mostrados.reduce((t, a) => t + (a.status === "FALTOU" ? 0 : Number(a.precoCobrado)), 0);
  const contagem = `${mostrados.length} ${mostrados.length === 1 ? "horário" : "horários"} · ${formatarMoeda(previsto).replace(/,\d{2}$/, "")}`;
  const comGrade = visao !== "lista" && profissionais.length > 0;
  const semanaDe = (k: string) => new Date(`${k}T12:00:00Z`).getUTCDay();
  const quantosEm = (k: string) => daSemana.filter((a) => a.dateKey === k).length;

  const colunas: ColunaGrade[] = naSemana
    ? dias
        // Dia fechado e vazio não gasta espaço na semana.
        .filter((d) => !diaFechado(d) || quantosEm(d) > 0)
        .map((d) => ({
          id: d,
          dateKey: d,
          profissionalId: profissionais.length === 1 ? profissionais[0].value : undefined,
          cabecalho: (
            <button type="button" onClick={() => { onDia(d); onVisao("dia"); }} aria-label={`Abrir ${formatarDataCurta(d)}`} className="linha-folha flex w-full flex-col items-center gap-1 px-1 py-3">
              <span className="text-sm text-aco">{SEMANA_CURTA[semanaDe(d)]}</span>
              <span className={cn("grid size-10 place-items-center rounded-full text-xl tracking-[-0.03em] tabular-nums", d === hojeKey && "bg-foreground text-background")}>{Number(d.slice(8))}</span>
              <span className="text-xs tabular-nums text-aco">{quantosEm(d) || "livre"}</span>
            </button>
          ),
        }))
    : profissionaisDoDia(profissionais, ativos).map((p) => {
        const total = ativos.filter((a) => a.profissionalId === p.value).length;
        return {
          id: p.value,
          dateKey,
          profissionalId: p.value,
          fechada: p.diasTrabalho?.length && !p.diasTrabalho.includes(getDiaSemanaFromDateKey(dateKey)) ? "Não atende neste dia" : undefined,
          cabecalho: (
            <div className="flex items-center justify-center gap-2.5 px-3 py-4">
              <AvatarIniciais nome={p.label} />
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium text-foreground">{p.label}</span>
                <span className="block text-sm text-aco">{total === 0 ? "Livre" : `${total} ${total === 1 ? "horário" : "horários"}`}</span>
              </span>
            </div>
          ),
        };
      });
  const linha = (item: AgendaDiaItem) => (
    <LinhaAgendamento
      key={item.id}
      agendamento={item}
      onSelect={setSelectedAgendamento}
      onRemarcar={onEditar}
      onCancelar={(a) => setCancelarAlvo(cancelarAlvoDe(a))}
    />
  );

  return (
    <>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_292px] xl:items-start">
      <div className="order-last grid min-w-0 gap-4 md:max-xl:grid-cols-2">{lateral(setSelectedAgendamento)}</div>
      <section className="agenda-folha min-w-0 overflow-hidden rounded-[28px]" aria-label="Agenda">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 py-5 sm:px-6">
          <button type="button" onClick={() => onMudarDia(-1)} aria-label={naSemana ? "Semana anterior" : "Dia anterior"} className="cartao-icone cartao-seta grid size-11 place-items-center rounded-full">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={() => onMudarDia(1)} aria-label={naSemana ? "Próxima semana" : "Próximo dia"} className="cartao-icone cartao-seta -ml-1.5 grid size-11 place-items-center rounded-full">
            <ChevronRight className="size-5" aria-hidden />
          </button>
          <div className={cn("min-w-[17.5rem] flex-1 max-sm:order-first max-sm:w-full max-sm:flex-none", loading && "opacity-60")} aria-live="polite">
            <h2 className="truncate text-[26px] leading-tight tracking-[-0.04em] text-foreground first-letter:uppercase">
              {naSemana ? `${Number(dias[0].slice(8))} a ${formatarDataCurta(dias[6]).replace(/^[^,]*,\s*| de \d{4}$/g, "")}` : dateLabel}
            </h2>
            <p className="text-[15px] tabular-nums opacity-70">{loading && agendamentos.length === 0 ? "Carregando..." : contagem}</p>
          </div>
          <button type="button" onClick={onHoje} className="btn-suave max-sm:ml-auto">
            Hoje
          </button>
          <div role="group" aria-label="Como ver a agenda" className="painel-abas flex max-md:!hidden">
            {VISOES.map((v) => (
              <button key={v.id} type="button" aria-pressed={visao === v.id} onClick={() => onVisao(v.id)} className="painel-aba">
                {v.nome}
              </button>
            ))}
          </div>
        </div>

        {/* A semana em dias: toca pra trocar. */}
        <div className={cn("grid grid-cols-7 gap-1 px-3 pb-5 sm:gap-2 sm:px-6", naSemana && "md:hidden")} role="group" aria-label="Dias da semana">
          {dias.map((d) => {
            const fechado = diaFechado(d) && quantosEm(d) === 0;
            return (
              <button
                key={d}
                type="button"
                disabled={fechado}
                aria-pressed={d === dateKey}
                aria-label={formatarDataCurta(d)}
                onClick={() => onDia(d)}
                className={cn("escolha-bloco !min-h-0 !gap-0.5 !px-1 !py-2.5", fechado && "opacity-45")}
              >
                <span className="text-xs font-normal opacity-75 sm:text-sm">{SEMANA_CURTA[semanaDe(d)]}</span>
                <span className={cn("text-xl font-normal leading-tight tracking-[-0.03em] tabular-nums sm:text-2xl", d === hojeKey && "underline decoration-[var(--pop)] decoration-[3px] underline-offset-4")}>{Number(d.slice(8))}</span>
                <span className={cn("mt-1 text-xs font-normal tabular-nums opacity-75", fechado && "max-sm:invisible")}>{fechado ? "fechado" : quantosEm(d) || "livre"}</span>
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-[28px] bg-surface">
        {comGrade ? (
          <div className="max-md:hidden">
            <AgendaGrade
              agendamentos={mostrados}
              colunas={colunas}
              onAbrir={setSelectedAgendamento}
              onAbrirTurno={setTurnoAberto}
              onMarcar={onMarcarEm}
            />
          </div>
        ) : null}

        <div className={cn(comGrade && "md:hidden")}>
          {loading && agendamentos.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-aco">Carregando agendamentos...</p>
          ) : ativos.length === 0 ? (
            <EmptyState
              icone={<CalendarOff />}
              titulo="Nenhum agendamento neste dia"
              texto={podeCriarAgendamento ? "Marque o primeiro horário deste dia." : "Esse dia já passou."}
              acao={
                podeCriarAgendamento ? (
                  <Button type="button" onClick={onNovoAgendamento}>
                    Marcar neste dia
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <PanelRows>
              {blocos.map((bloco) =>
                bloco.tipo === "turno" ? (
                  <li key={bloco.chave}>
                    <TurnoCard
                      turno={bloco}
                      onSelect={setTurnoAberto}
                      onAbrirPet={setSelectedAgendamento}
                      onRemarcar={onEditar}
                      onCancelar={(item) => setCancelarAlvo(cancelarAlvoDe(item))}
                    />
                  </li>
                ) : (
                  linha(bloco.item)
                ),
              )}
            </PanelRows>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4">
          {(["CONFIRMADO", "AGUARDANDO", "COMPARECEU", "FALTOU"] as const).map((status) => (
            <StatusSelo key={status} status={status} />
          ))}
          {cancelados.length > 0 ? (
            <button
              type="button"
              aria-expanded={verCancelados}
              onClick={() => setVerCancelados((v) => !v)}
              className="min-h-9 text-[13px] font-medium text-aco underline-offset-4 hover:underline sm:ml-auto"
            >
              {verCancelados ? "Esconder" : "Ver"} {cancelados.length}{" "}
              {cancelados.length === 1 ? "cancelado" : "cancelados"}
            </button>
          ) : null}
        </div>
        {verCancelados && cancelados.length > 0 ? (
          <PanelRows className="border-t border-border">{cancelados.map(linha)}</PanelRows>
        ) : null}
        </div>
      </section>
      </div>

      <TurnoSheet
        turno={turnoAberto}
        onClose={() => setTurnoAberto(null)}
        onAbrirPet={(item) => {
          setTurnoAberto(null);
          setSelectedAgendamento(item);
        }}
      />

      <AgendaDetalheSheet
          tenantSlug={tenantSlug}
        agendamento={selectedAgendamento}
        isPending={isPending}
        onClose={() => setSelectedAgendamento(null)}
        onStatus={handleStatus}
        onRemarcar={onEditar}
        onCancelar={(item) => setCancelarAlvo(cancelarAlvoDe(item))}
        onConcluir={(item) => setConcluirAlvo(concluirAlvoDe(item))}
      />

      {cancelarAlvo ? (
        <CancelarHorarioDialog
          tenantSlug={tenantSlug}
          alvo={cancelarAlvo}
          templates={whatsappTemplates}
          onClose={() => setCancelarAlvo(null)}
          onCancelado={aposAcao}
        />
      ) : null}

      {concluirAlvo ? (
        <ConcluirFolha
          tenantSlug={tenantSlug}
          alvo={concluirAlvo}
          onClose={() => setConcluirAlvo(null)}
          onConcluido={aposAcao}
        />
      ) : null}

      {whatsAppPrompt ? (
        <WhatsAppNotificarModal
          tenantSlug={tenantSlug}
          nome={whatsAppPrompt.dados.nome}
          telefone={whatsAppPrompt.dados.telefone}
          mensagemInicial={montarMensagemWhatsAppAgendamento(
            whatsAppPrompt.tipo,
            whatsappTemplates,
            whatsAppPrompt.dados,
          )}
          titulo="Avisar o cliente"
          onClose={() => setWhatsAppPrompt(null)}
        />
      ) : null}
    </>
  );
}
