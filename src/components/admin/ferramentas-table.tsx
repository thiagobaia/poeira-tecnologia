"use client";

import { alternarStatusFerramenta } from "@/actions/admin/ferramentas";
import { AdminList } from "@/components/admin/admin-list";
import { Badge } from "@/components/ui/badge";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

export type FerramentaListaItem = {
  id: string;
  nome: string;
  slug: string;
  preco: string;
  ativa: boolean;
  totalVendas: number;
  categoria: string;
  statusPublicacao: string;
  badge: string | null;
};

const CATEGORIA_LABEL: Record<string, string> = {
  app: "App",
  template: "Template",
  material: "Material",
  plugin: "Plugin",
};

const STATUS_LABEL: Record<string, string> = {
  ATIVO: "Ativo",
  INATIVO: "Inativo",
  EM_BREVE: "Em breve",
};

export function FerramentasTable({
  ferramentas,
}: {
  ferramentas: FerramentaListaItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleToggle(id: string) {
    startTransition(async () => {
      const result = await alternarStatusFerramenta(id);
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    });
  }

  if (ferramentas.length === 0) {
    return (
      <div className="admin-card admin-card--static px-6 py-10 text-center">
        <p className="text-[15px] text-muted">
          Nenhuma ferramenta cadastrada ainda.
        </p>
        <Link
          href="/admin/ferramentas/nova"
          className="mt-3 inline-block text-[15px] font-medium text-[#1F5C3F] hover:underline"
        >
          Criar primeira ferramenta
        </Link>
      </div>
    );
  }

  return (
    <AdminList
      items={ferramentas}
      keyExtractor={(item) => item.id}
      searchKeys={(item) => [item.nome, item.slug, item.badge]}
      searchPlaceholder="Buscar por nome ou slug…"
      filters={[
        {
          id: "categoria",
          label: "Categoria",
          options: [
            { value: "app", label: "App" },
            { value: "template", label: "Template" },
            { value: "material", label: "Material" },
            { value: "plugin", label: "Plugin" },
          ],
        },
        {
          id: "status",
          label: "Status",
          options: [
            { value: "ATIVO", label: "Ativo" },
            { value: "INATIVO", label: "Inativo" },
            { value: "EM_BREVE", label: "Em breve" },
          ],
        },
        {
          id: "faixa",
          label: "Preço",
          options: [
            { value: "gratis", label: "Gratuito" },
            { value: "ate50", label: "Até R$ 50" },
            { value: "50a200", label: "R$ 50 – 200" },
            { value: "acima200", label: "Acima de R$ 200" },
          ],
        },
      ]}
      filterMatch={(item, filterId, value) => {
        if (filterId === "categoria") return item.categoria === value;
        if (filterId === "status") return item.statusPublicacao === value;
        if (filterId === "faixa") {
          const preco = Number(item.preco);
          if (value === "gratis") return preco < 1;
          if (value === "ate50") return preco < 50;
          if (value === "50a200") return preco >= 50 && preco <= 200;
          if (value === "acima200") return preco > 200;
        }
        return true;
      }}
      columns={[
        {
          header: "Nome",
          cell: (item) => (
            <div>
              <Link
                href={`/admin/ferramentas/${item.id}`}
                className="font-medium text-foreground hover:underline"
              >
                {item.nome}
              </Link>
              <p className="text-sm text-muted">
                /{item.slug} · {CATEGORIA_LABEL[item.categoria] ?? item.categoria}
              </p>
            </div>
          ),
        },
        {
          header: "Preço",
          cell: (item) => formatarMoeda(item.preco),
        },
        {
          header: "Status",
          cell: (item) => (
            <div className="flex flex-wrap gap-1">
              <Badge variant={item.ativa ? "success" : "neutral"}>
                {STATUS_LABEL[item.statusPublicacao] ?? item.statusPublicacao}
              </Badge>
              {item.badge ? (
                <Badge variant="warning">{item.badge}</Badge>
              ) : null}
            </div>
          ),
        },
        {
          header: "Vendas",
          cell: (item) => item.totalVendas,
        },
      ]}
      actions={(item) => [
        {
          label: "Editar",
          href: `/admin/ferramentas/${item.id}`,
        },
        {
          label: item.ativa ? "Desativar" : "Ativar",
          onClick: () => handleToggle(item.id),
          disabled: () => isPending,
        },
      ]}
    />
  );
}
