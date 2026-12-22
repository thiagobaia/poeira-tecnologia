"use client";

import {
  salvarCampanhaComercial,
  type CampanhaActionState,
} from "@/actions/comercial/campanhas";
import type { CampanhaStatus, TipoAlvo, TipoDesconto } from "@/generated/prisma/client";
import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

type OpcaoAlvo = {
  id: string;
  nome: string;
  preco: string;
  tipo: TipoAlvo;
};

type AlvoForm = {
  key: string;
  tipoAlvo: TipoAlvo;
  alvoId: string;
  tipoDesconto: TipoDesconto;
  valorDesconto: string;
};

type CampanhaFormProps = {
  mode: "create" | "edit";
  planos: OpcaoAlvo[];
  pacotes: OpcaoAlvo[];
  campanha?: {
    id: string;
    nome: string;
    descricao: string | null;
    status: CampanhaStatus;
    motivoRevisao: string | null;
    inicioEm: string;
    fimEm: string;
    alvos: {
      tipoAlvo: TipoAlvo;
      alvoId: string;
      tipoDesconto: TipoDesconto;
      valorDesconto: string;
    }[];
  };
};

const initialState: CampanhaActionState = { success: false, message: "" };

function toDatetimeLocal(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function novoAlvo(): AlvoForm {
  return {
    key: crypto.randomUUID(),
    tipoAlvo: "PLANO",
    alvoId: "",
    tipoDesconto: "PRECO_FIXO",
    valorDesconto: "",
  };
}

export function CampanhaFormComercial({
  mode,
  planos,
  pacotes,
  campanha,
}: CampanhaFormProps) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    salvarCampanhaComercial,
    initialState,
  );
  const [nome, setNome] = useState(campanha?.nome ?? "");
  const [descricao, setDescricao] = useState(campanha?.descricao ?? "");
  const [inicioEm, setInicioEm] = useState(
    campanha ? toDatetimeLocal(campanha.inicioEm) : "",
  );
  const [fimEm, setFimEm] = useState(
    campanha ? toDatetimeLocal(campanha.fimEm) : "",
  );
  const [alvos, setAlvos] = useState<AlvoForm[]>(
    campanha?.alvos.length
      ? campanha.alvos.map((a) => ({
          key: crypto.randomUUID(),
          tipoAlvo: a.tipoAlvo,
          alvoId: a.alvoId,
          tipoDesconto: a.tipoDesconto,
          valorDesconto: a.valorDesconto,
        }))
      : [novoAlvo()],
  );
  const [enviarFlag, setEnviarFlag] = useState("0");

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      if (state.campanhaId) {
        router.push("/comercial/campanhas");
        router.refresh();
      }
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  const opcoes = (tipo: TipoAlvo) => (tipo === "PLANO" ? planos : pacotes);

  function atualizarAlvo(key: string, patch: Partial<AlvoForm>) {
    setAlvos((prev) =>
      prev.map((a) => (a.key === key ? { ...a, ...patch } : a)),
    );
  }

  const alvosJson = JSON.stringify(
    alvos
      .filter((a) => a.alvoId && a.valorDesconto !== "")
      .map((a) => ({
        tipoAlvo: a.tipoAlvo,
        alvoId: a.alvoId,
        tipoDesconto: a.tipoDesconto,
        valorDesconto: Number(a.valorDesconto.replace(",", ".")),
      })),
  );

  return (
    <form action={action} className="space-y-6">
      {campanha?.id ? <input type="hidden" name="id" value={campanha.id} /> : null}
      <input type="hidden" name="alvos" value={alvosJson} />
      <input type="hidden" name="enviar" value={enviarFlag} />

      {campanha?.status === "REVISAO_SOLICITADA" && campanha.motivoRevisao ? (
        <div
          className="rounded-xl border border-[var(--status-aguardando)]/40 bg-[var(--status-aguardando)]/10 px-4 py-3 text-[15px] text-foreground"
          role="status"
        >
          <p className="font-semibold">Admin pediu revisão</p>
          <p className="mt-1 text-muted">&ldquo;{campanha.motivoRevisao}&rdquo;</p>
        </div>
      ) : null}

      {campanha ? (
        <p className="text-sm text-muted">
          Status:{" "}
          <span className="font-medium text-foreground">
            {CAMPANHA_STATUS_LABELS[campanha.status]}
          </span>
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-muted mb-1">
            Nome
          </label>
          <input
            name="nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-muted mb-1">
            Descrição
          </label>
          <textarea
            name="descricao"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-muted mb-1">
            Início
          </label>
          <input
            type="datetime-local"
            name="inicioEm"
            value={inicioEm}
            onChange={(e) => setInicioEm(e.target.value)}
            required
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-muted mb-1">
            Fim
          </label>
          <input
            type="datetime-local"
            name="fimEm"
            value={fimEm}
            onChange={(e) => setFimEm(e.target.value)}
            required
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px] outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-foreground text-[15px]">
            Planos e pacotes
          </h2>
          <button
            type="button"
            onClick={() => setAlvos((p) => [...p, novoAlvo()])}
            className="inline-flex items-center rounded-lg text-sm font-medium text-[var(--accent)] hover:underline"
          >
            + Adicionar alvo
          </button>
        </div>

        {alvos.map((alvo) => {
          const lista = opcoes(alvo.tipoAlvo);
          const selecionado = lista.find((o) => o.id === alvo.alvoId);
          return (
            <div
              key={alvo.key}
              className="rounded-xl border border-border bg-background p-4 grid gap-3 sm:grid-cols-2"
            >
              <div>
                <label className="block text-xs text-muted mb-1">Tipo</label>
                <select
                  value={alvo.tipoAlvo}
                  onChange={(e) =>
                    atualizarAlvo(alvo.key, {
                      tipoAlvo: e.target.value as TipoAlvo,
                      alvoId: "",
                    })
                  }
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                >
                  <option value="PLANO">Plano</option>
                  <option value="PACOTE">Pacote</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Alvo</label>
                <select
                  value={alvo.alvoId}
                  onChange={(e) =>
                    atualizarAlvo(alvo.key, { alvoId: e.target.value })
                  }
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                >
                  <option value="">Selecione…</option>
                  {lista.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome} — {formatarMoeda(o.preco)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">
                  Tipo de desconto
                </label>
                <select
                  value={alvo.tipoDesconto}
                  onChange={(e) =>
                    atualizarAlvo(alvo.key, {
                      tipoDesconto: e.target.value as TipoDesconto,
                    })
                  }
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                >
                  <option value="PRECO_FIXO">Preço fixo (R$)</option>
                  <option value="PERCENTUAL">Percentual (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">
                  {alvo.tipoDesconto === "PERCENTUAL"
                    ? "Percentual off"
                    : "Preço final (R$)"}
                </label>
                <input
                  value={alvo.valorDesconto}
                  onChange={(e) =>
                    atualizarAlvo(alvo.key, { valorDesconto: e.target.value })
                  }
                  inputMode="decimal"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm tabular-nums"
                  placeholder={
                    selecionado
                      ? alvo.tipoDesconto === "PERCENTUAL"
                        ? "ex: 10"
                        : `atual ${formatarMoeda(selecionado.preco)}`
                      : "0"
                  }
                />
              </div>
              {alvos.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setAlvos((p) => p.filter((x) => x.key !== alvo.key))
                  }
                  className="sm:col-span-2 inline-flex items-center rounded-lg text-sm text-[var(--error)] hover:underline"
                >
                  Remover alvo
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <button
          type="submit"
          disabled={pending}
          onClick={() => setEnviarFlag("0")}
          className="inline-flex items-center justify-center rounded-xl border border-border bg-surface hover:bg-background text-foreground font-semibold text-[15px] px-5 py-2.5 transition-colors disabled:opacity-60"
        >
          {pending && enviarFlag === "0" ? "Salvando…" : "Salvar rascunho"}
        </button>
        <button
          type="submit"
          disabled={pending}
          onClick={() => setEnviarFlag("1")}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-[15px] px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
        >
          {pending && enviarFlag === "1"
            ? "Enviando…"
            : "Enviar para aprovação"}
        </button>
        <Link
          href="/comercial/campanhas"
          className="inline-flex items-center justify-center rounded-xl border border-border bg-surface hover:bg-background text-foreground font-semibold text-[15px] px-5 py-2.5 transition-colors"
        >
          Cancelar
        </Link>
      </div>

      {mode === "edit" ? null : null}
    </form>
  );
}
