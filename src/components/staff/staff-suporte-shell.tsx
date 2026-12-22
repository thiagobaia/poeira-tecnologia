"use client";

import { AbrirChamadoButton } from "@/components/comercial/configuracoes/abrir-chamado-button";
import { AreaChamadoIcon } from "@/components/staff/area-chamado-icon";
import type { CargoPlataforma } from "@/generated/prisma/client";
import {
  AREA_CHAMADO_LABEL,
  PRIORIDADE_CHAMADO_COR,
  PRIORIDADE_CHAMADO_LABEL,
  STATUS_CHAMADO_COR,
  STATUS_CHAMADO_LABEL,
  codigoChamado,
} from "@/lib/chamados-ui";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { useState } from "react";

type ChamadoItem = {
  id: string;
  nova?: boolean;
  titulo: string;
  status: string;
  prioridade?: string;
  areaDestino: string;
  criadoEm: string | Date;
  _count: { mensagens: number };
  nomeAbridor?: string | null;
  atendenteNome?: string | null;
};

type StaffSuporteShellProps = {
  cargo: CargoPlataforma;
  basePath: string;
  painelLabel: string;
  versao: string;
  recebidos: ChamadoItem[];
  meus: ChamadoItem[];
};

type Aba = "recebidos" | "meus";

export function StaffSuporteShell({
  cargo,
  basePath,
  painelLabel,
  versao,
  recebidos,
  meus,
}: StaffSuporteShellProps) {
  const [aba, setAba] = useState<Aba>("recebidos");
  const lista = aba === "recebidos" ? recebidos : meus;

  return (
    <section className="comercial-page-card">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            {painelLabel}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
            Suporte
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Chamados da sua área e os que você abriu para outros times.
          </p>
        </div>
        <AbrirChamadoButton
          versao={versao}
          cargo={cargo}
          basePath={basePath}
          painelLabel={painelLabel}
        />
      </header>

      <div className="mb-4 flex gap-1 border-b border-border">
        <TabButton
          active={aba === "recebidos"}
          onClick={() => setAba("recebidos")}
          label="Recebidos"
          count={recebidos.length}
        />
        <TabButton
          active={aba === "meus"}
          onClick={() => setAba("meus")}
          label="Meus chamados"
          count={meus.length}
        />
      </div>

      <div className="comercial-inner-card p-4 sm:p-5">
        {lista.length === 0 ? (
          <div className="py-14 text-center">
            <p className="font-display text-xl font-semibold text-foreground">
              Nenhum chamado
            </p>
            <p className="mt-1.5 text-[15px] text-muted">
              {aba === "recebidos"
                ? "Quando alguém encaminhar para a sua área, aparece aqui."
                : "Abra um chamado quando precisar de ajuda de outro time."}
            </p>
            {aba === "meus" ? (
              <div className="mt-5 flex justify-center">
                <AbrirChamadoButton
                  versao={versao}
                  cargo={cargo}
                  basePath={basePath}
                  painelLabel={painelLabel}
                  label="Abrir primeiro chamado"
                />
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="space-y-3">
            {lista.map((chamado) => (
              <li key={chamado.id}>
                <Link
                  href={`${basePath}/${chamado.id}`}
                  className="block rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-card)] p-4 transition hover:border-[var(--accent)]/35 hover:shadow-[0_0_0_1px_var(--color-accent-muted)]"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        STATUS_CHAMADO_COR[chamado.status] ??
                          STATUS_CHAMADO_COR.ABERTO,
                      )}
                    >
                      {STATUS_CHAMADO_LABEL[chamado.status] ?? chamado.status}
                    </span>
                    {chamado.prioridade ? (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          PRIORIDADE_CHAMADO_COR[chamado.prioridade],
                        )}
                      >
                        {PRIORIDADE_CHAMADO_LABEL[chamado.prioridade] ??
                          chamado.prioridade}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">
                      <AreaChamadoIcon area={chamado.areaDestino} />
                      {AREA_CHAMADO_LABEL[chamado.areaDestino] ??
                        chamado.areaDestino}
                    </span>
                    <span className="text-xs text-muted">
                      {codigoChamado(chamado.id)}
                    </span>
                  </div>
                  <p className="text-[15px] font-semibold text-foreground">
                    {chamado.nova ? <span className="mr-2 inline-block size-2.5 rounded-full bg-red-600" role="img" aria-label="Mensagem nova" /> : null}
                    {chamado.titulo}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {new Date(chamado.criadoEm).toLocaleDateString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                    {" · "}
                    {chamado._count.mensagens}{" "}
                    {chamado._count.mensagens === 1 ? "mensagem" : "mensagens"}
                    {aba === "recebidos" && chamado.nomeAbridor
                      ? ` · ${chamado.nomeAbridor}`
                      : ""}
                    {chamado.atendenteNome
                      ? ` · Atendido por ${chamado.atendenteNome}`
                      : aba === "recebidos"
                        ? " · Sem atendente"
                        : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 border-b-2 px-4 py-3 text-[15px] font-medium transition-colors",
        active
          ? "border-[var(--accent)] text-[var(--accent)]"
          : "border-transparent text-muted hover:text-foreground",
      )}
    >
      {label}
      {count > 0 ? (
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
            active ? "bg-[var(--accent)] text-white" : "bg-border text-muted",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
