import { prisma } from "@/lib/prisma";
import { getRootDomain } from "@/lib/tenant";
import { resolveQueryScope } from "@/lib/unidade-scope";

export type DadosAplicativoUnidade = {
  nome: string;
  cidade: string | null;
  /** Site público da unidade: domínio próprio se houver, senão o subdomínio. */
  siteUrl: string;
  /** Subdomínio da unidade (arte do story). */
  slug: string | null;
  nicho: string | null;
};

/** Nome e endereço público da unidade ativa, para o Divulgar e o cartaz. */
export async function dadosAplicativoUnidade(account: {
  id: string;
  nome: string;
}): Promise<DadosAplicativoUnidade> {
  const { unidadeId } = await resolveQueryScope(account.id);
  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id },
        select: {
          nome: true,
          nicho: true,
          cidade: true,
          subdominio: { select: { slug: true } },
          dominiosVinculados: {
            where: { dominioCustom: { dominioStatus: "ATIVO" } },
            select: { dominioCustom: { select: { dominio: true } } },
            take: 1,
          },
        },
      })
    : null;

  const dominio = unidade?.dominiosVinculados[0]?.dominioCustom.dominio ?? null;
  const slug = unidade?.subdominio?.slug ?? null;
  const siteUrl = dominio
    ? `https://${dominio}`
    : slug
      ? `https://${slug}.${getRootDomain()}`
      : `https://${getRootDomain()}`;

  return {
    nome: unidade?.nome ?? account.nome,
    cidade: unidade?.cidade ?? null,
    siteUrl,
    slug,
    nicho: unidade?.nicho ?? null,
  };
}
