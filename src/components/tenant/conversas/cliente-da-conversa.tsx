"use client";

import { AgendamentoGaveta } from "@/components/tenant/agendamento-gaveta";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";
import { useEffect, useState } from "react";

type Linha = { id: string; data: string; hora: string; servico: string; profissional: string };
type Ficha = { clienteId: string; visitas: number; gasto: number; proximo: Linha | null; ultimas: Linha[] };

/** Quem é a pessoa do outro lado: visitas, quanto já gastou, o próximo horário. */
export function ClienteDaConversa({ conversaId, nome, tenant, link }: { conversaId: string; nome: string; tenant: string; link: string }) {
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [marcando, setMarcando] = useState(false);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let vivo = true;
    void fetch(`/api/tenant/conversas/${conversaId}/ficha?tenant=${encodeURIComponent(tenant)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (vivo && j?.ficha) setFicha(j.ficha);
      })
      .catch(() => null);
    return () => {
      vivo = false;
    };
  }, [conversaId, tenant, versao]);

  return (
    <div className="text-center">
      <AvatarIniciais nome={nome} className="mx-auto !size-16 !text-xl" />
      <p className="mt-3 text-[19px] font-medium leading-tight tracking-[-0.02em]">{nome}</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <p className="rounded-[20px] bg-[var(--trilho)] px-2 py-4">
          <span className="block text-2xl leading-none tracking-[-0.04em] tabular-nums">{ficha?.visitas ?? "–"}</span>
          <span className="mt-1.5 block text-sm text-aco">visitas</span>
        </p>
        <p className="rounded-[20px] bg-[var(--trilho)] px-2 py-4">
          <span className="block truncate text-2xl leading-none tracking-[-0.04em] tabular-nums">{ficha ? formatarMoeda(ficha.gasto).replace(/,\d{2}$/, "") : "–"}</span>
          <span className="mt-1.5 block text-sm text-aco">já gastou</span>
        </p>
      </div>

      {ficha?.proximo ? (
        <div className="mt-2 rounded-[20px] bg-[var(--pop)] px-4 py-4 text-[#1d1d1f]">
          <p className="text-[17px] font-medium tabular-nums tracking-[-0.015em]">
            {ficha.proximo.data.slice(0, 5)} às {ficha.proximo.hora}
          </p>
          <p className="mt-0.5 text-sm">
            {ficha.proximo.servico} com {ficha.proximo.profissional}
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-2">
        <button type="button" onClick={() => setMarcando(true)} className="btn-tinta justify-center">
          Marcar horário
        </button>
        <Link href={link} className="btn-suave inline-flex items-center justify-center">
          Ver página do cliente
        </Link>
      </div>

      {ficha?.ultimas.length ? (
        <div className="mt-6 text-left">
          <p className="text-sm text-aco">Últimas vezes</p>
          <ul className="mt-1">
            {ficha.ultimas.map((u) => (
              <li key={u.id} className="flex items-baseline justify-between gap-3 py-2 text-[15px]">
                <span className="min-w-0 truncate">{u.servico}</span>
                <span className="shrink-0 text-sm tabular-nums text-aco">{u.data.slice(0, 5)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {marcando && ficha ? (
        <AgendamentoGaveta
          tenantSlug={tenant}
          modo="novo"
          prefill={{ clienteId: ficha.clienteId, clienteNome: nome }}
          onClose={() => {
            setMarcando(false);
            setVersao((v) => v + 1);
          }}
        />
      ) : null}
    </div>
  );
}
