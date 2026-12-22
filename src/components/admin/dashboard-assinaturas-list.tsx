"use client";

import { AdminList } from "@/components/admin/admin-list";
import { formatarData } from "@/lib/format";

type AssinaturaItem = {
  id: string;
  accountId: string;
  nome: string;
  email: string;
  plano: string;
  valor: number;
  valorFormatado: string;
  desde: string;
  proximaCobranca: string | null;
};

export function DashboardAssinaturasList({
  items,
  anual = false,
}: {
  items: AssinaturaItem[];
  anual?: boolean;
}) {
  return (
    <AdminList
      items={items}
      keyExtractor={(item) => item.id}
      searchKeys={(item) => [item.nome, item.email, item.plano]}
      searchPlaceholder="Buscar por nome, e-mail ou plano"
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
        { header: "Plano", cell: (item) => item.plano },
        {
          header: anual ? "Valor anual" : "Valor mensal",
          cell: (item) => (
            <span className="font-semibold text-emerald-600">
              {item.valorFormatado}
            </span>
          ),
        },
        {
          header: "Cliente desde",
          cell: (item) => (
            <span className="text-muted">{formatarData(item.desde)}</span>
          ),
        },
        {
          header: "Próxima cobrança",
          cell: (item) => (
            <span className="text-muted">
              {item.proximaCobranca ? formatarData(item.proximaCobranca) : "—"}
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
      emptyState="Nenhuma assinatura ativa no momento."
    />
  );
}
