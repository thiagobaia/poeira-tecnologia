"use client";

import {
  atualizarStatusContratoServico,
  excluirContratoServico,
} from "@/actions/admin/servicos-plataforma";
import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import { formatarData, formatarMoeda } from "@/lib/format";
import {
  CONTRATO_SERVICO_STATUS,
  rotuloStatusContrato,
  rotuloTipoContrato,
} from "@/lib/servicos-plataforma";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export type ContratoListaItem = {
  id: string;
  tipo: string;
  status: string;
  valor: string | null;
  linkPagamento: string | null;
  criadoEm: string;
  servicoNome: string;
  clienteNome: string;
  clienteEmail: string;
  proximaCobranca: string | null;
};

export function ContratosServicoTable({
  contratos,
  tipos,
}: {
  contratos: ContratoListaItem[];
  tipos: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState<ContratoListaItem | null>(
    null,
  );

  function onStatus(id: string, status: string) {
    start(async () => {
      const result = await atualizarStatusContratoServico(id, status);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  function onExcluir(id: string) {
    start(async () => {
      const result = await excluirContratoServico(id);
      if (result.success) {
        toast.success(result.message);
        setConfirmDelete(null);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  return (
    <>
      <AdminList
        items={contratos}
        keyExtractor={(c) => c.id}
        searchKeys={(c) => [
          c.clienteNome,
          c.clienteEmail,
          c.servicoNome,
        ]}
        searchPlaceholder="Buscar por cliente, e-mail ou serviço…"
        filters={[
          {
            id: "status",
            label: "Status",
            options: CONTRATO_SERVICO_STATUS.map((s) => ({
              value: s,
              label: rotuloStatusContrato(s),
            })),
          },
          {
            id: "tipo",
            label: "Tipo",
            options: tipos.map((t) => ({
              value: t,
              label: rotuloTipoContrato(t),
            })),
          },
        ]}
        filterMatch={(item, filterId, value) => {
          if (filterId === "status") return item.status === value;
          if (filterId === "tipo") return item.tipo === value;
          return true;
        }}
        columns={[
          {
            header: "Cliente",
            cell: (c) => (
              <div>
                <p className="font-medium">{c.clienteNome}</p>
                <p className="text-sm text-muted">{c.clienteEmail}</p>
              </div>
            ),
          },
          { header: "Serviço", cell: (c) => c.servicoNome },
          { header: "Tipo", cell: (c) => rotuloTipoContrato(c.tipo) },
          {
            header: "Valor",
            cell: (c) => (
              <span className="font-semibold text-emerald-600">
                {c.valor ? formatarMoeda(c.valor) : "—"}
              </span>
            ),
          },
          {
            header: "Status",
            cell: (c) => (
              <div className="space-y-2">
                <Badge variant={c.status === "ATIVO" ? "success" : "neutral"}>
                  {rotuloStatusContrato(c.status)}
                </Badge>
                <select
                  className="block rounded-lg border border-border bg-surface px-2 py-1 text-xs"
                  defaultValue={c.status}
                  disabled={pending}
                  onChange={(e) => onStatus(c.id, e.target.value)}
                >
                  {CONTRATO_SERVICO_STATUS.map((s) => (
                    <option key={s} value={s}>
                      {rotuloStatusContrato(s)}
                    </option>
                  ))}
                </select>
              </div>
            ),
          },
          {
            header: "Datas",
            cell: (c) => (
              <div className="text-sm">
                <p className="text-muted">Criado {formatarData(c.criadoEm)}</p>
                {c.proximaCobranca ? (
                  <p>Próx.: {formatarData(c.proximaCobranca)}</p>
                ) : null}
                {c.linkPagamento ? (
                  <a
                    href={c.linkPagamento}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-[#1F5C3F] underline"
                  >
                    Link pagamento
                  </a>
                ) : null}
              </div>
            ),
          },
        ]}
        actions={(c) => [
          {
            label: "Excluir",
            onClick: () => setConfirmDelete(c),
            variant: "danger" as const,
            disabled: () => pending,
          },
        ]}
        emptyState="Nenhum contrato ainda."
      />

      {confirmDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => !pending && setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-border bg-surface p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold">Excluir contrato</h3>
            <p className="mt-2 text-sm text-muted">
              Esta ação é <strong className="text-red-500">irreversível</strong>.
              O contrato de <strong>{confirmDelete.clienteNome}</strong> (
              {confirmDelete.servicoNome}) será removido permanentemente.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={pending}
                className="rounded-md border border-border px-3 py-1.5 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => onExcluir(confirmDelete.id)}
                disabled={pending}
                className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {pending ? "Excluindo…" : "Excluir permanentemente"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
