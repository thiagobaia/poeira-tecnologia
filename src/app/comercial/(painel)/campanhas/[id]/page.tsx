import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import { campanhaEditavel, requireComercialOuAdmin } from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/cn";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ id: string }>;
};

const STATUS_BADGE: Record<string, string> = {
  RASCUNHO:
    "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]",
  EM_REVISAO:
    "bg-[color-mix(in_srgb,var(--status-aguardando)_14%,transparent)] text-[var(--status-aguardando)]",
  APROVADA:
    "bg-[color-mix(in_srgb,var(--success)_12%,transparent)] text-[var(--success)]",
  REVISAO_SOLICITADA:
    "bg-[color-mix(in_srgb,var(--ember)_14%,transparent)] text-[var(--ember)]",
  CANCELADA:
    "bg-[color-mix(in_srgb,var(--error)_10%,transparent)] text-[var(--error)]",
};

export default async function CampanhaDetalheComercialPage({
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

  const alvoIds = campanha.alvos.map((a) => a.alvoId);
  const [planos, pacotes] = await Promise.all([
    prisma.plan.findMany({
      where: { id: { in: alvoIds } },
      select: { id: true, nome: true },
    }),
    prisma.pacote.findMany({
      where: { id: { in: alvoIds } },
      select: { id: true, nome: true },
    }),
  ]);
  const nomeAlvo = new Map<string, string>([
    ...planos.map((p) => [p.id, p.nome] as const),
    ...pacotes.map((p) => [p.id, p.nome] as const),
  ]);

  return (
    <section className="comercial-page-card">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            Campanha
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
            {campanha.nome}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold",
                STATUS_BADGE[campanha.status],
              )}
            >
              {CAMPANHA_STATUS_LABELS[campanha.status]}
            </span>
            <span className="text-sm text-muted">
              {campanha.inicioEm.toLocaleDateString("pt-BR")} —{" "}
              {campanha.fimEm.toLocaleDateString("pt-BR")}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/comercial/campanhas"
            className="inline-flex items-center rounded-lg border border-[var(--color-border-subtle)] px-4 py-2 text-sm font-medium text-foreground transition hover:border-foreground/25"
          >
            Voltar
          </Link>
          {editavel ? (
            <Link
              href={`/comercial/campanhas/${campanha.id}/editar`}
              className="inline-flex items-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            >
              Editar
            </Link>
          ) : null}
        </div>
      </header>

      <div className="space-y-4">
        {campanha.descricao ? (
          <div className="comercial-inner-card p-5">
            <h2 className="text-[12px] font-semibold uppercase tracking-wider text-muted">
              Descrição
            </h2>
            <p className="mt-2 text-[15px] text-foreground">
              {campanha.descricao}
            </p>
          </div>
        ) : null}

        {campanha.motivoRevisao ? (
          <div className="comercial-inner-card border-[color-mix(in_srgb,var(--ember)_30%,var(--color-border-subtle))] p-5">
            <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--ember)]">
              Motivo da revisão
            </h2>
            <p className="mt-2 text-[15px] text-foreground">
              {campanha.motivoRevisao}
            </p>
          </div>
        ) : null}

        <div className="comercial-inner-card p-5">
          <h2 className="text-[12px] font-semibold uppercase tracking-wider text-muted">
            Alvos ({campanha.alvos.length})
          </h2>
          {campanha.alvos.length === 0 ? (
            <p className="mt-3 text-[15px] text-muted">Nenhum alvo.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--color-border-subtle)]">
              {campanha.alvos.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-[15px]"
                >
                  <span className="font-medium text-foreground">
                    {nomeAlvo.get(a.alvoId) ?? a.alvoId}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {a.tipoAlvo}
                    </span>
                  </span>
                  <span className="tabular-nums text-muted">
                    {a.tipoDesconto === "PERCENTUAL"
                      ? `${a.valorDesconto.toString()}%`
                      : `R$ ${a.valorDesconto.toString()}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
