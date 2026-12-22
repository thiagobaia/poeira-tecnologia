"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import { formatarMoeda } from "@/lib/format";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type Item = {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  codigoIndicacao: string;
  nivel: number;
  status: string;
  totalCadastros: number;
  totalClientesAtivos: number;
  totalComissaoDisponivel: string;
  totalComissaoPaga: string;
  totalComissaoPendente: string;
  createdAt: string;
};

export function AdminAfiliadosBusca({
  onAbrir,
}: {
  onAbrir: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [carregando, setCarregando] = useState(false);
  const [dados, setDados] = useState<{
    afiliados: Item[];
    total: number;
    pageSize: number;
  } | null>(null);

  useEffect(() => {
    const termo = q.trim();
    if (termo.length < 2) {
      setDados(null);
      return;
    }
    const timer = setTimeout(async () => {
      setCarregando(true);
      try {
        const params = new URLSearchParams({
          q: termo,
          page: String(page),
        });
        const res = await fetch(
          `/api/admin/afiliados/buscar?${params.toString()}`,
        );
        const data = (await res.json()) as {
          afiliados: Item[];
          total: number;
          pageSize: number;
        };
        setDados(data);
      } catch {
        setDados({ afiliados: [], total: 0, pageSize: 20 });
      } finally {
        setCarregando(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q, page]);

  useEffect(() => {
    setPage(1);
  }, [q]);

  const totalPages = dados
    ? Math.max(1, Math.ceil(dados.total / dados.pageSize))
    : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[280px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome, e-mail ou código de indicação (mín. 2 caracteres)…"
            className="w-full rounded-lg border border-border bg-background py-3 pl-9 pr-3 text-sm outline-none focus:border-[#1F5C3F]"
            autoFocus
          />
        </div>
        <Link
          href="/afiliados/entrar"
          className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground"
          target="_blank"
        >
          Fluxo de cadastro
        </Link>
      </div>

      {q.trim().length < 2 ? (
        <AdminCard static className="p-12 text-center">
          <Search className="mx-auto mb-3 h-8 w-8 text-muted" aria-hidden />
          <p className="text-sm text-muted">
            Comece a digitar para localizar afiliados. Nada de listão gigante
            — a busca escala para milhares de cadastros.
          </p>
        </AdminCard>
      ) : carregando ? (
        <AdminCard static className="p-8 text-center text-sm text-muted">
          Buscando…
        </AdminCard>
      ) : dados && dados.afiliados.length > 0 ? (
        <AdminCard static className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="px-4 py-3 font-medium">Afiliado</th>
                  <th className="px-4 py-3 font-medium">Indicações</th>
                  <th className="px-4 py-3 font-medium">Comissão disponível</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.afiliados.map((a) => (
                  <tr key={a.id} className="border-b border-border/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.nome}</p>
                      <p className="text-xs text-muted">
                        {a.email} · {a.codigoIndicacao}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {a.totalClientesAtivos} ativos ·{" "}
                      <span className="text-muted">
                        {a.totalCadastros} total
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">
                      {formatarMoeda(a.totalComissaoDisponivel)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          a.status === "ATIVO"
                            ? "rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-600"
                            : a.status === "BLOQUEADO"
                              ? "rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-600"
                              : "rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-700"
                        }
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onAbrir(a.id)}
                        className="rounded-md border border-border px-3 py-1 text-xs font-medium hover:bg-foreground/5"
                      >
                        Visualizar
                      </button>
                    </td>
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
          Nenhum afiliado com esse termo.
        </AdminCard>
      )}
    </div>
  );
}
