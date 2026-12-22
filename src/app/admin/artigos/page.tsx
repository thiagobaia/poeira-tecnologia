import { ArtigosLista } from "@/components/admin/artigos-lista";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { Button } from "@/components/ui/button";
import { Vazio } from "@/components/admin-novo/kit";
import { FileText } from "lucide-react";
import { publicarArtigosAgendadosVencidos } from "@/lib/artigos-server";
import { prisma } from "@/lib/prisma";

export default async function AdminArtigosPage() {
  await publicarArtigosAgendadosVencidos();

  const [artigos] = await Promise.all([
    prisma.artigo.findMany({
    orderBy: { atualizadoEm: "desc" },
    select: {
      id: true,
      titulo: true,
      slug: true,
      categoria: true,
      status: true,
      publicadoEm: true,
      agendadoPara: true,
      atualizadoEm: true,
      visualizacoes: true,
    },
    }),
  ]);

  return (
    <AdminPageShell
      title="Artigos"
      description="O blog do seu site. Cada artigo bem feito traz gente do Google até seus planos."
      actions={
        <Button href="/admin/artigos/novo" className="shrink-0">
          Novo artigo
        </Button>
      }
    >
      {artigos.length === 0 ? (
        <Vazio
          icone={<FileText className="size-5" aria-hidden />}
          titulo="Escreva o primeiro artigo"
          texto="Quem tem barbearia, pet shop ou clínica pesquisa no Google como lotar a agenda. Um artigo que responde isso traz essa pessoa pro seu site."
          passos={["Escolha uma dúvida que seus clientes sempre têm", "Escreva a resposta com exemplos do dia a dia", "Publique ou agende: ele aparece em /artigos"]}
          acao={{ href: "/admin/artigos/novo", rotulo: "Escrever artigo" }}
        />
      ) : (
      <ArtigosLista
        artigos={artigos.map((artigo) => ({
          ...artigo,
          publicadoEm: artigo.publicadoEm?.toISOString() ?? null,
          agendadoPara: artigo.agendadoPara?.toISOString() ?? null,
          atualizadoEm: artigo.atualizadoEm.toISOString(),
        }))}
      />
      )}
    </AdminPageShell>
  );
}
