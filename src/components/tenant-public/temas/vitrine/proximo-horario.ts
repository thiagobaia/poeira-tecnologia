"use client";

import type { ServicoPublico } from "@/components/tenant-public/types";
import { useEffect, useState } from "react";

const chaveDoDia = (somar: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + somar * 86_400_000));

const rotulo = (chave: string, i: number) =>
  i === 0
    ? "Hoje"
    : i === 1
      ? "Amanhã"
      : new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" })
          .format(new Date(`${chave}T12:00:00Z`))
          .replace("-feira", "")
          .replace(/^./, (l) => l.toUpperCase());

/**
 * Primeiro horário livre de verdade (mesma rota do agendamento), para o serviço mais curto.
 * Procura até 4 dias. `null` = não achou ou o negócio não agenda pelo site: quem usa esconde.
 */
export function useProximoHorario(p: {
  slug?: string;
  unidadeId?: string | null;
  servicos: ServicoPublico[];
  ligado: boolean;
}) {
  const [livre, setLivre] = useState<{ dia: string; hora: string } | null>(null);
  const servicoId = p.servicos
    .filter((s) => !s.tipo || s.tipo === "PADRAO")
    .reduce<ServicoPublico | null>((a, s) => (!a || s.duracaoMinutos < a.duracaoMinutos ? s : a), null)?.id;
  const { slug, unidadeId, ligado } = p;

  useEffect(() => {
    if (!ligado || !slug || !servicoId) return;
    const parar = new AbortController();
    (async () => {
      for (let i = 0; i < 4; i += 1) {
        const data = chaveDoDia(i);
        const q = new URLSearchParams({ data, servicoIds: servicoId });
        if (unidadeId) q.set("unidadeId", unidadeId);
        const r = await fetch(`/api/store/${slug}/disponibilidade?${q}`, { signal: parar.signal });
        if (!r.ok) return;
        const { slots } = (await r.json()) as { slots?: { hora: string; disponivel: boolean }[] };
        const achou = slots?.find((s) => s.disponivel);
        if (achou) return setLivre({ dia: rotulo(data, i), hora: achou.hora });
      }
    })().catch(() => {});
    return () => parar.abort();
  }, [ligado, slug, unidadeId, servicoId]);

  return livre;
}
