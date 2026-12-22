"use client";

import {
  aprovarCampanha,
  cancelarCampanha,
  pedirRevisaoCampanha,
} from "@/actions/admin/campanhas";
import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import type { CampanhaStatus } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type EventoItem = {
  id: string;
  tipo: string;
  criadaEm: string;
  atorId: string;
};

type AdminCampanhaDetalheProps = {
  campanha: {
    id: string;
    nome: string;
    descricao: string | null;
    status: CampanhaStatus;
    motivoRevisao: string | null;
    inicioEm: string;
    fimEm: string;
    criadaEm: string;
    criadaPor: string;
    aprovadaPor: string | null;
    alvos: {
      id: string;
      tipoAlvo: string;
      alvoId: string;
      tipoDesconto: string;
      valorDesconto: string;
      alvoNome: string;
    }[];
  };
  eventos: EventoItem[];
  criadorNome: string;
};

const STATUS_BADGE: Record<CampanhaStatus, string> = {
  RASCUNHO: "bg-[color-mix(in_srgb,var(--slate)_12%,transparent)] text-muted",
  EM_REVISAO:
    "bg-[color-mix(in_srgb,var(--status-aguardando)_14%,transparent)] text-[var(--status-aguardando)]",
  APROVADA:
    "bg-[color-mix(in_srgb,var(--success)_12%,transparent)] text-[var(--success)]",
  REVISAO_SOLICITADA:
    "bg-[color-mix(in_srgb,var(--ember)_14%,transparent)] text-[var(--ember)]",
  CANCELADA:
    "bg-[color-mix(in_srgb,var(--error)_10%,transparent)] text-[var(--error)]",
};

const DESCONTO_LABEL: Record<string, string> = {
  PRECO_FIXO: "Preço fixo",
  PERCENTUAL: "Percentual",
};

export function AdminCampanhaDetalhe({
  campanha,
  eventos,
  criadorNome,
}: AdminCampanhaDetalheProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [modalRevisao, setModalRevisao] = useState(false);
  const [motivo, setMotivo] = useState("");

  function refresh() {
    router.refresh();
  }

  function onAprovar() {
    startTransition(async () => {
      const res = await aprovarCampanha(campanha.id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
      refresh();
    });
  }

  function onCancelar() {
    if (!confirm("Cancelar esta campanha? Ela deixa de afetar /precos.")) return;
    startTransition(async () => {
      const res = await cancelarCampanha(campanha.id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
      refresh();
    });
  }

  function onPedirRevisao() {
    startTransition(async () => {
      const res = await pedirRevisaoCampanha(campanha.id, motivo);
      if (res.success) {
        toast.success(res.message);
        setModalRevisao(false);
        setMotivo("");
      } else toast.error(res.message);
      refresh();
    });
  }

  const podeAprovar =
    campanha.status === "EM_REVISAO" || campanha.status === "RASCUNHO";
  const podeRevisao = campanha.status === "EM_REVISAO";
  const podeCancelar = campanha.status !== "CANCELADA";
  const mostraAcoes = podeAprovar || podeRevisao || podeCancelar;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={cn(
            "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium",
            STATUS_BADGE[campanha.status],
          )}
        >
          {CAMPANHA_STATUS_LABELS[campanha.status]}
        </span>
        {campanha.descricao ? (
          <p className="text-[15px] text-muted">{campanha.descricao}</p>
        ) : null}
      </div>

      <div className="admin-card admin-card--static space-y-5 p-5">
        {mostraAcoes ? (
          <section className="space-y-3">
            <h2 className="font-semibold text-foreground text-[15px]">Ações</h2>
            <div className="flex flex-wrap gap-3">
              {podeAprovar ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={onAprovar}
                  className="inline-flex items-center justify-center rounded-xl bg-[var(--success)] hover:opacity-90 text-white font-semibold text-[15px] px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
                >
                  Aprovar
                </button>
              ) : null}
              {podeRevisao ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setModalRevisao(true)}
                  className="inline-flex items-center justify-center rounded-xl border border-border bg-surface hover:bg-background text-foreground font-semibold text-[15px] px-5 py-2.5 transition-colors disabled:opacity-60"
                >
                  Pedir revisão
                </button>
              ) : null}
              {podeCancelar ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={onCancelar}
                  className="inline-flex items-center justify-center rounded-xl bg-[var(--error)] hover:opacity-90 text-white font-semibold text-[15px] px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          </section>
        ) : null}

        <div className="space-y-2 text-[15px]">
          <div className="mb-1 h-0.5 w-12 rounded-full bg-[var(--marca-operacional)]" />
          <p>
            <span className="text-muted">Período:</span>{" "}
            {new Date(campanha.inicioEm).toLocaleString("pt-BR")} —{" "}
            {new Date(campanha.fimEm).toLocaleString("pt-BR")}
          </p>
          <p>
            <span className="text-muted">Criada por:</span> {criadorNome} em{" "}
            {new Date(campanha.criadaEm).toLocaleString("pt-BR")}
          </p>
          {campanha.motivoRevisao ? (
            <p className="text-[var(--status-aguardando)]">
              Motivo da revisão: {campanha.motivoRevisao}
            </p>
          ) : null}
        </div>
      </div>

      <section className="admin-card admin-card--static p-5">
        <h2 className="font-semibold text-foreground mb-3 text-[15px]">Alvos</h2>
        <ul className="space-y-3">
          {campanha.alvos.map((a) => (
            <li
              key={a.id}
              className="rounded-xl border border-border bg-background p-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold text-[15px] text-foreground">
                  {a.alvoNome}
                </p>
                <p className="text-sm text-muted">
                  {a.tipoAlvo === "PLANO" ? "Plano" : "Pacote"} ·{" "}
                  {DESCONTO_LABEL[a.tipoDesconto] ?? a.tipoDesconto}
                </p>
              </div>
              <span className="tabular-nums text-[15px] font-medium text-foreground shrink-0">
                {a.tipoDesconto === "PERCENTUAL"
                  ? `${a.valorDesconto}%`
                  : `R$ ${a.valorDesconto}`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-card admin-card--static p-5">
        <h2 className="font-semibold text-foreground mb-3 text-[15px]">
          Histórico
        </h2>
        <ul className="space-y-2">
          {eventos.length === 0 ? (
            <li className="text-sm text-muted">Sem eventos registrados.</li>
          ) : (
            eventos.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm border-b border-border/60 pb-2 last:border-0 last:pb-0"
              >
                <span className="text-muted tabular-nums">
                  {new Date(e.criadaEm).toLocaleString("pt-BR")}
                </span>
                <span className="font-medium text-foreground">{e.tipo}</span>
                <span className="text-muted">ator: {e.atorId}</span>
              </li>
            ))
          )}
        </ul>
      </section>

      {modalRevisao ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 space-y-4">
            <h3 className="font-semibold text-foreground">Pedir revisão</h3>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={4}
              placeholder="Explique o que o Comercial deve ajustar…"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px]"
            />
            <div className="flex gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={onPedirRevisao}
                className="flex-1 inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-[15px] px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
              >
                Enviar
              </button>
              <button
                type="button"
                onClick={() => setModalRevisao(false)}
                className="flex-1 inline-flex items-center justify-center rounded-xl border border-border bg-surface hover:bg-background text-foreground font-semibold text-[15px] px-5 py-2.5 transition-colors disabled:opacity-60"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
