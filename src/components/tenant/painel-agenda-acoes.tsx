"use client";

import { atualizarStatusAgendamento, buscarAgendamentosDia } from "@/actions/tenant/agenda";
import { AgendaDetalheSheet } from "@/components/tenant/agenda-detalhe-sheet";
import {
  cancelarAlvoDe,
  concluirAlvoDe,
  type AgendaDiaItem,
} from "@/components/tenant/agenda-day-list";
import {
  CancelarHorarioDialog,
  ConcluirFolha,
  type CancelarAlvo,
  type ConcluirAlvo,
} from "@/components/tenant/agendamento-acoes";
import {
  AgendamentoGaveta,
  type GavetaModo,
  type GavetaPrefill,
} from "@/components/tenant/agendamento-gaveta";
import { toDateKeyBR } from "@/lib/agenda-date";
import { CalendarPlus, DoorOpen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

/**
 * "Novo agendamento" e "Chegou sem horário" lado a lado no topo do Dashboard
 * (no celular, fixos no rodapé). Os dois abrem a gaveta por cima, sem trocar
 * de tela. No hotel, "Novo agendamento" vira "Nova reserva".
 */
export function BotoesDoDia({
  tenantSlug,
  comAgenda = true,
  comFila = true,
  hotel = false,
  rotuloFila = "Chegou sem horário",
}: {
  tenantSlug: string;
  comAgenda?: boolean;
  comFila?: boolean;
  hotel?: boolean;
  rotuloFila?: string;
}) {
  const [gaveta, setGaveta] = useState<GavetaModo | null>(null);
  // Só no cliente: o portal da barra fixa não existe no HTML do servidor.
  const noCliente = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!comAgenda && !comFila) return null;

  const botoes = (
    <>
      {comAgenda ? (
        <button
          type="button"
          onClick={() => setGaveta(hotel ? "reserva" : "novo")}
          data-tour="marcar"
          className="plataforma-btn-coral h-11 flex-1 gap-2 whitespace-nowrap px-2 text-[13px] sm:flex-none sm:px-6 sm:text-[15px]"
        >
          <CalendarPlus className="size-4" aria-hidden />
          {hotel ? "Nova reserva" : "Novo agendamento"}
        </button>
      ) : null}
      {comFila && !hotel ? (
        <button
          type="button"
          onClick={() => setGaveta("fila")}
          data-tour="encaixe"
          className="btn-dia-secundario inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-concreto/15 bg-surface px-2 text-[13px] font-semibold text-foreground transition-colors hover:border-concreto/30 sm:flex-none sm:px-6 sm:text-[15px]"
        >
          <DoorOpen className="size-4" aria-hidden />
          {rotuloFila}
        </button>
      ) : null}
    </>
  );

  return (
    <>
      <div className="hidden gap-2 sm:flex">{botoes}</div>
      {noCliente
        ? createPortal(
            <div
              className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-border bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden"
              data-rodape-acoes
            >
              {botoes}
            </div>,
            document.body,
          )
        : null}
      {/* Espaço pra barra fixa não cobrir o fim da página no celular. */}
      <div className="h-20 sm:hidden" data-espaco-rodape aria-hidden />
      {gaveta ? (
        <AgendamentoGaveta tenantSlug={tenantSlug} modo={gaveta} onClose={() => setGaveta(null)} />
      ) : null}
    </>
  );
}

/**
 * Detalhe do horário com as ações no topo (Remarcar · Cancelar ·
 * Compareceu · WhatsApp), fora da Agenda (Dashboard "Hoje").
 */
export function useHorarioAcoes(tenantSlug: string) {
  const router = useRouter();
  const [item, setItem] = useState<AgendaDiaItem | null>(null);
  const [carregando, startCarregar] = useTransition();
  const [pendente, startStatus] = useTransition();
  const [cancelar, setCancelar] = useState<CancelarAlvo | null>(null);
  const [concluir, setConcluir] = useState<ConcluirAlvo | null>(null);
  const [gaveta, setGaveta] = useState<{ modo: GavetaModo; prefill: GavetaPrefill } | null>(null);

  function abrir(id: string) {
    startCarregar(async () => {
      const lista = await buscarAgendamentosDia(tenantSlug, toDateKeyBR(new Date()));
      const achado = lista.find((a) => a.id === id);
      if (achado) setItem(achado);
      else toast.error("Não achei esse horário. Atualize a página.");
    });
  }

  function depois() {
    setItem(null);
    router.refresh();
  }

  const elementos = (
    <>
      <AgendaDetalheSheet
        tenantSlug={tenantSlug}
        agendamento={item}
        isPending={pendente}
        onClose={() => setItem(null)}
        onStatus={(id, status) =>
          startStatus(async () => {
            const r = await atualizarStatusAgendamento(tenantSlug, id, status);
            if (r.success) toast.success(r.message);
            else toast.error(r.message);
            depois();
          })
        }
        onRemarcar={(a) =>
          setGaveta({
            modo: "editar",
            prefill: {
              agendamento: {
                id: a.id,
                clienteNome: a.pet?.nome ? `${a.pet.nome} · ${a.clienteNome}` : a.clienteNome,
                servicoNome: a.servicoNome,
                profissionalId: a.profissionalId,
                profissionalNome: a.profissionalNome,
                servicoIds: a.servicoIds?.length ? a.servicoIds : a.servicoId ? [a.servicoId] : [],
                dateKey: a.dateKey,
                horaInicio: a.horaInicio,
              },
            },
          })
        }
        onCancelar={(a) => setCancelar(cancelarAlvoDe(a))}
        onConcluir={(a) => setConcluir(concluirAlvoDe(a))}
      />
      {cancelar ? (
        <CancelarHorarioDialog
          tenantSlug={tenantSlug}
          alvo={cancelar}
          onClose={() => setCancelar(null)}
          onCancelado={depois}
        />
      ) : null}
      {concluir ? (
        <ConcluirFolha
          tenantSlug={tenantSlug}
          alvo={concluir}
          onClose={() => setConcluir(null)}
          onConcluido={depois}
        />
      ) : null}
      {gaveta ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo={gaveta.modo}
          prefill={gaveta.prefill}
          onClose={() => setGaveta(null)}
        />
      ) : null}
    </>
  );

  return { abrir, carregando, elementos };
}
