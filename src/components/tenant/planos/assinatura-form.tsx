"use client";

import { buscarClientes } from "@/actions/tenant/agenda";
import type { PlanoItem } from "@/components/tenant/planos/types";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { planosApiUrl } from "@/lib/planos-api";
import { formatarMoeda } from "@/lib/format";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type ClienteBusca = { id: string; nome: string; telefone: string };

type AssinaturaFormProps = {
  tenantSlug: string;
  planos: PlanoItem[];
  planoPreSelecionado?: string;
  onClose: () => void;
  onSaved: () => void;
};

export function AssinaturaForm({
  tenantSlug,
  planos,
  planoPreSelecionado,
  onClose,
  onSaved,
}: AssinaturaFormProps) {
  const [salvando, setSalvando] = useState(false);
  const [busca, setBusca] = useState("");
  const [clientes, setClientes] = useState<ClienteBusca[]>([]);
  const [clienteSelecionado, setClienteSelecionado] = useState<ClienteBusca | null>(null);
  const [planoId, setPlanoId] = useState(planoPreSelecionado ?? "");
  const [observacao, setObservacao] = useState("");

  const planosAtivos = planos.filter((p) => p.ativo);
  const planoSel = planosAtivos.find((p) => p.id === planoId);

  useEffect(() => {
    if (busca.trim().length < 2) {
      setClientes([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const result = await buscarClientes(tenantSlug, busca);
        setClientes(result);
      } catch {
        setClientes([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [busca, tenantSlug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clienteSelecionado) {
      toast.error("Selecione um cliente.");
      return;
    }
    if (!planoId) {
      toast.error("Selecione um plano.");
      return;
    }

    setSalvando(true);
    try {
      const res = await fetch(planosApiUrl(tenantSlug, "/assinaturas"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planoId,
          clienteId: clienteSelecionado.id,
          observacao: observacao.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao vincular.");
      toast.success("Cliente vinculado e plano ativado.");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao vincular.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Janela titulo="Colocar cliente no clube" onClose={onClose}>
      <form onSubmit={handleSubmit} className="grid gap-5">
        {clienteSelecionado ? (
          <div className="flex items-center gap-3 rounded-[22px] bg-[var(--trilho)] p-3">
            <AvatarIniciais nome={clienteSelecionado.nome} className="!bg-surface" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{clienteSelecionado.nome}</span>
              <span className="block text-sm text-aco">{clienteSelecionado.telefone}</span>
            </span>
            <button type="button" onClick={() => setClienteSelecionado(null)} aria-label="Trocar cliente" className="grid size-10 place-items-center rounded-full text-aco hover:bg-surface">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <div>
            <input autoFocus className={PANEL_INPUT_CLASS} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome ou telefone do cliente" aria-label="Buscar cliente" />
            {clientes.length > 0 ? (
              <ul className="-mx-2 mt-2 max-h-52 overflow-y-auto">
                {clientes.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setClienteSelecionado(c);
                        setBusca("");
                        setClientes([]);
                      }}
                      className="linha-folha flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left"
                    >
                      <AvatarIniciais nome={c.nome} />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium">{c.nome}</span>
                        <span className="block text-sm text-aco">{c.telefone}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}

        <div role="group" aria-label="Plano" className="grid gap-2">
          {planosAtivos.map((p) => (
            <button key={p.id} type="button" aria-pressed={planoId === p.id} onClick={() => setPlanoId(p.id)} className="flex min-h-14 items-center justify-between gap-3 rounded-[22px] bg-[var(--trilho)] px-5 text-left aria-pressed:bg-foreground aria-pressed:text-[var(--background)]">
              <span className="min-w-0 truncate text-[15px] font-medium">{p.nome}</span>
              <span className="shrink-0 text-[17px] tabular-nums tracking-[-0.02em]">{formatarMoeda(p.preco)}</span>
            </button>
          ))}
        </div>

        <textarea className={PANEL_INPUT_CLASS} rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Observação, se quiser" aria-label="Observação" />

        <button type="submit" disabled={salvando || !clienteSelecionado || !planoId} className="btn-tinta w-full justify-center">
          {salvando ? "Salvando…" : planoSel ? `Ativar por ${planoSel.duracaoDias} dias` : "Ativar"}
        </button>
      </form>
    </Janela>
  );
}
