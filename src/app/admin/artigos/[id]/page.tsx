import { ArtigoEditor } from "@/components/admin/artigo-editor";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { publicarArtigosAgendadosVencidos } from "@/lib/artigos-server";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

type EditarArtigoPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarArtigoPage({ params }: EditarArtigoPageProps) {
  const { id } = await params;
  await publicarArtigosAgendadosVencidos();

  const artigo = await prisma.artigo.findUnique({ where: { id } });
  if (!artigo) notFound();

  return (
    <AdminPageShell
      title="Editar artigo"
      actions={
        <Link
          href="/admin/artigos"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para Artigos
        </Link>
      }
    >
      <ArtigoEditor
        key={artigo.id}
        artigo={{
          id: artigo.id,
          titulo: artigo.titulo,
          slug: artigo.slug,
          slugTravado: artigo.slugTravado,
          resumo: artigo.resumo,
          conteudo: artigo.conteudo,
          imagemCapa: artigo.imagemCapa,
          imagemCapaAlt: artigo.imagemCapaAlt,
          categoria: artigo.categoria,
          tags: artigo.tags,
          status: artigo.status,
          agendadoPara: artigo.agendadoPara?.toISOString() ?? null,
        }}
      />
    </AdminPageShell>
  );
}
