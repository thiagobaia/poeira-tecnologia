import { CatalogoDisponivel } from "@/components/conta/catalogo-disponivel";
import { BOTAO_DOWNLOAD_CLASSE } from "@/components/conta/botao-download";
import { PageHeader } from "@/components/ui/page-header";
import { PremiumCard, PremiumPageCard } from "@/components/ui/premium-card";
import { Badge } from "@/components/ui/badge";
import { requireClientAdmin } from "@/lib/auth-guards";
import { getCatalogoDisponivel } from "@/lib/conta-catalogo-data";
import { getComprasFerramentas } from "@/lib/conta-ferramentas-data";
import { formatarData } from "@/lib/format";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function FerramentasDashboardPage() {
  const session = await requireClientAdmin("/conta/ferramentas");
  const accountId = session.user.accountId;
  const [compras, catalogo] = await Promise.all([
    accountId ? getComprasFerramentas(accountId) : Promise.resolve([]),
    getCatalogoDisponivel(accountId ?? null, ["ferramenta"]),
  ]);
  const comAtualizacao = compras.filter((c) => c.novaVersao).length;

  return (
    <PremiumPageCard context="produtos">
      <PageHeader
        title={`Olá, ${session.user.name?.split(" ")[0] ?? "bem-vindo"}`}
        description="Suas ferramentas digitais compradas na Poeira Tecnologia, sempre à mão."
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <PremiumCard context="produtos">
          <p className="text-[15px] font-semibold uppercase tracking-wide text-muted">
            Ferramentas compradas
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-foreground">{compras.length}</p>
        </PremiumCard>
        <PremiumCard context="produtos">
          <p className="text-[15px] font-semibold uppercase tracking-wide text-muted">
            Atualizações disponíveis
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-foreground">{comAtualizacao}</p>
        </PremiumCard>
      </div>

      <div className="mt-8">
        <PageHeader title="Suas ferramentas" />

        {compras.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-2xl border border-border bg-surface py-12 text-center">
            <p className="text-base font-medium text-foreground">
              Você ainda não comprou nenhuma ferramenta.
            </p>
            <Link
              href="/ferramentas"
              className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:bg-accent-hover"
            >
              Explore mais ferramentas
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-6 space-y-4">
              {compras.map((compra) => (
                <PremiumCard key={compra.id} context="produtos" hoverable>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-foreground">
                        {compra.ferramenta.nome}
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        Versão atual: {compra.atual ? `v${compra.atual.versao}` : "aguardando publicação"}
                        {" · "}Comprado em {formatarData(compra.criadoEm)}
                      </p>
                    </div>
                    {compra.novaVersao ? <Badge variant="accent">Nova versão</Badge> : null}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {compra.atual ? (
                      <a
                        href={`/api/conta/ferramentas/${compra.id}/download`}
                        className={BOTAO_DOWNLOAD_CLASSE}
                      >
                        Baixar v{compra.atual.versao}
                      </a>
                    ) : (
                      <p className="text-sm text-muted">
                        O administrador ainda não publicou um arquivo.
                      </p>
                    )}
                  </div>
                </PremiumCard>
              ))}
            </div>
            <Link
              href="/ferramentas"
              className="mt-6 inline-flex min-h-12 items-center rounded-xl border border-border px-5 text-[15px] font-semibold text-foreground hover:border-accent hover:text-accent"
            >
              Explore mais ferramentas
            </Link>
          </>
        )}
      </div>

      <CatalogoDisponivel
        itens={catalogo}
        descricao="Ferramentas que você ainda não tem na conta."
      />
    </PremiumPageCard>
  );
}
