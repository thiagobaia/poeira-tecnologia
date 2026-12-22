"use client";

import { salvarVagas } from "@/actions/tenant/hospedagem";
import { Button } from "@/components/ui/button";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { cn } from "@/lib/cn";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/** Hotel e creche: quantos pets cabem por noite e por dia. */
export function ConfiguracoesVagasForm({
  tenantSlug,
  vagasHospedagem,
  vagasCreche,
}: {
  tenantSlug: string;
  vagasHospedagem: number;
  vagasCreche: number;
}) {
  const router = useRouter();
  const [hotel, setHotel] = useState(String(vagasHospedagem));
  const [creche, setCreche] = useState(String(vagasCreche));
  const [salvando, start] = useTransition();

  function salvar() {
    start(async () => {
      const r = await salvarVagas(tenantSlug, { vagasHospedagem: hotel, vagasCreche: creche });
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message);
    });
  }

  return (
    <section className="cartao mb-4 p-6 sm:p-8">
      <h3 className="text-xl font-normal tracking-[-0.03em]">Vagas do hotel e da creche</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-foreground">
          Pets por noite no hotel
          <input
            type="number"
            min={0}
            max={500}
            value={hotel}
            onChange={(e) => setHotel(e.target.value)}
            className={cn(PANEL_INPUT_CLASS, "mt-1.5 text-center !text-2xl tabular-nums")}
          />
        </label>
        <label className="block text-sm font-medium text-foreground">
          Pets por dia na creche
          <input
            type="number"
            min={0}
            max={500}
            value={creche}
            onChange={(e) => setCreche(e.target.value)}
            className={cn(PANEL_INPUT_CLASS, "mt-1.5 text-center !text-2xl tabular-nums")}
          />
        </label>
      </div>
      <Button type="button" className="mt-4" disabled={salvando} onClick={salvar}>
        {salvando ? "Salvando..." : "Salvar vagas"}
      </Button>
    </section>
  );
}
