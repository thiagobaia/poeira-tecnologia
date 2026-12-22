import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { PacoteForm } from "@/components/admin/pacote-form";
import type { TipoPacoteValue } from "@/lib/validations/pacote";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

function toDatetimeLocalValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type EditarPacotePageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarPacotePage({
  params,
}: EditarPacotePageProps) {
  const { id } = await params;

  const pacote = await prisma.pacote.findUnique({ where: { id } });

  if (!pacote) {
    notFound();
  }

  const conteudo =
    pacote.conteudo &&
    typeof pacote.conteudo === "object" &&
    !Array.isArray(pacote.conteudo)
      ? (pacote.conteudo as {
          temas?: string[];
          paletas?: string[];
          unidadesExtras?: number;
          liberado?: boolean;
        })
      : {};

  return (
    <AdminPageShell
      title="Editar pacote"
      description={`Atualize as informações do pacote "${pacote.nome}".`}
      actions={
        <Link
          href="/admin/pacotes"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para pacotes
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <PacoteForm
          mode="edit"
          pacote={{
            id: pacote.id,
            nome: pacote.nome,
            descricao: pacote.descricao,
            tipo: pacote.tipo as TipoPacoteValue,
            preco: pacote.preco.toString(),
            ativo: pacote.ativo,
            conteudo,
            precoPromocional: pacote.precoPromocional?.toString() ?? null,
            precoPromocionalInicio: pacote.precoPromocionalInicio
              ? toDatetimeLocalValue(pacote.precoPromocionalInicio)
              : null,
            precoPromocionalFim: pacote.precoPromocionalFim
              ? toDatetimeLocalValue(pacote.precoPromocionalFim)
              : null,
          }}
        />
      </AdminCard>
    </AdminPageShell>
  );
}
