"use client";

import {
  buscarAtendimentosHoje,
  chamarCliente,
  marcarFaltouAtendimento,
  type AtendimentoItem,
  type AtendimentosHojeResult,
} from "@/actions/tenant/atendimentos";
import { AtendimentoCard } from "@/components/tenant/atendimento-card";
import { AgendamentoGaveta } from "@/components/tenant/agendamento-gaveta";
import {
  CancelarHorarioDialog,
  ConcluirFolha,
  type CancelarAlvo,
  type ConcluirAlvo,
} from "@/components/tenant/agendamento-acoes";
import { PortfolioAtalhoButton } from "@/components/tenant/portfolio/portfolio-atalho-button";
import { toDateKeyBR } from "@/lib/agenda-date";
import { Button } from "@/components/ui/button";
import { PremiumCardGrid } from "@/components/ui/premium-card";
import {
  matchesFiltroStatus,
  type FiltroStatusAtendimento,
  type StatusVisualAtendimento,
} from "@/lib/atendimento-status";
import { abasStatusAtendimento } from "@/lib/petshop-status-operacional";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { formatarMoeda } from "@/lib/format";
import { ChevronDown, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

const POLL_INTERVAL_MS = 30_000;

import type { ServicoOpcao } from "@/components/tenant/servicos-agendamento-selecao";

type Option = { value: string; label: string };

type AtendimentosViewProps = {
  titulo: string;
  tenantSlug: string;
  basePath: string;
  initialData: AtendimentosHojeResult;
  profissionais: Option[];
  servicos: ServicoOpcao[];
  duracaoMaximaMinutos: number;
  isPetshop?: boolean;
  isEstetica?: boolean;
  temPlanos?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
};

function isFinalizado(visual: StatusVisualAtendimento) {
  return (
    matchesFiltroStatus(visual, "concluidos") ||
    matchesFiltroStatus(visual, "cancelados")
  );
}

/** Quem já saiu da fila hoje. */
function ListaEncerrados({ titulo, itens, aberta }: { titulo: string; itens: AtendimentoItem[]; aberta: boolean }) {
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const aberto = escolha ?? aberta;

  return (
    <section className="cartao !p-2">
      <button type="button" onClick={() => setEscolha(!aberto)} aria-expanded={aberto} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[22px] px-4 text-left">
        <span className="text-xl font-medium tracking-[-0.03em]">{titulo}</span>
        <span className="flex items-center gap-3 text-[17px] tabular-nums text-aco">
          {itens.length}
          <ChevronDown className={cn("size-5 transition-transform", aberto && "rotate-180")} aria-hidden />
        </span>
      </button>
      {aberto ? (
        <ul className="pb-1">
          {itens.map((item) => (
            <li key={item.id} className="linha-folha grid min-h-16 grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[22px] px-4 py-2 md:grid-cols-[3.5rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_6rem]">
              <span className="text-[15px] tabular-nums text-aco">{item.horaInicio}</span>
              <span className="flex min-w-0 items-center gap-3">
                <AvatarIniciais nome={item.pet?.nome ?? item.clienteNome} className="max-sm:hidden" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{item.pet ? `${item.pet.nome} (${item.clienteNome})` : item.clienteNome}</span>
                  <span className="block truncate text-sm text-aco md:hidden">{item.servicoNome}</span>
                </span>
              </span>
              <span className="truncate text-[15px] text-aco max-md:hidden">{item.servicoNome}</span>
              <span className="truncate text-[15px] text-aco max-md:hidden">{item.profissionalNome}</span>
              <span className="text-right text-[15px] tabular-nums">{formatarMoeda(item.precoCobrado)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function AtendimentosView({
  titulo,
  tenantSlug,
  initialData,
  profissionais,
  servicos,
  isEstetica = false,
  temPlanos = false,
  nicho = null,
  subSegmento = null,
}: AtendimentosViewProps) {
  const searchParams = useSearchParams();
  const [data, setData] = useState(initialData);
  const [profissionalId, setProfissionalId] = useState("");
  const [filtroStatus, setFiltroStatus] =
    useState<FiltroStatusAtendimento>("todos");
  const [busca, setBusca] = useState("");
  const [buscaDebounced, setBuscaDebounced] = useState("");
  const [filaAberta, setFilaAberta] = useState(false);
  const [cancelarAlvo, setCancelarAlvo] = useState<CancelarAlvo | null>(null);
  const [concluir, setConcluir] = useState<{ alvo: ConcluirAlvo; item: AtendimentoItem } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const [isRefreshing, startRefresh] = useTransition();

  useEffect(() => {
    const timer = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(timer);
  }, [busca]);

  useEffect(() => {
    // Links antigos (?encaixe=1, ?presencial=1) e o novo (?chegou=1) abrem a
    // mesma gaveta "Chegou sem horário".
    if (
      searchParams.get("chegou") === "1" ||
      searchParams.get("encaixe") === "1" ||
      searchParams.get("presencial") === "1"
    ) {
      setFilaAberta(true);
    }
  }, [searchParams]);

  const carregar = useCallback(() => {
    startRefresh(async () => {
      const result = await buscarAtendimentosHoje(tenantSlug, {
        profissionalId: profissionalId || undefined,
        busca: buscaDebounced || undefined,
      });
      setData(result);
    });
  }, [tenantSlug, profissionalId, buscaDebounced]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  useEffect(() => {
    const interval = setInterval(carregar, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [carregar]);

  function handleConcluir(
    id: string,
    observacao?: string,
    extras?: string[],
  ) {
    const item = [...data.agendados, ...data.semHorario].find((i) => i.id === id);
    if (!item) return;
    const coberto = item.servicosDetalhe.some((s) => s.cobertoPlano);
    setConcluir({
      item,
      alvo: {
        id,
        clienteId: item.clienteId,
        clienteNome: item.pet ? `${item.pet.nome} · ${item.clienteNome}` : item.clienteNome,
        servicoNome: item.servicoNome,
        valor: item.precoCobrado,
        coberto: coberto
          ? item.planoAtivo
            ? `Usa 1 sessão de "${item.planoAtivo.nome}"${
                item.planoAtivo.sessoesTotal != null
                  ? ` (${item.planoAtivo.sessoesRestantes} de ${item.planoAtivo.sessoesTotal})`
                  : ""
              }.`
            : "Coberto pelo plano ou pacote do cliente."
          : null,
        observacaoPet: observacao,
        extras,
      },
    });
  }

  function abrirCancelar(id: string) {
    const item = [...data.agendados, ...data.semHorario].find((i) => i.id === id);
    if (!item) return;
    setCancelarAlvo({
      id,
      clienteNome: item.pet ? `${item.pet.nome} (${item.clienteNome})` : item.clienteNome,
      dateKey: toDateKeyBR(new Date(item.dataHoraInicio)),
      horaInicio: item.horaInicio,
    });
  }

  function handleAction(
    action: (
      tenant: string,
      id: string,
      extra?: string,
    ) => Promise<{ success: boolean; message: string }>,
    id: string,
    extra?: string,
  ) {
    startTransition(async () => {
      const result = await action(tenantSlug, id, extra);
      if (result.success) {
        toast.success(result.message);
        carregar();
      } else {
        toast.error(result.message);
      }
    });
  }


  const { resumo } = data;

  // Na aba "Todos" a lista principal é só a fila (aguardando + em
  // atendimento); concluídos e cancelados descem para blocos colapsados.
  const mostraNaLista = useCallback(
    (item: AtendimentoItem) =>
      filtroStatus === "todos"
        ? !isFinalizado(item.statusVisual)
        : matchesFiltroStatus(item.statusVisual, filtroStatus),
    [filtroStatus],
  );

  const agendadosFiltrados = useMemo(
    () => data.agendados.filter(mostraNaLista),
    [data.agendados, mostraNaLista],
  );

  const semHorarioFiltrados = useMemo(
    () => data.semHorario.filter(mostraNaLista),
    [data.semHorario, mostraNaLista],
  );

  const finalizados = useMemo(() => {
    if (filtroStatus !== "todos") return { concluidos: [], cancelados: [] };
    const todos = [...data.agendados, ...data.semHorario];
    return {
      concluidos: todos.filter((item) =>
        matchesFiltroStatus(item.statusVisual, "concluidos"),
      ),
      cancelados: todos.filter((item) =>
        matchesFiltroStatus(item.statusVisual, "cancelados"),
      ),
    };
  }, [data.agendados, data.semHorario, filtroStatus]);

  const listaVazia =
    agendadosFiltrados.length === 0 && semHorarioFiltrados.length === 0;
  const listaTotalVazia =
    data.agendados.length === 0 && data.semHorario.length === 0;

  const contagemPorAba: Record<FiltroStatusAtendimento, number> = {
    todos: resumo.total,
    aguardando: resumo.aguardando,
    em_atendimento: resumo.emAtendimento,
    concluidos: resumo.concluidos,
    cancelados: resumo.cancelados,
  };


  const emptyCopy = isEstetica
    ? {
        titulo: "Nenhum atendimento hoje",
        corpo:
          "Use 'Chegou sem horário' para pôr uma cliente na fila ou acesse a Agenda para criar agendamentos.",
        busca: "Buscar nome",
        cancelar:
          "Esta ação não pode ser desfeita. A cliente será notificada se o WhatsApp estiver configurado.",
      }
    : {
        titulo: "Nenhum atendimento hoje",
        corpo:
          "Use 'Chegou sem horário' para pôr um cliente na fila ou acesse a Agenda para criar agendamentos.",
        busca: "Buscar nome",
        cancelar:
          "Esta ação não pode ser desfeita. O cliente será notificado se o WhatsApp estiver configurado.",
      };

  return (
    <>
      <PageHeader
        title={titulo}
        actions={
          <Button type="button" onClick={() => setFilaAberta(true)}>
            Chegou sem horário
          </Button>
        }
      />

      <div className="config-corpo grid grid-cols-1 gap-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div role="group" aria-label="Situação" className="painel-abas max-w-full overflow-x-auto [scrollbar-width:none]">
          {abasStatusAtendimento(subSegmento).map((aba) => {
            const ativa = filtroStatus === aba.value;
            return (
              <button
                key={aba.value}
                type="button"
                aria-pressed={ativa}
                onClick={() => setFiltroStatus(aba.value)}
                className="painel-aba shrink-0"
              >
                {aba.label}
                <span className={cn("tabular-nums", ativa ? "opacity-75" : "opacity-80")}>{contagemPorAba[aba.value]}</span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 max-sm:flex-col">
          {profissionais.length > 1 ? (
            <div className="relative">
              <select
                aria-label="Filtrar por profissional"
                value={profissionalId}
                onChange={(e) => setProfissionalId(e.target.value)}
                className="h-11 w-full appearance-none rounded-full !border-0 !bg-surface pl-4 pr-10 text-sm font-medium text-foreground max-sm:text-base sm:w-44"
              >
                <option value="">Toda a equipe</option>
                {profissionais.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-aco" aria-hidden />
            </div>
          ) : null}
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-aco" aria-hidden />
            <input
              type="search"
              aria-label="Buscar pelo nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={emptyCopy.busca}
              className="h-11 w-full rounded-full !border-0 !bg-surface pl-10 pr-4 text-sm text-foreground placeholder:text-aco max-sm:text-base sm:w-44"
            />
          </div>
        </div>
      </div>

      <section className="cartao !p-2" aria-label="Fila de hoje">
        {isRefreshing && listaTotalVazia ? (
          <p className="px-5 py-10 text-center text-sm text-aco">Carregando atendimentos...</p>
        ) : null}

        {!isRefreshing && listaTotalVazia ? (
          <EmptyState
            nicho={nicho}
            subSegmento={subSegmento}
            titulo={emptyCopy.titulo}
            texto={emptyCopy.corpo}
            acao={
              <Button type="button" onClick={() => setFilaAberta(true)}>
                Chegou sem horário
              </Button>
            }
          />
        ) : !isRefreshing && listaVazia ? (
          <EmptyState
            nicho={nicho}
            subSegmento={subSegmento}
            titulo={
              filtroStatus === "todos"
                ? "Ninguém na fila agora"
                : "Nenhum atendimento neste filtro"
            }
            texto={
              filtroStatus === "todos"
                ? "Quem chegar ou tiver horário marcado aparece aqui."
                : "Tente outra aba ou ajuste os filtros de profissional e busca."
            }
          />
        ) : (
          <div className="premium-data-shell" data-accent-context="atendimentos">
            <PremiumCardGrid className="premium-card-grid--lista">
              {agendadosFiltrados.map((item) => (
                <AtendimentoCard
                  key={item.id}
                  item={item}
                  isPending={isPending}
                  subSegmento={subSegmento}
                  isEstetica={isEstetica}
                  tenantSlug={tenantSlug}
                  temPlanos={temPlanos}
                  onRefresh={carregar}
                  onChamar={(id) => handleAction(chamarCliente, id)}
                  onConcluir={(id, observacao, extras) =>
                    handleConcluir(id, observacao, extras)
                  }
                  servicos={servicos}
                  onFaltou={(id) => handleAction(marcarFaltouAtendimento, id)}
                  onCancelar={abrirCancelar}
                />
              ))}

              {semHorarioFiltrados.length > 0 ? (
                <>
                  <p className="px-4 pb-1 pt-5 text-[17px] font-medium tracking-[-0.02em]">
                    Chegaram sem horário
                  </p>

                  {semHorarioFiltrados.map((item) => (
                    <AtendimentoCard
                      key={item.id}
                      item={item}
                      isPending={isPending}
                      subSegmento={subSegmento}
                      isEstetica={isEstetica}
                      tenantSlug={tenantSlug}
                      temPlanos={temPlanos}
                      onRefresh={carregar}
                      onChamar={(id) => handleAction(chamarCliente, id)}
                      onConcluir={(id, observacao, extras) =>
                    handleConcluir(id, observacao, extras)
                  }
                  servicos={servicos}
                      onFaltou={(id) => handleAction(marcarFaltouAtendimento, id)}
                      onCancelar={abrirCancelar}
                    />
                  ))}
                </>
              ) : null}
            </PremiumCardGrid>
          </div>
        )}

      </section>
        {finalizados.concluidos.length > 0 ? <ListaEncerrados titulo="Concluídos" itens={finalizados.concluidos} aberta={listaVazia} /> : null}
        {finalizados.cancelados.length > 0 ? <ListaEncerrados titulo="Cancelados" itens={finalizados.cancelados} aberta={false} /> : null}
      </div>

      {filaAberta ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo="fila"
          onClose={() => setFilaAberta(false)}
          onSuccess={carregar}
        />
      ) : null}

      {cancelarAlvo ? (
        <CancelarHorarioDialog
          tenantSlug={tenantSlug}
          alvo={cancelarAlvo}
          onClose={() => setCancelarAlvo(null)}
          onCancelado={carregar}
        />
      ) : null}

      {concluir ? (
        <ConcluirFolha
          tenantSlug={tenantSlug}
          alvo={concluir.alvo}
          onClose={() => setConcluir(null)}
          onConcluido={carregar}
          comPacote={isEstetica}
          depois={
            isEstetica ? (
              <div className="space-y-2">
                <p className="text-sm text-aco">Quer guardar o antes e depois desse atendimento?</p>
                <PortfolioAtalhoButton
                  tenantSlug={tenantSlug}
                  prefill={{
                    atendimentoId: concluir.item.id,
                    clienteId: concluir.item.clienteId,
                    clienteNome: concluir.item.clienteNome,
                    profissionalId: concluir.item.profissionalId,
                    servicoId: concluir.item.servicoId ?? undefined,
                    titulo: concluir.item.servicoNome !== "—" ? concluir.item.servicoNome : undefined,
                  }}
                />
              </div>
            ) : undefined
          }
        />
      ) : null}
    </>
  );
}
