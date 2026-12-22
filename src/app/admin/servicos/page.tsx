import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { ServicosPlataformaTable } from "@/components/admin/servicos-plataforma-table";
import { Button } from "@/components/ui/button";
import { Vazio } from "@/components/admin-novo/kit";
import { Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";

export default async function AdminServicosPage() {
  const servicos = await prisma.servicoPlataforma.findMany({
    orderBy: [{ ordem: "asc" }, { criadoEm: "desc" }],
    include: { _count: { select: { contratos: true } } },
  });

  return (
    <AdminPageShell
      title="Serviços"
      description="Trabalhos sob encomenda, como montar o site ou cadastrar os serviços pro cliente. O preço é combinado no pedido."
      actions={
        <Button href="/admin/servicos/novo" className="shrink-0">
          Novo serviço
        </Button>
      }
    >
      {servicos.length === 0 ? (
        <Vazio
          icone={<Wrench className="size-5" aria-hidden />}
          titulo="Ofereça serviços sob medida"
          texto="Tem cliente que prefere pagar pra alguém deixar tudo pronto. Liste o que você faz e receba pedidos pelo site, com contrato."
          passos={["Descreva o serviço e o que está incluído", "O cliente pede pelo site e vocês combinam o valor", "O contrato e o andamento ficam registrados aqui"]}
          acao={{ href: "/admin/servicos/novo", rotulo: "Cadastrar serviço" }}
        />
      ) : (
      <ServicosPlataformaTable
        servicos={servicos.map((s) => ({
          id: s.id,
          nome: s.nome,
          slug: s.slug,
          ativo: s.ativo,
          destaque: s.destaque,
          ordem: s.ordem,
          contratos: s._count.contratos,
        }))}
      />
      )}
    </AdminPageShell>
  );
}
