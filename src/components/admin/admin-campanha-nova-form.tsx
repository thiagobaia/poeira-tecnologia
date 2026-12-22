"use client";

import {
  salvarCampanhaAdmin,
  type AdminCampanhaState,
} from "@/actions/admin/campanhas";
import type { TipoAlvo, TipoDesconto } from "@/generated/prisma/client";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

type OpcaoAlvo = { id: string; nome: string; preco: string; tipo: TipoAlvo };

type AlvoForm = {
  key: string;
  tipoAlvo: TipoAlvo;
  alvoId: string;
  tipoDesconto: TipoDesconto;
  valorDesconto: string;
};

const initial: AdminCampanhaState = { success: false, message: "" };

function novoAlvo(): AlvoForm {
  return {
    key: crypto.randomUUID(),
    tipoAlvo: "PLANO",
    alvoId: "",
    tipoDesconto: "PRECO_FIXO",
    valorDesconto: "",
  };
}

export function AdminCampanhaNovaForm({
  planos,
  pacotes,
}: {
  planos: OpcaoAlvo[];
  pacotes: OpcaoAlvo[];
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(salvarCampanhaAdmin, initial);
  const [publicar, setPublicar] = useState(true);
  const [alvos, setAlvos] = useState<AlvoForm[]>([novoAlvo()]);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      router.push(state.campanhaId ? `/admin/campanhas/${state.campanhaId}` : "/admin/campanhas");
      router.refresh();
    } else toast.error(state.message);
  }, [state, router]);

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

  const opcoes = (t: TipoAlvo) => (t === "PLANO" ? planos : pacotes);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="alvos" value={alvosJson} />
      <input type="hidden" name="publicarAprovada" value={publicar ? "1" : "0"} />

      <label className="flex items-center gap-3 text-[15px] text-foreground">
        <input
          type="checkbox"
          checked={publicar}
          onChange={(e) => setPublicar(e.target.checked)}
          className="size-4"
        />
        Publicar já aprovada
      </label>

      <div>
        <label className="block text-sm text-muted mb-1">Nome</label>
        <input
          name="nome"
          required
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px]"
        />
      </div>
      <div>
        <label className="block text-sm text-muted mb-1">Descrição</label>
        <textarea
          name="descricao"
          rows={3}
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px]"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-muted mb-1">Início</label>
          <input
            type="datetime-local"
            name="inicioEm"
            required
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px]"
          />
        </div>
        <div>
          <label className="block text-sm text-muted mb-1">Fim</label>
          <input
            type="datetime-local"
            name="fimEm"
            required
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-[15px]"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between">
          <h2 className="font-semibold text-[15px]">Alvos</h2>
          <button
            type="button"
            onClick={() => setAlvos((p) => [...p, novoAlvo()])}
            className="inline-flex items-center rounded-lg text-sm font-medium text-[var(--accent)] hover:underline"
          >
            + Alvo
          </button>
        </div>
        {alvos.map((alvo) => (
          <div
            key={alvo.key}
            className="grid gap-3 sm:grid-cols-2 rounded-xl border border-border p-4"
          >
            <select
              value={alvo.tipoAlvo}
              onChange={(e) =>
                setAlvos((p) =>
                  p.map((x) =>
                    x.key === alvo.key
                      ? {
                          ...x,
                          tipoAlvo: e.target.value as TipoAlvo,
                          alvoId: "",
                        }
                      : x,
                  ),
                )
              }
              className="rounded-lg border border-border px-3 py-2 text-sm"
            >
              <option value="PLANO">Plano</option>
              <option value="PACOTE">Pacote</option>
            </select>
            <select
              value={alvo.alvoId}
              onChange={(e) =>
                setAlvos((p) =>
                  p.map((x) =>
                    x.key === alvo.key ? { ...x, alvoId: e.target.value } : x,
                  ),
                )
              }
              className="rounded-lg border border-border px-3 py-2 text-sm"
            >
              <option value="">Selecione…</option>
              {opcoes(alvo.tipoAlvo).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome} — {formatarMoeda(o.preco)}
                </option>
              ))}
            </select>
            <select
              value={alvo.tipoDesconto}
              onChange={(e) =>
                setAlvos((p) =>
                  p.map((x) =>
                    x.key === alvo.key
                      ? {
                          ...x,
                          tipoDesconto: e.target.value as TipoDesconto,
                        }
                      : x,
                  ),
                )
              }
              className="rounded-lg border border-border px-3 py-2 text-sm"
            >
              <option value="PRECO_FIXO">Preço fixo</option>
              <option value="PERCENTUAL">Percentual</option>
            </select>
            <input
              value={alvo.valorDesconto}
              onChange={(e) =>
                setAlvos((p) =>
                  p.map((x) =>
                    x.key === alvo.key
                      ? { ...x, valorDesconto: e.target.value }
                      : x,
                  ),
                )
              }
              className="rounded-lg border border-border px-3 py-2 text-sm tabular-nums"
              placeholder="Valor"
            />
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold text-[15px] px-5 py-2.5 shadow-sm transition-colors disabled:opacity-60"
        >
          {pending ? "Salvando…" : "Salvar campanha"}
        </button>
        <Link
          href="/admin/campanhas"
          className="inline-flex items-center justify-center rounded-xl border border-border bg-surface hover:bg-background text-foreground font-semibold text-[15px] px-5 py-2.5 transition-colors"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
