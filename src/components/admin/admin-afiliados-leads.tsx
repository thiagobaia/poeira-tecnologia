"use client";

import { AdminList } from "@/components/admin/admin-list";
import { formatarData, formatarMoeda } from "@/lib/format";

export type LeadAdminItem = {
  id: string;
  nome: string;
  whatsapp: string;
  empresa: string | null;
  convertido: boolean;
  criadoEm: string;
  afiliadoId: string;
  afiliadoNome: string;
  comissaoGerada: string;
};

export function AdminAfiliadosLeads({
  leads,
  afiliados,
}: {
  leads: LeadAdminItem[];
  afiliados: { id: string; nome: string }[];
}) {
  return (
    <AdminList<LeadAdminItem>
      items={leads}
      keyExtractor={(l) => l.id}
      searchKeys={(l) => [
        l.nome,
        l.empresa ?? "",
        l.whatsapp,
        l.afiliadoNome,
      ]}
      searchPlaceholder="Buscar por nome, empresa, WhatsApp ou afiliado…"
      filters={[
        {
          id: "afiliado",
          label: "Afiliado",
          options: afiliados.map((a) => ({ value: a.id, label: a.nome })),
        },
        {
          id: "status",
          label: "Status",
          options: [
            { value: "convertido", label: "Convertidos" },
            { value: "aberto", label: "Em aberto" },
          ],
        },
        {
          id: "periodo",
          label: "Período",
          options: [
            { value: "30", label: "Últimos 30 dias" },
            { value: "90", label: "Últimos 90 dias" },
            { value: "365", label: "Último ano" },
          ],
        },
      ]}
      filterMatch={(lead, id, value) => {
        if (id === "afiliado") return lead.afiliadoId === value;
        if (id === "status") {
          if (value === "convertido") return lead.convertido;
          if (value === "aberto") return !lead.convertido;
          return true;
        }
        if (id === "periodo") {
          const dias = Number(value);
          const corte = Date.now() - dias * 24 * 60 * 60 * 1000;
          return new Date(lead.criadoEm).getTime() >= corte;
        }
        return true;
      }}
      columns={[
        {
          header: "Afiliado",
          cell: (l) => (
            <span className="font-medium text-foreground">{l.afiliadoNome}</span>
          ),
        },
        {
          header: "Lead",
          cell: (l) => (
            <div>
              <p className="text-foreground">{l.nome}</p>
              {l.empresa ? <p className="text-muted">{l.empresa}</p> : null}
            </div>
          ),
        },
        { header: "Contato", cell: (l) => l.whatsapp },
        { header: "Data", cell: (l) => formatarData(l.criadoEm) },
        {
          header: "Status",
          cell: (l) => (l.convertido ? "Convertido" : "Em aberto"),
        },
        {
          header: "Comissão",
          cell: (l) =>
            l.convertido ? (
              <span className="tabular-nums">
                {formatarMoeda(l.comissaoGerada)}
              </span>
            ) : (
              "—"
            ),
        },
      ]}
    />
  );
}
