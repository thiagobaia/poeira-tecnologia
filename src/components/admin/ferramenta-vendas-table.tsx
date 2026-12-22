"use client";

import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import { formatarDataHora, formatarMoeda } from "@/lib/format";

export type VendaFerramentaItem = {
  id: string;
  clienteNome: string;
  email: string;
  ferramentaId: string;
  ferramentaNome: string;
  valorPago: string;
  metodoPagamento: string;
  status: string;
  criadoEm: string;
};

function variantStatus(status: string) {
  if (status === "PAGO") return "success" as const;
  if (status === "PENDENTE") return "warning" as const;
  if (status === "REEMBOLSADO") return "neutral" as const;
  return "error" as const;
}

export function FerramentaVendasTable({
  vendas,
  ferramentas,
}: {
  vendas: VendaFerramentaItem[];
  ferramentas: { id: string; nome: string }[];
}) {
  const csvHref = `/api/admin/financeiro/transacoes?tipo=FERRAMENTA&format=csv`;

  return (
    <AdminList
      items={vendas}
      keyExtractor={(v) => v.id}
      searchKeys={(v) => [v.clienteNome, v.email, v.ferramentaNome]}
      searchPlaceholder="Buscar por cliente, e-mail ou ferramenta…"
      filters={[
        {
          id: "ferramenta",
          label: "Ferramenta",
          options: ferramentas.map((f) => ({ value: f.id, label: f.nome })),
        },
        {
          id: "status",
          label: "Status",
          options: [
            { value: "PAGO", label: "Pago" },
            { value: "PENDENTE", label: "Pendente" },
            { value: "REEMBOLSADO", label: "Reembolsado" },
            { value: "FALHOU", label: "Falhou" },
          ],
        },
        {
          id: "metodo",
          label: "Método",
          options: [
            { value: "PIX", label: "Pix" },
            { value: "CARTAO", label: "Cartão" },
          ],
        },
      ]}
      filterMatch={(item, filterId, value) => {
        if (filterId === "ferramenta") return item.ferramentaId === value;
        if (filterId === "status") return item.status === value;
        if (filterId === "metodo") {
          const m = item.metodoPagamento.toUpperCase();
          if (value === "PIX") return m === "PIX";
          if (value === "CARTAO")
            return m === "CARTAO" || m === "CREDIT_CARD" || m === "DEBIT_CARD";
        }
        return true;
      }}
      columns={[
        {
          header: "Cliente",
          cell: (v) => (
            <div>
              <p className="font-medium">{v.clienteNome}</p>
              <p className="text-sm text-muted">{v.email}</p>
            </div>
          ),
        },
        {
          header: "Ferramenta",
          cell: (v) => v.ferramentaNome,
        },
        {
          header: "Valor",
          cell: (v) => (
            <span className="font-semibold text-emerald-600">
              {formatarMoeda(v.valorPago)}
            </span>
          ),
        },
        { header: "Método", cell: (v) => v.metodoPagamento },
        {
          header: "Status",
          cell: (v) => (
            <Badge variant={variantStatus(v.status)}>{v.status}</Badge>
          ),
        },
        {
          header: "Data",
          cell: (v) => (
            <span className="text-muted">{formatarDataHora(v.criadoEm)}</span>
          ),
        },
      ]}
      rightSlot={
        <a
          href={csvHref}
          className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium"
        >
          Exportar CSV
        </a>
      }
      emptyState="Nenhuma venda ainda."
    />
  );
}
