"use client";

import { EstadiaAcoes } from "@/components/tenant/hospedagem/hospedagem-cliente";
import { PetAlertaInline } from "@/components/tenant/pets/pet-alerta-inline";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { formatarMoeda } from "@/lib/format";
import type { EstadiaResumo } from "@/lib/hospedagem";

const ddmm = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

/** Uma lista de estadias (chegam, hospedados, saem, creche), igual nas duas telas do hotel. */
export function EstadiaLista({
  titulo,
  vazio,
  itens,
  tenantSlug,
  hojeKey,
}: {
  titulo: string;
  vazio: string;
  itens: EstadiaResumo[];
  tenantSlug: string;
  hojeKey: string;
}) {
  return (
    <section className="cartao p-5 sm:p-6" aria-label={titulo}>
      <h2 className="flex items-baseline justify-between text-lg tracking-[-0.02em]">
        {titulo}
        {itens.length > 0 ? <span className="text-[15px] tabular-nums text-aco">{itens.length}</span> : null}
      </h2>
      {itens.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-aco">{vazio}</p>
      ) : (
        <ul className="mt-4 grid gap-6">
          {itens.map((e) => {
            const creche = e.tipo === "CRECHE";
            const atrasado = !creche && e.hospedado && !e.saiu && e.checkoutKey < hojeKey;
            return (
              <li key={e.id}>
                <div className="flex items-start gap-3">
                  <PetAvatar nome={e.petNome} fotoUrl={e.petFoto} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="text-[17px] font-medium">{e.petNome}</span>
                      {e.petRaca ? <span className="text-sm text-aco">{e.petRaca}</span> : null}
                    </p>
                    <p className="flex flex-wrap gap-x-2 text-sm text-aco">
                      <span>{e.tutorNome}</span>
                      <span className="whitespace-nowrap tabular-nums">{e.tutorTelefone}</span>
                    </p>
                    <p className="mt-1 flex flex-wrap justify-between gap-x-3 text-[15px] tabular-nums">
                      <span>{creche ? `Creche em ${ddmm(e.checkinKey)}` : `${ddmm(e.checkinKey)} a ${ddmm(e.checkoutKey)}`}</span>
                      <span>{formatarMoeda(e.valor)}</span>
                    </p>
                    {atrasado ? (
                      <p className="selo-pet mt-2" data-tipo="atencao">
                        Devia ter saído em {ddmm(e.checkoutKey)}
                      </p>
                    ) : null}
                  </div>
                </div>
                <PetAlertaInline alergias={e.alergias} observacoes={e.observacoes} className="mt-2.5" />
                {e.instrucoes ? <p className="mt-2 text-sm">Instruções: {e.instrucoes}</p> : null}
                <EstadiaAcoes
                  tenantSlug={tenantSlug}
                  id={e.id}
                  petNome={e.petNome}
                  tutorNome={e.tutorNome}
                  hospedado={e.hospedado}
                  saiu={e.saiu}
                  creche={creche}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
