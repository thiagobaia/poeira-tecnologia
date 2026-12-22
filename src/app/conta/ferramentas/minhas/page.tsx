import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { PremiumCard, PremiumPageCard } from "@/components/ui/premium-card";
import { BOTAO_DOWNLOAD_CLASSE } from "@/components/conta/botao-download";
import { requireClientAdmin } from "@/lib/auth-guards";
import { getComprasFerramentas } from "@/lib/conta-ferramentas-data";
import { downloadsDaFerramenta } from "@/lib/ferramentas";
import { formatarData } from "@/lib/format";
import { Download } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function MinhasFerramentasPage() {
  const session = await requireClientAdmin("/conta/ferramentas/minhas");
  const accountId = session.user.accountId;
  const compras = accountId ? await getComprasFerramentas(accountId) : [];

  return (
    <PremiumPageCard context="produtos">
      <PageHeader
        title="Minhas Ferramentas"
        description="Downloads liberados após o pagamento confirmado. Novas versões aparecem aqui."
      />

      {compras.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-border bg-surface py-12 text-center">
          <p className="text-base text-foreground">Você ainda não comprou nenhuma ferramenta.</p>
          <Link
            href="/ferramentas"
            className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-accent px-5 text-[15px] font-semibold text-white hover:bg-accent-hover"
          >
            Ver vitrine
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {compras.map((compra) => {
            const extras = downloadsDaFerramenta(compra.ferramenta.downloadsJson);
            return (
              <PremiumCard key={compra.id} context="produtos">
                {/* Nome, versão e badge na mesma linha */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h2 className="font-display text-[17px] font-bold leading-tight text-foreground">
                    {compra.ferramenta.nome}
                  </h2>
                  <span className="text-[13px] font-medium text-muted">
                    {compra.atual ? `v${compra.atual.versao}` : "aguardando publicação"}
                  </span>
                  {compra.novaVersao ? (
                    <Badge variant="accent">Nova versão disponível</Badge>
                  ) : null}
                </div>

                {compra.atual?.changelog ? (
                  <p className="mt-2.5 whitespace-pre-wrap text-[14px] leading-relaxed text-muted">
                    {compra.atual.changelog}
                  </p>
                ) : null}

                {compra.atual ? (
                  <a
                    href={`/api/conta/ferramentas/${compra.id}/download`}
                    className={`mt-4 ${BOTAO_DOWNLOAD_CLASSE}`}
                  >
                    <Download size={15} aria-hidden />
                    Baixar v{compra.atual.versao}
                  </a>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    O administrador ainda não publicou um arquivo.
                  </p>
                )}

                {extras.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {extras.map((d, i) => (
                      <li key={`${d.label}-${i}`}>
                        <a
                          href={`/api/ferramentas/${compra.ferramenta.slug}/downloads/${i}`}
                          className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline"
                        >
                          {d.label}
                          {d.gratuito ? " (amostra grátis)" : ""}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {compra.versoes.length > 1 ? (
                  <details className="mt-4">
                    <summary className="cursor-pointer text-sm font-medium text-accent">
                      Histórico de versões
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {compra.versoes.map((v) => (
                        <li key={v.id} className="text-sm text-foreground">
                          v{v.versao} · {formatarData(v.criadoEm)}
                          {v.changelog ? ` — ${v.changelog}` : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </PremiumCard>
            );
          })}
        </div>
      )}
    </PremiumPageCard>
  );
}
