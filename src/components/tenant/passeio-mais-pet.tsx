"use client";

import { AgendamentoGaveta, type GavetaPrefill } from "@/components/tenant/agendamento-gaveta";
import { Plus } from "lucide-react";
import { useState } from "react";

/**
 * "+ pet" de um passeio em grupo: a gaveta abre com serviço, dia, hora e
 * profissional já escolhidos; só falta o tutor/pet.
 */
export function PasseioMaisPet({
  tenantSlug,
  prefill,
  rotulo,
  cheio = false,
}: {
  tenantSlug: string;
  prefill: GavetaPrefill;
  rotulo: string;
  cheio?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  if (cheio) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={rotulo}
        className="btn-suave inline-flex shrink-0 items-center gap-1.5"
      >
        <Plus className="size-4" aria-hidden />
        Pôr pet
      </button>
      {aberto ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo="passeio"
          prefill={prefill}
          onClose={() => setAberto(false)}
        />
      ) : null}
    </>
  );
}

/** "Novo agendamento" que abre a gaveta por cima (sem ir pra Agenda). */
export function NovoAgendamentoBotao({ tenantSlug }: { tenantSlug: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="plataforma-btn-coral h-11 gap-2 px-5">
        <Plus className="size-4" aria-hidden />
        Novo agendamento
      </button>
      {aberto ? (
        <AgendamentoGaveta tenantSlug={tenantSlug} modo="novo" onClose={() => setAberto(false)} />
      ) : null}
    </>
  );
}
