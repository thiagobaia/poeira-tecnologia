import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { FerramentaForm } from "@/components/admin/ferramenta-form";
import { FerramentaVendasTable } from "@/components/admin/ferramenta-vendas-table";
import { FerramentaVersoesForm } from "@/components/admin/ferramenta-versoes-form";
import { downloadsDaFerramenta } from "@/lib/ferramentas";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { notFound } from "next/navigation";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
};

export default async function EditarFerramentaPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { aba } = await searchParams;

  const ferramenta = await prisma.ferramenta.findUnique({
    where: { id },
    include: {
      versoes: { orderBy: { criadoEm: "desc" } },
      compras: {
        orderBy: { criadoEm: "desc" },
        include: { account: { select: { nome: true, email: true } } },
      },
    },
  });

  if (!ferramenta) notFound();

  const abaAtiva =
    aba === "versoes" || aba === "vendas" ? aba : "dados";

  const tabs = [
    { id: "dados", label: "Dados" },
    { id: "versoes", label: "Versões" },
    { id: "vendas", label: "Vendas" },
  ] as const;

  return (
    <AdminPageShell
      title={ferramenta.nome}
      description="Edite dados, publique versões e acompanhe vendas."
      actions={
        <Link
          href="/admin/ferramentas"
          className="text-[15px] text-muted hover:text-foreground"
        >
          ← Voltar
        </Link>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={
              tab.id === "dados"
                ? `/admin/ferramentas/${id}`
                : `/admin/ferramentas/${id}?aba=${tab.id}`
            }
            className={cn(
              "rounded-full px-4 py-2 text-[15px] font-medium",
              abaAtiva === tab.id
                ? "bg-[#1F5C3F] text-white"
                : "bg-foreground/5 text-muted hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <AdminCard static className="p-5">
        {abaAtiva === "dados" ? (
          <FerramentaForm
            mode="edit"
            ferramenta={{
              id: ferramenta.id,
              nome: ferramenta.nome,
              slug: ferramenta.slug,
              descricao: ferramenta.descricao,
              descricaoCurta: ferramenta.descricaoCurta,
              preco: ferramenta.preco.toString(),
              ativa: ferramenta.ativa,
              destaque: ferramenta.destaque,
              imagemCapa: ferramenta.imagemCapa,
              tags: ferramenta.tags,
              inclui: ferramenta.inclui,
              requisitos: ferramenta.requisitos,
              categoria: ferramenta.categoria,
              videoUrl: ferramenta.videoUrl,
              documentacao: ferramenta.documentacao,
              galeria: ferramenta.galeria,
              downloads: downloadsDaFerramenta(ferramenta.downloadsJson),
              statusPublicacao: ferramenta.statusPublicacao,
              badge: ferramenta.badge,
              linkPublico: ferramenta.linkPublico,
            }}
          />
        ) : null}
        {abaAtiva === "versoes" ? (
          <FerramentaVersoesForm
            ferramentaId={ferramenta.id}
            versoes={ferramenta.versoes.map((v) => ({
              id: v.id,
              versao: v.versao,
              changelog: v.changelog,
              linkDownload: v.linkDownload,
              criadoEm: v.criadoEm.toISOString(),
            }))}
          />
        ) : null}
        {abaAtiva === "vendas" ? (
          <FerramentaVendasTable
            ferramentas={[{ id: ferramenta.id, nome: ferramenta.nome }]}
            vendas={ferramenta.compras.map((c) => ({
              id: c.id,
              email: c.account.email,
              clienteNome: c.account.nome,
              ferramentaId: ferramenta.id,
              ferramentaNome: ferramenta.nome,
              valorPago: c.valorPago.toString(),
              metodoPagamento: c.metodoPagamento,
              status: c.status,
              criadoEm: c.criadoEm.toISOString(),
            }))}
          />
        ) : null}
      </AdminCard>
    </AdminPageShell>
  );
}
