"use client";

import { marcarTourContaVisto } from "@/actions/conta/tours";
import { GuiaTour } from "@/components/tenant/painel-tour";
import type { PainelTourPasso } from "@/lib/painel-tour";
import { useCallback } from "react";

/** Passo a passo de um painel da conta Poeira Tecnologia (some depois de visto). */
export function TourConta({
  chave,
  passos,
}: {
  chave: string;
  passos: PainelTourPasso[];
}) {
  const aoEncerrar = useCallback(() => {
    void marcarTourContaVisto(chave).catch(() => undefined);
  }, [chave]);
  return <GuiaTour passos={passos} aoEncerrar={aoEncerrar} />;
}
