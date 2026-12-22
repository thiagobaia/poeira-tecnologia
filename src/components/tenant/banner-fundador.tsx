import { obterAncoraFundador } from "@/lib/fundador-lotes";
import { formatarReais } from "@/lib/home-nicho";
import { obterPlanoFundadorDaConta } from "@/lib/plano-fundador";
import { resolveTenantHref } from "@/lib/tenant-href";

/** Aviso do prazo do Plano Fundador (trial + 24h). Só aparece com oferta válida. */
export async function BannerFundador({
  basePath,
  expiraEm,
  fundadorPlanoId,
}: {
  basePath: string;
  expiraEm: Date;
  fundadorPlanoId: string | null;
}) {
  // Plano seguinte = o que o lote espelha (mais alto da vitrine), preço
  // cheio: a mesma âncora da home.
  const [fundador, seguinte] = await Promise.all([
    obterPlanoFundadorDaConta({ fundadorPlanoId }),
    obterAncoraFundador().catch(() => null),
  ]);
  if (!fundador) return null;

  const fuso = { timeZone: "America/Sao_Paulo" } as const;
  const dia = expiraEm.toLocaleDateString("pt-BR", { ...fuso, day: "2-digit", month: "2-digit" });
  const hora = expiraEm.toLocaleTimeString("pt-BR", { ...fuso, hour: "2-digit", minute: "2-digit" });

  return (
    <div className="border-b border-[color-mix(in_srgb,var(--color-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]">
      <div className="container-tenant flex flex-wrap items-center justify-between gap-3 py-3 text-sm text-foreground">
        <p>
          Você tem até{" "}
          <strong>
            {dia} às {hora}
          </strong>{" "}
          para ativar o Plano Fundador por{" "}
          <strong>{formatarReais(Number(fundador.preco))} por mês, para sempre</strong>.
          {seguinte ? (
            <>
              {" "}
              Se não ativar até lá, perde a vaga e o {seguinte.nome} passa a custar{" "}
              <strong>{formatarReais(seguinte.preco)} por mês</strong>.
            </>
          ) : null}
        </p>
        <a
          href={resolveTenantHref(basePath, `/assinar?plano=${fundador.id}`)}
          className="shrink-0 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 font-semibold text-white"
        >
          Ativar Plano Fundador
        </a>
      </div>
    </div>
  );
}
