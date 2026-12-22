import { AdminAprendizadoModuloForm } from "@/components/admin/admin-aprendizado-modulo-form";
import { AdminAprendizadoVideos } from "@/components/admin/admin-aprendizado-videos";
import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { hrefAdminAprendizado } from "@/lib/learning-paineis";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

type ModuloAprendizadoPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ModuloAprendizadoPage({
  params,
}: ModuloAprendizadoPageProps) {
  const { id } = await params;

  const modulo = await prisma.learningModule.findUnique({
    where: { id },
    include: { videos: { orderBy: { ordem: "asc" } } },
  });

  if (!modulo) notFound();

  return (
    <AdminPageShell
      title={modulo.titulo}
      description="Edite os dados do módulo e gerencie seus vídeos."
      actions={
        <Link
          href={hrefAdminAprendizado({ nicho: modulo.nicho })}
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para Como funciona
        </Link>
      }
    >
      <div className="space-y-6">
        <AdminCard static className="p-5">
          <AdminAprendizadoModuloForm
            mode="edit"
            modulo={{
              id: modulo.id,
              titulo: modulo.titulo,
              descricao: modulo.descricao,
              painel: modulo.painel,
              ativo: modulo.ativo,
            }}
          />
        </AdminCard>

        <AdminCard static className="p-5">
          <h2 className="mb-4 font-semibold text-foreground">Vídeos do módulo</h2>
          <AdminAprendizadoVideos
            moduloId={modulo.id}
            videos={modulo.videos.map((video) => ({
              id: video.id,
              titulo: video.titulo,
              youtubeUrl: video.youtubeUrl,
              descricao: video.descricao,
              duracao: video.duracao,
              thumbnailUrl: video.thumbnailUrl,
              ativo: video.ativo,
              ordem: video.ordem,
            }))}
          />
        </AdminCard>
      </div>
    </AdminPageShell>
  );
}
