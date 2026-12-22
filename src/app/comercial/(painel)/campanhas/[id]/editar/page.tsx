import { CampanhaFormComercial } from "@/components/comercial/campanha-form";
import { BillingFrame } from "@/components/billing";
import { campanhaEditavel, requireComercialOuAdmin } from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditarCampanhaComercialPage({
  params,
}: PageProps) {
  const sessao = await requireComercialOuAdmin();
  const { id } = await params;

  const campanha = await prisma.campanha.findUnique({
    where: { id },
    include: { alvos: true },
  });

  if (!campanha) notFound();

  const podeVer =
    sessao.isSuperAdmin ||
    campanha.criadaPor === sessao.profissionalId ||
    campanha.status === "APROVADA";

  if (!podeVer) redirect("/comercial/campanhas");

  const editavel =
    campanhaEditavel(campanha.status) &&
    (sessao.isSuperAdmin || campanha.criadaPor === sessao.profissionalId);

  const [planos, pacotes] = await Promise.all([
    prisma.plan.findMany({
      where: { ativo: true },
      orderBy: { preco: "asc" },
      select: { id: true, nome: true, preco: true },
    }),
    prisma.pacote.findMany({
      where: { ativo: true },
      orderBy: { preco: "asc" },
      select: { id: true, nome: true, preco: true },
    }),
  ]);

  return (
    <BillingFrame title={campanha.nome} eyebrow="Campanha">
      {!editavel ? (
        <div className="space-y-4">
          <p className="text-[15px] text-muted">
            Esta campanha não pode ser editada
            {campanha.status === "APROVADA"
              ? " (aprovada). Peça ao Admin para cancelar e crie uma nova."
              : "."}
          </p>
          <p className="text-sm text-muted">
            Período:{" "}
            {campanha.inicioEm.toLocaleString("pt-BR")} —{" "}
            {campanha.fimEm.toLocaleString("pt-BR")}
          </p>
          <ul className="text-sm text-foreground space-y-1">
            {campanha.alvos.map((a) => (
              <li key={a.id}>
                {a.tipoAlvo} · {a.tipoDesconto} ·{" "}
                <span className="tabular-nums">
                  {a.valorDesconto.toString()}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/comercial/campanhas"
            className="inline-flex items-center rounded-lg text-sm font-medium text-[var(--accent)] hover:underline"
          >
            Voltar à lista
          </Link>
        </div>
      ) : (
        <CampanhaFormComercial
          mode="edit"
          planos={planos.map((p) => ({
            id: p.id,
            nome: p.nome,
            preco: p.preco.toString(),
            tipo: "PLANO" as const,
          }))}
          pacotes={pacotes.map((p) => ({
            id: p.id,
            nome: p.nome,
            preco: p.preco.toString(),
            tipo: "PACOTE" as const,
          }))}
          campanha={{
            id: campanha.id,
            nome: campanha.nome,
            descricao: campanha.descricao,
            status: campanha.status,
            motivoRevisao: campanha.motivoRevisao,
            inicioEm: campanha.inicioEm.toISOString(),
            fimEm: campanha.fimEm.toISOString(),
            alvos: campanha.alvos.map((a) => ({
              tipoAlvo: a.tipoAlvo,
              alvoId: a.alvoId,
              tipoDesconto: a.tipoDesconto,
              valorDesconto: a.valorDesconto.toString(),
            })),
          }}
        />
      )}
    </BillingFrame>
  );
}
