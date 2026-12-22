"use client";

import { AdminList } from "@/components/admin/admin-list";
import { formatarData } from "@/lib/format";

type ContaItem = {
  id: string;
  nome: string;
  email: string;
  /** Ex.: plano, dias restantes de trial, motivo do cancelamento. */
  badge?: string;
  /** Ex.: valor, data de próxima cobrança, etc. */
  valor?: string;
  criadoEm: string;
  detalhe?: string;
};

export function DashboardContasList({
  items,
  colunaExtraLabel = "Plano",
  colunaExtraSecundaria,
}: {
  items: ContaItem[];
  colunaExtraLabel?: string;
  colunaExtraSecundaria?: string;
}) {
  return (
    <AdminList
      items={items}
      keyExtractor={(item) => item.id}
      searchKeys={(item) => [item.nome, item.email, item.badge]}
      searchPlaceholder="Buscar por nome ou e-mail"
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
          header: colunaExtraLabel,
          cell: (item) => (
            <div>
              <p className="text-foreground">{item.badge ?? "—"}</p>
              {item.valor ? (
                <p className="text-sm font-medium text-emerald-600">
                  {item.valor}
                </p>
              ) : null}
            </div>
          ),
        },
        ...(colunaExtraSecundaria
          ? [
              {
                header: colunaExtraSecundaria,
                cell: (item: ContaItem) => (
                  <span className="text-muted">{item.detalhe ?? "—"}</span>
                ),
              },
            ]
          : []),
        {
          header: "Criado em",
          cell: (item) => (
            <span className="text-muted">{formatarData(item.criadoEm)}</span>
          ),
        },
      ]}
      actions={(item) => [
        {
          label: "Abrir cliente",
          href: `/admin/contas?busca=${encodeURIComponent(item.email)}`,
        },
      ]}
      emptyState="Nenhum registro encontrado."
    />
  );
}
