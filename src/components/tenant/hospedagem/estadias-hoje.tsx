"use client";

import { HotelAcoesCabecalho } from "@/components/tenant/agenda-reservas-board";
import { EstadiaLista } from "@/components/tenant/hospedagem/estadia-linha";
import { PageHeader } from "@/components/ui/page-header";
import type { EstadiaResumo } from "@/lib/hospedagem";
import type { ReactNode } from "react";

/** "Estadias" do hotel/creche: chegam hoje, hospedados agora, saem hoje, com as ações de cada um. */
export function EstadiasHoje({
  tenantSlug,
  hojeKey,
  estadias,
  profissionais,
  abas,
}: {
  tenantSlug: string;
  hojeKey: string;
  estadias: EstadiaResumo[];
  profissionais: Array<{ value: string; label: string }>;
  abas?: ReactNode;
}) {
  const hospedagem = estadias.filter((e) => e.tipo === "HOSPEDAGEM");
  const chegam = hospedagem.filter((e) => e.checkinKey === hojeKey && !e.hospedado);
  // Quem passou do dia fica aqui até alguém registrar a saída.
  const saem = hospedagem.filter((e) => !e.saiu && e.hospedado && e.checkoutKey <= hojeKey);
  const hospedados = hospedagem.filter((e) => e.hospedado && !e.saiu && e.checkoutKey > hojeKey);
  const creche = estadias.filter((e) => e.tipo === "CRECHE" && !e.saiu);
  const comum = { tenantSlug, hojeKey };

  return (
    <main>
      <PageHeader
        title="Estadias"
        actions={<HotelAcoesCabecalho tenantSlug={tenantSlug} profissionais={profissionais} />}
      />
      {abas}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <EstadiaLista titulo="Chegam hoje" vazio="Ninguém chega hoje." itens={chegam} {...comum} />
        <EstadiaLista titulo="Hospedados agora" vazio="Nenhum pet hospedado." itens={hospedados} {...comum} />
        <div className="grid gap-4">
          <EstadiaLista titulo="Saem hoje" vazio="Ninguém sai hoje." itens={saem} {...comum} />
          {creche.length > 0 ? <EstadiaLista titulo="Creche hoje" vazio="" itens={creche} {...comum} /> : null}
        </div>
      </div>
    </main>
  );
}
