import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PremiumCard, PremiumPageCard } from "@/components/ui/premium-card";
import { cn } from "@/lib/cn";
import { requireClientAdmin } from "@/lib/auth-guards";
import { getContratosServico } from "@/lib/conta-servicos-data";
import { formatarData, formatarMoeda } from "@/lib/format";
import { rotuloStatusContrato, rotuloTipoContrato } from "@/lib/servicos-plataforma";
import Link from "next/link";

export const dynamic = "force-dynamic";

const BADGE_VARIANTE: Record<string, "success" | "accent" | "neutral"> = {
  ATIVO: "success",
  NEGOCIACAO: "accent",
  CONCLUIDO: "neutral",
  CANCELADO: "neutral",
};

const ETAPAS = ["NEGOCIACAO", "ATIVO", "CONCLUIDO"] as const;

function TimelineContrato({ status }: { status: string }) {
  if (status === "CANCELADO") {
    return <p className="mt-4 text-sm font-medium text-status-cancelado">Contrato cancelado</p>;
  }

  const indiceAtual = ETAPAS.indexOf(status as (typeof ETAPAS)[number]);

  return (
    <div className="mt-4 flex items-center gap-2">
      {ETAPAS.map((etapa, i) => (
        <div key={etapa} className="flex flex-1 items-center gap-2">
          <div className="flex flex-col items-center gap-1.5">
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                i <= indiceAtual ? "bg-accent" : "bg-foreground/15",
              )}
            />
            <span
              className={cn(
                "whitespace-nowrap text-xs",
                i <= indiceAtual ? "font-medium text-foreground" : "text-muted",
              )}
            >
              {rotuloStatusContrato(etapa)}
            </span>
          </div>
          {i < ETAPAS.length - 1 ? (
            <span
              className={cn("h-0.5 flex-1", i < indiceAtual ? "bg-accent" : "bg-foreground/10")}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

export default async function MeusContratosPage() {
  const session = await requireClientAdmin("/conta/servicos/contratos");
  const accountId = session.user.accountId;
  const contratos = accountId ? await getContratosServico(accountId) : [];

  return (
    <PremiumPageCard context="servicos">
      <PageHeader title="Meus Contratos" description="Serviços fechados com a Poeira Tecnologia e o status de cada um." />

      {contratos.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-border bg-surface py-12 text-center">
          <p className="text-base text-foreground">Você ainda não tem serviços contratados.</p>
          <Link
            href="/servicos"
            className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:bg-accent-hover"
          >
            Ver vitrine
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {contratos.map((c) => (
            <PremiumCard key={c.id} context="servicos">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {c.servico.nome}
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {rotuloTipoContrato(c.tipo)}
                    {c.valor ? ` · ${formatarMoeda(c.valor.toString())}` : ""}
                    {" · "}Contratado em {formatarData(c.criadoEm)}
                  </p>
                </div>
                <Badge variant={BADGE_VARIANTE[c.status] ?? "neutral"}>
                  {rotuloStatusContrato(c.status)}
                </Badge>
              </div>

              {c.descricao ? (
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                  {c.descricao}
                </p>
              ) : null}

              <TimelineContrato status={c.status} />

              {c.proximaCobranca && c.tipo === "RECORRENTE" ? (
                <p className="mt-4 text-sm text-foreground">
                  Próxima cobrança: {formatarData(c.proximaCobranca)}
                </p>
              ) : null}

              {c.status === "NEGOCIACAO" && c.linkPagamento ? (
                <a
                  href={c.linkPagamento}
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
                >
                  Pagar agora
                </a>
              ) : null}
            </PremiumCard>
          ))}
        </div>
      )}
    </PremiumPageCard>
  );
}
