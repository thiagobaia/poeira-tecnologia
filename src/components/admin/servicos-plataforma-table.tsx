"use client";

import { excluirServicoPlataforma } from "@/actions/admin/pedidos-servico";
import { alternarStatusServicoPlataforma } from "@/actions/admin/servicos-plataforma";
import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export type ServicoPlataformaListaItem = {
  id: string;
  nome: string;
  slug: string;
  ativo: boolean;
  destaque: boolean;
  ordem: number;
  contratos: number;
};

export function ServicosPlataformaTable({
  servicos,
}: {
  servicos: ServicoPlataformaListaItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [apagar, setApagar] = useState<ServicoPlataformaListaItem | null>(null);

  function handleApagar(id: string) {
    startTransition(async () => {
      const r = await excluirServicoPlataforma(id);
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.mensagem);
      setApagar(null);
      router.refresh();
    });
  }

  function handleToggle(id: string) {
    startTransition(async () => {
      const result = await alternarStatusServicoPlataforma(id);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  return (
    <>
    <AdminList<ServicoPlataformaListaItem>
      items={servicos}
      keyExtractor={(s) => s.id}
      searchKeys={(s) => [s.nome, s.slug]}
      searchPlaceholder="Buscar serviço por nome ou slug…"
      filters={[
        {
          id: "status",
          label: "Status",
          options: [
            { value: "publicado", label: "Publicados" },
            { value: "oculto", label: "Ocultos" },
            { value: "destaque", label: "Destaque" },
          ],
        },
      ]}
      filterMatch={(s, _id, value) => {
        if (value === "publicado") return s.ativo;
        if (value === "oculto") return !s.ativo;
        if (value === "destaque") return s.destaque;
        return true;
      }}
      columns={[
        {
          header: "Nome",
          cell: (s) => (
            <div>
              <p className="font-medium text-foreground">{s.nome}</p>
              <p className="text-sm text-muted">/{s.slug}</p>
            </div>
          ),
        },
        {
          header: "Status",
          cell: (s) => (
            <div className="flex flex-wrap gap-1.5">
              <Badge variant={s.ativo ? "success" : "neutral"}>
                {s.ativo ? "Publicado" : "Oculto"}
              </Badge>
              {s.destaque ? (
                <span className="rounded-full bg-[#1F5C3F]/15 px-2 py-0.5 text-xs font-medium text-[#1F5C3F] ring-1 ring-[#1F5C3F]/25">
                  Destaque
                </span>
              ) : null}
            </div>
          ),
        },
        { header: "Ordem", cell: (s) => s.ordem },
        { header: "Contratos", cell: (s) => s.contratos },
      ]}
      actions={(s) => [
        { label: "Editar", href: `/admin/servicos/${s.id}` },
        {
          label: s.ativo ? "Ocultar" : "Publicar",
          onClick: () => handleToggle(s.id),
          disabled: () => isPending,
        },
        {
          label: "Apagar",
          onClick: () => setApagar(s),
          variant: "danger" as const,
          disabled: () => isPending || s.contratos > 0,
        },
      ]}
      emptyState={
        <div>
          <p className="text-[15px] text-muted">Nenhum serviço cadastrado.</p>
          <Link
            href="/admin/servicos/novo"
            className="mt-3 inline-block text-[15px] font-medium text-[#1F5C3F] hover:underline"
          >
            Criar primeiro serviço →
          </Link>
        </div>
      }
    />
      {apagar ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => !isPending && setApagar(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="apagar-servico-t" className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 id="apagar-servico-t" className="text-lg font-semibold">Apagar “{apagar.nome}”?</h3>
            <p className="mt-2 text-[15px] text-muted">Sai do catálogo e do site. Os pedidos que citavam este serviço ficam, como pedido geral.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setApagar(null)} disabled={isPending} className="min-h-11 rounded-xl px-4 text-[15px] ring-1 ring-border">
                Cancelar
              </button>
              <button type="button" onClick={() => handleApagar(apagar.id)} disabled={isPending} className="min-h-11 rounded-xl bg-red-600 px-4 text-[15px] font-semibold text-white disabled:opacity-60">
                {isPending ? "Apagando…" : "Apagar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
