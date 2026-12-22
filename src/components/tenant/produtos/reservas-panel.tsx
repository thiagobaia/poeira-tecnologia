"use client";

import type { ReservaItem } from "@/components/tenant/produtos/types";
import { formatarData, formatarMoeda } from "@/lib/format";
import { produtosApiUrl } from "@/lib/produtos-api";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel, PanelRows } from "@/components/ui/panel";
import { RowMenu } from "@/components/ui/row-menu";
import { Bookmark, Package } from "lucide-react";
import { toast } from "sonner";

const STATUS_LABELS: Record<ReservaItem["status"], string> = {
  PENDENTE: "Pendente",
  CONFIRMADA: "Confirmada",
  RETIRADA: "Retirada",
  CANCELADA: "Cancelada",
};

const STATUS_ORDER: ReservaItem["status"][] = [
  "PENDENTE",
  "CONFIRMADA",
  "RETIRADA",
  "CANCELADA",
];

type ReservasPanelProps = {
  tenantSlug: string;
  reservas: ReservaItem[];
  onAtualizado: () => void;
};

export function ReservasPanel({
  tenantSlug,
  reservas,
  onAtualizado,
}: ReservasPanelProps) {
  async function atualizarStatus(id: string, status: ReservaItem["status"]) {
    try {
      const res = await fetch(produtosApiUrl(tenantSlug, "/reservas"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao atualizar.");
      toast.success("Reserva atualizada.");
      onAtualizado();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar.");
    }
  }

  return (
    <div className="space-y-6">
      {STATUS_ORDER.map((status) => {
        const grupo = reservas.filter((r) => r.status === status);
        if (grupo.length === 0) return null;

        return (
          <Panel key={status} title={`${STATUS_LABELS[status]} · ${grupo.length}`} padded={false}>
            <PanelRows>
              {grupo.map((r) => (
                <li
                  key={r.id}
                  className={cn(
                    "flex items-center gap-4 px-5 py-3",
                    status === "CANCELADA" && "opacity-60",
                  )}
                >
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border">
                    {r.produtoFoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.produtoFoto} alt="" className="size-full object-cover" />
                    ) : (
                      <Package className="size-5 text-aco" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-foreground">
                      {r.produtoNome}
                      {r.variacaoNome ? (
                        <span className="ml-1 font-normal text-aco">· {r.variacaoNome}</span>
                      ) : null}
                    </p>
                    <p className="truncate text-sm text-aco">
                      {r.clienteNome ? `${r.clienteNome} · ` : ""}
                      {r.quantidade} un. · {formatarMoeda(r.precoAtual * r.quantidade)}
                      {r.dataPrevista ? ` · ${formatarData(new Date(r.dataPrevista))}` : ""}
                    </p>
                  </div>
                  {status === "PENDENTE" || status === "CONFIRMADA" ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => atualizarStatus(r.id, "RETIRADA")}
                        className="shrink-0"
                      >
                        Marcar retirada
                      </Button>
                      <RowMenu
                        itens={[
                          ...(status === "PENDENTE"
                            ? [{ label: "Confirmar", onSelect: () => atualizarStatus(r.id, "CONFIRMADA") }]
                            : []),
                          {
                            label: "Cancelar",
                            destrutivo: true,
                            onSelect: () => atualizarStatus(r.id, "CANCELADA"),
                          },
                        ]}
                      />
                    </>
                  ) : null}
                </li>
              ))}
            </PanelRows>
          </Panel>
        );
      })}

      {reservas.length === 0 ? (
        <Panel>
          <EmptyState
            icone={<Bookmark />}
            titulo="Nenhuma reserva"
            texto="Reservas feitas pelo app aparecem aqui."
          />
        </Panel>
      ) : null}
    </div>
  );
}
