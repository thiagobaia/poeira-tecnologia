"use client";

import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import type { AgendaDiaItem } from "@/components/tenant/agenda-day-list";
import { PetFichaAtendimento } from "@/components/tenant/pets/pet-ficha-atendimento";
import { Sheet } from "@/components/ui/sheet";
import {
  STATUS_AGENDAMENTO_LABELS,
} from "@/lib/agenda-status";
import { formatarDataCurta } from "@/lib/agenda-date";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import type { StatusAgendamento } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";

type AgendaDetalheSheetProps = {
  tenantSlug: string;
  agendamento: AgendaDiaItem | null;
  isPending: boolean;
  onClose: () => void;
  onStatus: (agendamentoId: string, status: StatusAgendamento) => void;
  onRemarcar: (agendamento: AgendaDiaItem) => void;
  /** Abre a confirmação ("Cancelar o horário de…?"). */
  onCancelar: (agendamento: AgendaDiaItem) => void;
  /** Compareceu → folha "Concluir e cobrar". */
  onConcluir: (agendamento: AgendaDiaItem) => void;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatarIdCurto(id: string) {
  return id.length > 10 ? id.slice(-8).toUpperCase() : id.toUpperCase();
}

export function AgendaDetalheSheet({
  tenantSlug,
  agendamento,
  isPending,
  onClose,
  onStatus,
  onRemarcar,
  onCancelar,
  onConcluir,
}: AgendaDetalheSheetProps) {
  const { abrir } = useAbrirConversa(tenantSlug);
  if (!agendamento) {
    return null;
  }

  const temPlano = agendamento.servicosDetalhe.some((s) => s.cobertoPlano);
  const totalValor = Number(agendamento.precoCobrado);
  const totalExibido =
    temPlano && totalValor === 0 ? formatarMoeda(0) : formatarMoeda(totalValor);

  const podeConfirmar =
    agendamento.status !== "CANCELADO" &&
    agendamento.status !== "COMPARECEU" &&
    agendamento.status !== "CONFIRMADO";
  const podeCompareceu =
    agendamento.status !== "CANCELADO" && agendamento.status !== "COMPARECEU";
  const podeFaltou =
    agendamento.status !== "CANCELADO" && agendamento.status !== "COMPARECEU";
  const podeCancelar =
    agendamento.status !== "CANCELADO" &&
    agendamento.status !== "COMPARECEU";
  const podeRemarcar = agendamento.status !== "CANCELADO";

  const servicos = agendamento.servicosDetalhe;
  const acoes = [
    podeRemarcar && {
      rotulo: "Remarcar",
      onClick: () => {
        onClose();
        onRemarcar(agendamento);
      },
    },
    agendamento.clienteTelefone && {
      rotulo: "Conversar",
      onClick: () => void abrir({ telefone: agendamento.clienteTelefone, nome: agendamento.clienteNome }),
      livre: true,
    },
    podeConfirmar && { rotulo: "Confirmar", onClick: () => onStatus(agendamento.id, "CONFIRMADO") },
    podeFaltou && { rotulo: "Faltou", onClick: () => onStatus(agendamento.id, "FALTOU") },
    podeCancelar && { rotulo: "Cancelar horário", onClick: () => onCancelar(agendamento), perigo: true },
  ].filter((a) => a !== false && a !== null && a !== "" && a !== undefined) as Array<{
    rotulo: string;
    onClick: () => void;
    livre?: boolean;
    perigo?: boolean;
  }>;

  return (
    <Sheet
      open={Boolean(agendamento)}
      onClose={onClose}
      title="Detalhe do agendamento"
      className="agenda-detalhe-sheet-panel"
    >
      <div className={cn("grid gap-6", agendamento.status === "CANCELADO" && "opacity-60")}>
        <section data-tom="noite" className="cartao px-5 py-7 text-center">
          <p className="cartao-apoio text-[15px]">{STATUS_AGENDAMENTO_LABELS[agendamento.status]}</p>
          <p className="mt-3 text-[60px] leading-none tracking-[-0.05em] tabular-nums">{agendamento.horaInicio}</p>
          <p className="mt-4 text-[15px] first-letter:uppercase">{formatarDataCurta(agendamento.dateKey)}</p>
          <p className="cartao-apoio mt-1 text-[15px]">
            {formatarDuracao(agendamento.servicoDuracaoMinutos)} com {agendamento.profissionalNome}
          </p>
        </section>

        <section aria-label="Cliente" className="flex items-center gap-4">
          {agendamento.pet ? null : (
            <span className="cartao-icone grid size-12 shrink-0 place-items-center rounded-full text-[15px] font-medium" aria-hidden>
              {getInitials(agendamento.clienteNome)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            {agendamento.pet ? (
              <PetFichaAtendimento pet={agendamento.pet} tutorNome={agendamento.clienteNome} />
            ) : (
              <p className="truncate text-[17px] font-medium">{agendamento.clienteNome}</p>
            )}
            {agendamento.clienteTelefone ? (
              <a
                href={`tel:${agendamento.clienteTelefone.replace(/\D/g, "")}`}
                className={cn("mt-0.5 inline-block text-[15px] tabular-nums text-aco hover:text-foreground", agendamento.pet && "pl-[60px]")}
              >
                {agendamento.clienteTelefone}
              </a>
            ) : null}
          </div>
        </section>

        <section aria-label="Ações do horário" className="grid grid-cols-2 gap-2">
          {podeCompareceu ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => onConcluir(agendamento)}
              className="btn-tinta col-span-2 min-h-12 justify-center disabled:opacity-60"
            >
              Compareceu
            </button>
          ) : null}
          {acoes.map((a, i) => (
            <button
              key={a.rotulo}
              type="button"
              disabled={isPending && !a.livre}
              onClick={a.onClick}
              className={cn(
                "btn-suave",
                a.perigo && "plataforma-texto-perigo",
                i === acoes.length - 1 && acoes.length % 2 === 1 && "col-span-2",
              )}
            >
              {a.rotulo}
            </button>
          ))}
        </section>

        <section aria-label="Serviços" className="grid gap-3 border-t border-border pt-5 text-[15px]">
          {(servicos.length > 0
            ? servicos.map((x) => ({ id: x.id, nome: x.nome, valor: x.cobertoPlano ? "No plano" : formatarMoeda(x.valor) }))
            : [{ id: "unico", nome: agendamento.servicoNome, valor: totalExibido }]
          ).map((x) => (
            <p key={x.id} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{x.nome}</span>
              <span className="shrink-0 tabular-nums text-aco">{x.valor}</span>
            </p>
          ))}
          <p className="mt-2 flex items-baseline justify-between gap-3">
            <span className="text-aco">Total</span>
            <span className="text-[30px] leading-none tracking-[-0.045em] tabular-nums">{totalExibido}</span>
          </p>
        </section>

        <p className="text-center text-[13px] text-aco" title={agendamento.id}>
          Código {formatarIdCurto(agendamento.id)}
        </p>
      </div>
    </Sheet>
  );
}
