"use client";

import {
  alternarStatusPacote,
  excluirPacote,
} from "@/actions/admin/pacotes";
import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import { formatarMoeda } from "@/lib/format";
import type { TipoPacoteValue } from "@/lib/validations/pacote";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

const TIPO_LABELS: Record<TipoPacoteValue, string> = {
  TEMAS: "Temas",
  PALETAS: "Paletas",
  UNIDADES: "Unidades",
  DOMINIO: "Domínio",
};

export type PacoteListaItem = {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: TipoPacoteValue;
  preco: string;
  ativo: boolean;
};

export function PacotesLista({ pacotes }: { pacotes: PacoteListaItem[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleToggle(pacoteId: string) {
    startTransition(async () => {
      const result = await alternarStatusPacote(pacoteId);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  function handleExcluir(pacote: PacoteListaItem) {
    if (!window.confirm(`Excluir o pacote "${pacote.nome}"?`)) return;
    startTransition(async () => {
      const result = await excluirPacote(pacote.id);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  return (
    <AdminList<PacoteListaItem>
      items={pacotes}
      keyExtractor={(p) => p.id}
      searchKeys={(p) => [p.nome, p.descricao ?? "", TIPO_LABELS[p.tipo]]}
      searchPlaceholder="Buscar pacote por nome, descrição ou tipo…"
      filters={[
        {
          id: "tipo",
          label: "Tipo",
          options: Object.entries(TIPO_LABELS).map(([value, label]) => ({
            value,
            label,
          })),
        },
        {
          id: "status",
          label: "Status",
          options: [
            { value: "ativo", label: "Ativos" },
            { value: "inativo", label: "Inativos" },
          ],
        },
      ]}
      filterMatch={(pacote, id, value) => {
        if (id === "tipo") return pacote.tipo === value;
        if (id === "status") {
          return value === "ativo" ? pacote.ativo : !pacote.ativo;
        }
        return true;
      }}
      columns={[
        {
          header: "Nome",
          cell: (p) => (
            <div>
              <p className="font-medium text-foreground">{p.nome}</p>
              {p.descricao ? (
                <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                  {p.descricao}
                </p>
              ) : null}
            </div>
          ),
        },
        {
          header: "Tipo",
          cell: (p) => (
            <span className="rounded-full bg-concreto/5 px-2.5 py-0.5 text-xs text-muted ring-1 ring-border">
              {TIPO_LABELS[p.tipo]}
            </span>
          ),
        },
        {
          header: "Preço",
          cell: (p) => (
            <span className="font-medium text-foreground">
              {formatarMoeda(p.preco)}
            </span>
          ),
        },
        {
          header: "Status",
          cell: (p) => (
            <Badge variant={p.ativo ? "success" : "neutral"}>
              {p.ativo ? "Ativo" : "Inativo"}
            </Badge>
          ),
        },
      ]}
      actions={(p) => [
        { label: "Editar", href: `/admin/pacotes/${p.id}` },
        {
          label: p.ativo ? "Desativar" : "Ativar",
          onClick: () => handleToggle(p.id),
          disabled: () => isPending,
        },
        {
          label: "Excluir",
          variant: "danger",
          onClick: () => handleExcluir(p),
          disabled: () => isPending,
        },
      ]}
    />
  );
}
