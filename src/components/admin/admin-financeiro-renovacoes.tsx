"use client";

import { Avatar, Cartao, Dinheiro, Selo } from "@/components/admin-novo/kit";
import { cn } from "@/lib/cn";
import { Ban } from "lucide-react";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import type { RenovacaoAdmin } from "@/lib/admin-financeiro";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

function rotulo(status: RenovacaoAdmin["status"]) {
  if (status === "ativa") return "Ativa";
  if (status === "pausada") return "Pausada";
  if (status === "pendente") return "Pendente";
  if (status === "vencida") return "Vencida";
  return "Cancelada";
}

export function AdminFinanceiroRenovacoes({
  itens,
  total,
  page,
  pageSize,
}: {
  itens: RenovacaoAdmin[];
  total: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const [cancelando, setCancelando] = useState<string | null>(null);

  async function cancelar(id: string) {
    if (
      !window.confirm(
        "Cancelar esta assinatura no Mercado Pago? O cliente perde a renovação automática.",
      )
    ) {
      return;
    }
    setCancelando(id);
    try {
      const res = await fetch(`/api/admin/financeiro/renovacoes/${id}/cancelar`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível cancelar.");
        return;
      }
      toast.success(data.message ?? "Assinatura cancelada.");
      router.refresh();
    } catch {
      toast.error("Falha ao cancelar.");
    } finally {
      setCancelando(null);
    }
  }

  function irPagina(next: number) {
    router.push(`/admin/financeiro/renovacoes?page=${next}`);
  }

  const aReceber = itens.filter((s) => s.status === "ativa").reduce((a, s) => a + Number(s.valor), 0);
  const falharam = itens.filter((s) => s.cobrancaFalhou).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Cartao escuro className="col-span-2 sm:col-span-1">
          <p className="text-sm font-medium">A receber nesta lista</p>
          <p className="mt-3 font-display text-3xl font-bold"><Dinheiro valor={aReceber} /></p>
        </Cartao>
        <Cartao>
          <p className="text-sm font-medium text-foreground">Assinaturas</p>
          <p className="mt-3 font-display text-3xl font-bold text-foreground">{total}</p>
        </Cartao>
        <Cartao>
          <p className="text-sm font-medium text-foreground">Cobrança falhou</p>
          <p className={cn("mt-3 font-display text-3xl font-bold", falharam ? "text-red-600" : "text-foreground")}>{falharam}</p>
        </Cartao>
      </div>

      <div className="admin-cartao overflow-hidden rounded-[22px]">
        {itens.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-semibold text-foreground">Nenhuma assinatura ainda</p>
            <p className="mt-1 text-sm text-muted">Quando um cliente assinar um plano, a próxima cobrança dele aparece aqui.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--color-border-subtle,var(--border))]">
            {itens.map((s) => {
              const data = s.proximaCobranca ? new Date(s.proximaCobranca) : null;
              const podeCancelar = s.status === "ativa" || s.status === "pausada" || s.status === "pendente";
              return (
                <li key={s.id} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:flex-nowrap sm:px-5">
                  <span className="admin-dia grid w-12 shrink-0 place-items-center rounded-2xl py-1.5 text-center leading-tight">
                    {data ? (
                      <>
                        <span className="text-[10px] uppercase text-muted">{data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                        <span className="text-lg font-bold text-foreground">{data.getDate()}</span>
                      </>
                    ) : <span className="py-2 text-muted">—</span>}
                  </span>
                  <Avatar nome={s.clienteNome} tamanho={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">{s.clienteNome}</span>
                    <span className="block truncate text-sm text-muted">{s.planoNome} · {s.clienteEmail}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Selo tom={s.status === "ativa" ? "verde" : s.status === "pausada" || s.status === "pendente" ? "ambar" : "cinza"}>{rotulo(s.status)}</Selo>
                    {s.cobrancaFalhou ? <Selo tom="vermelho">Cobrança falhou</Selo> : null}
                  </span>
                  <span className="w-28 text-right font-semibold text-foreground"><Dinheiro valor={Number(s.valor)} /></span>
                  {podeCancelar ? (
                    <button
                      type="button"
                      title="Cancelar assinatura"
                      aria-label={`Cancelar assinatura de ${s.clienteNome}`}
                      disabled={cancelando === s.id}
                      onClick={() => void cancelar(s.id)}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted opacity-60 transition hover:bg-red-500/10 hover:text-red-600 group-hover:opacity-100 disabled:opacity-40"
                    >
                      <Ban className="size-4" aria-hidden />
                    </button>
                  ) : <span className="size-9 shrink-0" />}
                </li>
              );
            })}
          </ul>
        )}
        {totalPages > 1 ? (
          <div className="border-t border-[var(--color-border-subtle,var(--border))] p-4">
            <PremiumPagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              onPrevious={() => irPagina(Math.max(1, page - 1))}
              onNext={() => irPagina(Math.min(totalPages, page + 1))}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
