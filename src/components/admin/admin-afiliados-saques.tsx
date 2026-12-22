"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import { formatarDataHora, formatarMoeda } from "@/lib/format";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type SaqueItem = {
  id: string;
  valorSolicitado: string;
  valorLiquido: string;
  taxaSaque: string;
  status: string;
  pixChave: string;
  pixTipo: string;
  solicitadoEm: string;
  pagoEm: string | null;
  observacao: string | null;
  afiliado: {
    id: string;
    nome: string;
    email: string;
    telefone: string | null;
  };
};

export function AdminAfiliadosSaques({
  status,
}: {
  status: "SOLICITADO" | "PAGO";
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [dados, setDados] = useState<{
    saques: SaqueItem[];
    total: number;
    pageSize: number;
  } | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [motivoRejeicao, setMotivoRejeicao] = useState<{
    id: string;
    motivo: string;
  } | null>(null);
  const [processandoId, setProcessandoId] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const params = new URLSearchParams({
        status,
        page: String(page),
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(
        `/api/admin/saques/listar?${params.toString()}`,
      );
      const data = (await res.json()) as {
        saques: SaqueItem[];
        total: number;
        pageSize: number;
      };
      setDados(data);
    } catch {
      setDados({ saques: [], total: 0, pageSize: 20 });
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page]);

  useEffect(() => {
    setPage(1);
    const timer = setTimeout(() => void carregar(), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, status]);

  const totalPages = dados
    ? Math.max(1, Math.ceil(dados.total / dados.pageSize))
    : 1;

  async function aprovarSaque(id: string) {
    setProcessandoId(id);
    try {
      const res = await fetch("/api/admin/saques/aprovar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saqueId: id }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Erro.");
        return;
      }
      toast.success(data.message ?? "Saque marcado como pago.");
      await carregar();
    } finally {
      setProcessandoId(null);
    }
  }

  async function rejeitarSaque(id: string, motivo: string) {
    if (!motivo.trim()) {
      toast.error("Informe o motivo.");
      return;
    }
    setProcessandoId(id);
    try {
      const res = await fetch("/api/admin/saques/rejeitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saqueId: id, motivo }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Erro.");
        return;
      }
      toast.success(data.message ?? "Saque rejeitado.");
      setMotivoRejeicao(null);
      await carregar();
    } finally {
      setProcessandoId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por afiliado (nome ou e-mail)…"
          className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#1F5C3F]"
        />
      </div>

      {carregando ? (
        <AdminCard static className="p-8 text-center text-sm text-muted">
          Carregando…
        </AdminCard>
      ) : dados && dados.saques.length > 0 ? (
        <AdminCard static className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-widest text-muted">
                  <th className="px-4 py-3 font-medium">Afiliado</th>
                  <th className="px-4 py-3 font-medium">Valor</th>
                  <th className="px-4 py-3 font-medium">PIX</th>
                  <th className="px-4 py-3 font-medium">
                    {status === "SOLICITADO" ? "Solicitado em" : "Pago em"}
                  </th>
                  {status === "SOLICITADO" ? (
                    <th className="px-4 py-3 text-right font-medium">Ações</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {dados.saques.map((s) => (
                  <tr key={s.id} className="border-b border-border/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {s.afiliado.nome}
                      </p>
                      <p className="text-xs text-muted">{s.afiliado.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-emerald-600">
                        {formatarMoeda(s.valorLiquido)}
                      </p>
                      <p className="text-xs text-muted">
                        Bruto: {formatarMoeda(s.valorSolicitado)}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {s.pixTipo}: {s.pixChave}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {formatarDataHora(
                        status === "SOLICITADO" ? s.solicitadoEm : s.pagoEm ?? s.solicitadoEm,
                      )}
                    </td>
                    {status === "SOLICITADO" ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => aprovarSaque(s.id)}
                            disabled={processandoId === s.id}
                            className="rounded-md bg-emerald-500 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Marcar como pago
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMotivoRejeicao({ id: s.id, motivo: "" })
                            }
                            disabled={processandoId === s.id}
                            className="rounded-md border border-red-500/30 px-3 py-1 text-xs font-semibold text-red-500 disabled:opacity-50"
                          >
                            Rejeitar
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border p-3">
            <PremiumPagination
              page={page}
              totalPages={totalPages}
              totalItems={dados.total}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          </div>
        </AdminCard>
      ) : (
        <AdminCard static className="p-8 text-center text-sm text-muted">
          {status === "SOLICITADO"
            ? "Nenhum saque pendente. 🎉"
            : "Nenhum saque pago no período."}
        </AdminCard>
      )}

      {motivoRejeicao ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setMotivoRejeicao(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold">Rejeitar saque</h3>
            <p className="mt-1 text-sm text-muted">
              O saldo será devolvido ao afiliado. Informe o motivo:
            </p>
            <textarea
              value={motivoRejeicao.motivo}
              onChange={(e) =>
                setMotivoRejeicao((prev) =>
                  prev ? { ...prev, motivo: e.target.value } : prev,
                )
              }
              rows={3}
              className="mt-3 w-full rounded-lg border border-border bg-background p-3 text-sm"
              placeholder="Ex.: chave PIX inválida"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMotivoRejeicao(null)}
                className="rounded-md border border-border px-3 py-1.5 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() =>
                  rejeitarSaque(motivoRejeicao.id, motivoRejeicao.motivo)
                }
                disabled={processandoId === motivoRejeicao.id}
                className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Rejeitar saque
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
