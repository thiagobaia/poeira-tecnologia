"use client";

import { PetAlertaInline } from "@/components/tenant/pets/pet-alerta-inline";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { TemperamentoBadge } from "@/components/tenant/pets/temperamento-badge";
import { cn } from "@/lib/cn";
import { petTemAlertaImportante } from "@/lib/petshop";
import type { PetResumoAgendamento } from "@/lib/petshop-agendamento";
import { useState } from "react";

type PetFichaAtendimentoProps = {
  pet: PetResumoAgendamento;
  tutorNome: string;
  compact?: boolean;
  telefone?: string;
};

export function PetFichaAtendimento({
  pet,
  tutorNome,
  compact = false,
  telefone,
}: PetFichaAtendimentoProps) {
  const [open, setOpen] = useState(false);
  const alerta = petTemAlertaImportante(pet.alergias, pet.observacoes);

  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className="flex w-full items-center gap-3 text-left"
      >
        <PetAvatar nome={pet.nome} fotoUrl={pet.fotoUrl} size={compact ? "sm" : "md"} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn("font-medium text-foreground", compact ? "text-sm" : "text-base")}>{pet.nome}</span>
            <TemperamentoBadge temperamento={pet.temperamento} />
          </span>
          {pet.raca ? <span className="block truncate text-sm text-aco">{pet.raca}</span> : null}
          <span className="flex flex-wrap gap-x-2 text-sm text-aco">
            <span>{tutorNome}</span>
            {telefone ? <span className="whitespace-nowrap tabular-nums">{telefone}</span> : null}
          </span>
        </span>
      </button>

      {alerta ? (
        <PetAlertaInline
          alergias={pet.alergias}
          observacoes={pet.observacoes}
          className={cn("mt-2", compact ? "pl-[52px]" : "pl-[60px]")}
        />
      ) : null}

      {open ? (
        <div
          className="mt-3 space-y-1 rounded-[20px] bg-[var(--trilho)] p-4 text-sm text-aco"
          onClick={(event) => event.stopPropagation()}
        >
          {pet.alergias?.trim() ? (
            <p>
              <span className="font-medium text-foreground">Alergias: </span>
              {pet.alergias}
            </p>
          ) : (
            <p>Sem alergias registradas.</p>
          )}
          {pet.observacoes?.trim() ? (
            <p>
              <span className="font-medium text-foreground">Observações: </span>
              {pet.observacoes}
            </p>
          ) : null}
          <p>
            <span className="font-medium text-foreground">Última vacina: </span>
            {pet.ultimaVacinaNome
              ? `${pet.ultimaVacinaNome}${
                  pet.ultimaVacinaData ? ` · ${pet.ultimaVacinaData}` : ""
                }`
              : "Não informada"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
