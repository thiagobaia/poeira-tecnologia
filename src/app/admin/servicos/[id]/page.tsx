import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { ServicoPlataformaForm } from "@/components/admin/servico-plataforma-form";
import { parseFaqsJson } from "@/lib/servicos-plataforma";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ id: string }> };

export default async function EditarServicoPlataformaPage({ params }: Props) {
  const { id } = await params;
  const servico = await prisma.servicoPlataforma.findUnique({ where: { id } });
  if (!servico) notFound();

  const faqsTexto = parseFaqsJson(servico.faqs)
    .map((f) => `${f.pergunta}\n${f.resposta}`)
    .join("\n\n");

  return (
    <AdminPageShell
      title={servico.nome}
      description="Edite a vitrine. Contratos e cobrança ficam em Contratos."
      actions={
        <Link href="/admin/servicos" className="text-[15px] text-muted hover:text-foreground">
          ← Voltar
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <ServicoPlataformaForm
          mode="edit"
          servico={{
            id: servico.id,
            nome: servico.nome,
            slug: servico.slug,
            descricao: servico.descricao,
            descricaoCurta: servico.descricaoCurta,
            icone: servico.icone,
            imagemCapa: servico.imagemCapa,
            casesExemplos: servico.casesExemplos,
            faqsTexto,
            ativo: servico.ativo,
            destaque: servico.destaque,
            ordem: servico.ordem,
          }}
        />
      </AdminCard>
    </AdminPageShell>
  );
}
