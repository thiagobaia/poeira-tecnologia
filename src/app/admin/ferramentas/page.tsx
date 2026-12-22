import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { FerramentasTable } from "@/components/admin/ferramentas-table";
import { Button } from "@/components/ui/button";
import { Vazio } from "@/components/admin-novo/kit";
import { Package } from "lucide-react";
import { prisma } from "@/lib/prisma";

export default async function AdminFerramentasPage() {
  const ferramentas = await prisma.ferramenta.findMany({
    orderBy: { criadoEm: "desc" },
    include: {
      _count: {
        select: { compras: { where: { status: "PAGO" } } },
      },
    },
  });

  return (
    <AdminPageShell
      title="Ferramentas"
      description="Coisas que você vende uma vez só, fora do plano: modelos, materiais, apps e extensões."
      actions={
        <Button href="/admin/ferramentas/nova" className="shrink-0">
          Nova ferramenta
        </Button>
      }
    >
      {ferramentas.length === 0 ? (
        <Vazio
          icone={<Package className="size-5" aria-hidden />}
          titulo="Venda algo além do plano"
          texto="Um kit de artes pro Instagram, uma planilha de comissão, um modelo de cardápio de serviços. O cliente paga uma vez e baixa na hora."
          passos={["Cadastre o nome, o preço e o arquivo", "Publique: ganha página própria com botão de compra", "Acompanhe as vendas por aqui"]}
          acao={{ href: "/admin/ferramentas/nova", rotulo: "Cadastrar ferramenta" }}
        />
      ) : (
      <FerramentasTable
        ferramentas={ferramentas.map((f) => ({
          id: f.id,
          nome: f.nome,
          slug: f.slug,
          preco: f.preco.toString(),
          ativa: f.ativa,
          totalVendas: f._count.compras,
          categoria: f.categoria,
          statusPublicacao: f.statusPublicacao,
          badge: f.badge,
        }))}
      />
      )}
    </AdminPageShell>
  );
}
