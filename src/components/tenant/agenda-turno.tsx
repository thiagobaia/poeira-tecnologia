"use client";

import type { AgendaDiaItem } from "@/components/tenant/agenda-day-list";
import { PetAlertaIcone, PetAlertaInline } from "@/components/tenant/pets/pet-alerta-inline";
import { Badge } from "@/components/ui/badge";
import { PremiumCard } from "@/components/ui/premium-card";
import { Sheet } from "@/components/ui/sheet";
import { STATUS_AGENDAMENTO_LABELS } from "@/lib/agenda-status";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { ocupaVaga } from "@/lib/passeio-turno";
import { RowMenu } from "@/components/ui/row-menu";
import { ChevronRight, Users } from "lucide-react";

export type TurnoAgenda = {
  chave: string;
  itens: AgendaDiaItem[];
  capacidade: number;
  ocupados: number;
};

/** O passeio em grupo como um bloco só: horário, "3 de 6 pets" e os pets. */
export function TurnoCard({
  turno,
  onSelect,
  onAbrirPet,
  onRemarcar,
  onCancelar,
}: {
  turno: TurnoAgenda;
  onSelect: (turno: TurnoAgenda) => void;
  /** Cada pet é uma linha com o próprio "⋯": sem abrir o grupo antes. */
  onAbrirPet?: (item: AgendaDiaItem) => void;
  onRemarcar?: (item: AgendaDiaItem) => void;
  onCancelar?: (item: AgendaDiaItem) => void;
}) {
  const primeiro = turno.itens[0];
  const ativos = turno.itens.filter((i) => ocupaVaga(i.status));
  const cheio = turno.ocupados >= turno.capacidade;
  const receita = ativos.reduce((acc, i) => acc + Number(i.precoCobrado), 0);

  return (
    <PremiumCard
      context="agenda"
      interactive
      hoverable
      padding="sm"
      className="agenda-status-card relative gap-2.5"
      onClick={() => onSelect(turno)}
      aria-label={`Passeio em grupo às ${primeiro.horaInicio}: ${turno.ocupados} de ${turno.capacidade} pets`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-2xl font-bold leading-none text-foreground">{primeiro.horaInicio}</p>
        <Badge
          className="shrink-0 text-base"
          style={{
            background: cheio
              ? "color-mix(in srgb, var(--error) 12%, var(--surface))"
              : "color-mix(in srgb, var(--accent-clientes) 12%, var(--surface))",
            color: cheio ? "var(--error)" : "var(--accent-clientes)",
          }}
        >
          <Users className="mr-1 size-4" aria-hidden />
          {turno.ocupados} de {turno.capacidade} pets
        </Badge>
      </div>

      <p className="line-clamp-2 text-base font-semibold text-foreground">
        {primeiro.servicoNome}
      </p>

      <ul
        className="divide-y divide-border/70 rounded-xl border border-border/70"
        aria-label="Pets do passeio"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {ativos.map((item) => (
          <li key={item.id} className="flex items-center gap-2 py-1 pl-3 pr-1">
            <button
              type="button"
              onClick={() => (onAbrirPet ? onAbrirPet(item) : onSelect(turno))}
              className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left text-sm text-foreground"
            >
              <span className="truncate font-medium">{item.pet?.nome ?? item.clienteNome}</span>
              <span className="truncate text-muted">· {item.clienteNome}</span>
              {item.pet ? (
                <PetAlertaIcone
                  alergias={item.pet.alergias}
                  observacoes={item.pet.observacoes}
                />
              ) : null}
            </button>
            {onRemarcar || onCancelar ? (
              <RowMenu
                label={`Ações de ${item.pet?.nome ?? item.clienteNome}`}
                itens={[
                  ...(onRemarcar ? [{ label: "Remarcar", onSelect: () => onRemarcar(item) }] : []),
                  ...(onCancelar
                    ? [{ label: "Cancelar", destrutivo: true, onSelect: () => onCancelar(item) }]
                    : []),
                ]}
              />
            ) : null}
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-3">
        <span className="truncate text-base text-muted">{primeiro.profissionalNome}</span>
        <p className="shrink-0 text-base font-semibold text-foreground">
          {formatarMoeda(receita)}
        </p>
      </div>
    </PremiumCard>
  );
}

/** Ao abrir o turno: cada pet, o tutor e o alerta; tocar abre o agendamento dele. */
export function TurnoSheet({
  turno,
  onClose,
  onAbrirPet,
}: {
  turno: TurnoAgenda | null;
  onClose: () => void;
  onAbrirPet: (item: AgendaDiaItem) => void;
}) {
  const primeiro = turno?.itens[0];
  return (
    <Sheet
      open={Boolean(turno)}
      onClose={onClose}
      title={
        turno && primeiro
          ? `${primeiro.servicoNome} às ${primeiro.horaInicio}`
          : "Passeio em grupo"
      }
      description={
        turno
          ? `${turno.ocupados} de ${turno.capacidade} pets · ${primeiro?.profissionalNome ?? ""}`
          : undefined
      }
    >
      {turno ? (
        <ul className="space-y-3">
          {turno.itens.map((item) => (
            <li key={item.id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onAbrirPet(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onAbrirPet(item);
                  }
                }}
                className={cn(
                  "cursor-pointer",
                  "flex w-full items-start gap-3 rounded-xl border border-concreto/10 p-3 text-left transition hover:border-concreto/25",
                  !ocupaVaga(item.status) && "opacity-60",
                )}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-base font-semibold text-foreground">
                    {item.pet?.nome ?? "Pet"}
                    {item.pet?.raca ? (
                      <span className="font-normal text-muted"> · {item.pet.raca}</span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted">
                    Tutor: {item.clienteNome}
                    {item.clienteTelefone ? ` · ${item.clienteTelefone}` : ""}
                  </p>
                  {item.pet ? (
                    <PetAlertaInline
                      alergias={item.pet.alergias}
                      observacoes={item.pet.observacoes}
                    />
                  ) : null}
                  <p className="text-sm font-medium text-foreground">
                    {STATUS_AGENDAMENTO_LABELS[item.status]} ·{" "}
                    {formatarMoeda(Number(item.precoCobrado))}
                  </p>
                </div>
                <ChevronRight className="mt-1 size-5 shrink-0 text-muted" aria-hidden />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Sheet>
  );
}
