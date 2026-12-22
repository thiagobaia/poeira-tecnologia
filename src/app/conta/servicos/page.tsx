import { Badge } from "@/components/ui/badge";
import { CatalogoDisponivel } from "@/components/conta/catalogo-disponivel";
import { PageHeader } from "@/components/ui/page-header";
import { PremiumCard, PremiumPageCard } from "@/components/ui/premium-card";
import { requireClientAdmin } from "@/lib/auth-guards";
import { getCatalogoDisponivel } from "@/lib/conta-catalogo-data";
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

export default async function ServicosDashboardPage() {
  const session = await requireClientAdmin("/conta/servicos");
  const accountId = session.user.accountId;
  const [contratos, catalogo] = await Promise.all([
    accountId ? getContratosServico(accountId) : Promise.resolve([]),
    getCatalogoDisponivel(accountId ?? null, ["servico"]),
  ]);

  const ativos = contratos.filter((c) => c.status === "ATIVO").length;
  const negociacao = contratos.filter((c) => c.status === "NEGOCIACAO").length;
  const totalInvestido = contratos
    .filter((c) => c.status === "ATIVO" || c.status === "CONCLUIDO")
    .reduce((soma, c) => soma + (c.valor ? Number(c.valor) : 0), 0);

  return (
    <PremiumPageCard context="servicos">
      <PageHeader
        title={`Olá, ${session.user.name?.split(" ")[0] ?? "bem-vindo"}`}
        description="Seus serviços contratados sob demanda com a Poeira Tecnologia."
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <PremiumCard context="servicos">
          <p className="text-[15px] font-semibold uppercase tracking-wide text-muted">
            Contratos ativos
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-foreground">{ativos}</p>
        </PremiumCard>
        <PremiumCard context="servicos">
          <p className="text-[15px] font-semibold uppercase tracking-wide text-muted">
            Em negociação
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-foreground">{negociacao}</p>
        </PremiumCard>
        <PremiumCard context="servicos">
          <p className="text-[15px] font-semibold uppercase tracking-wide text-muted">
            Total investido
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-foreground">
            {formatarMoeda(totalInvestido.toString())}
          </p>
        </PremiumCard>
      </div>

      <div className="mt-8">
        <PageHeader title="Seus contratos" />

        {contratos.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-2xl border border-border bg-surface py-12 text-center">
            <p className="text-base font-medium text-foreground">
              Você ainda não tem serviços contratados.
            </p>
            <Link
              href="/servicos"
              className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:bg-accent-hover"
            >
              Conheça nossos serviços
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-4">
              {contratos.map((c) => (
                <PremiumCard key={c.id} context="servicos" hoverable>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-foreground">
                        {c.servico.nome}
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        {rotuloTipoContrato(c.tipo)}
                        {c.valor ? ` · ${formatarMoeda(c.valor.toString())}` : ""}
                      </p>
                    </div>
                    <Badge variant={BADGE_VARIANTE[c.status] ?? "neutral"}>
                      {rotuloStatusContrato(c.status)}
                    </Badge>
                  </div>
                  {c.proximaCobranca && c.tipo === "RECORRENTE" ? (
                    <p className="mt-3 text-sm text-foreground">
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
            <Link
              href="/servicos"
              className="mt-6 inline-flex min-h-12 items-center rounded-xl border border-border px-5 text-[15px] font-semibold text-foreground hover:border-accent hover:text-accent"
            >
              Conheça nossos serviços
            </Link>
          </>
        )}
      </div>

      <CatalogoDisponivel
        itens={catalogo}
        descricao="Serviços que você ainda não contratou."
      />
    </PremiumPageCard>
  );
}
