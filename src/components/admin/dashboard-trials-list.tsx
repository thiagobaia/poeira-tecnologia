"use client";

import { AdminList } from "@/components/admin/admin-list";
import { formatarData } from "@/lib/format";
import { cn } from "@/lib/cn";

type TrialItem = {
  id: string;
  nome: string;
  email: string;
  criadoEm: string;
  trialExpiraEm: string | null;
  diasRestantes: number;
};

export function DashboardTrialsList({ items }: { items: TrialItem[] }) {
  return (
    <AdminList
      items={items}
      keyExtractor={(item) => item.id}
      searchKeys={(item) => [item.nome, item.email]}
      searchPlaceholder="Buscar por nome ou e-mail"
      filters={[
        {
          id: "urgencia",
          label: "Urgência",
          options: [
            { value: "hoje", label: "Vence hoje" },
            { value: "3dias", label: "≤ 3 dias" },
            { value: "7dias", label: "≤ 7 dias" },
          ],
        },
      ]}
      filterMatch={(item, filterId, value) => {
        if (filterId !== "urgencia") return true;
        if (value === "hoje") return item.diasRestantes <= 1;
        if (value === "3dias") return item.diasRestantes <= 3;
        if (value === "7dias") return item.diasRestantes <= 7;
        return true;
      }}
      columns={[
        {
          header: "Cliente",
          cell: (item) => (
            <div>
              <p className="font-medium text-foreground">{item.nome}</p>
              <p className="text-sm text-muted">{item.email}</p>
            </div>
          ),
        },
        {
          header: "Criado em",
          cell: (item) => (
            <span className="text-muted">{formatarData(item.criadoEm)}</span>
          ),
        },
        {
          header: "Vence em",
          cell: (item) => (
            <span className="text-muted">
              {item.trialExpiraEm ? formatarData(item.trialExpiraEm) : "—"}
            </span>
          ),
        },
        {
          header: "Dias restantes",
          cell: (item) => (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                item.diasRestantes <= 1
                  ? "bg-red-500/10 text-red-600"
                  : item.diasRestantes <= 3
                    ? "bg-amber-500/10 text-amber-700"
                    : "bg-emerald-500/10 text-emerald-600",
              )}
            >
              {item.diasRestantes} {item.diasRestantes === 1 ? "dia" : "dias"}
            </span>
          ),
        },
      ]}
      actions={(item) => [
        {
          label: "Abrir cliente",
          href: `/admin/contas?busca=${encodeURIComponent(item.email)}`,
        },
      ]}
      emptyState="Sem trials nessa condição."
    />
  );
}
